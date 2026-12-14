// Package proxy meneruskan beberapa API pihak ketiga lewat backend sendiri, supaya
// browser pengguna tidak menghubungi mereka langsung (privasi, cache bersama, tanpa CORS).
package proxy

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"time"

	"equran/backend/internal/cache"
)

var (
	ErrInvalid = errors.New("parameter tidak valid")

	kitabRe = regexp.MustCompile(`^[a-z0-9-]{1,40}$`)
	nomorRe = regexp.MustCompile(`^[0-9]{1,6}$`)
)

type Service struct {
	cache *cache.Cache
	http  *http.Client
	ttl   time.Duration

	arbainURL    string
	hadithBase   string
	nominatimURL string
	userAgent    string
}

func NewService(c *cache.Cache, ttl time.Duration) *Service {
	return &Service{
		cache:        c,
		http:         &http.Client{Timeout: 15 * time.Second},
		ttl:          ttl,
		arbainURL:    "https://api.myquran.com/v2/hadis/arbain/all",
		hadithBase:   "https://api.housemuslim.org/api/v1/hadith/books",
		nominatimURL: "https://nominatim.openstreetmap.org/reverse",
		// Kebijakan Nominatim mewajibkan User-Agent yang mengidentifikasi aplikasi
		userAgent: "QafWay/1.0 (https://qafway.vercel.app)",
	}
}

func (s *Service) fetch(ctx context.Context, key, rawURL string) (json.RawMessage, error) {
	v, err := s.cache.Do(key, s.ttl, func() (any, error) {
		req, err := http.NewRequestWithContext(ctx, http.MethodGet, rawURL, nil)
		if err != nil {
			return nil, err
		}
		req.Header.Set("Accept", "application/json")
		req.Header.Set("User-Agent", s.userAgent)
		resp, err := s.http.Do(req)
		if err != nil {
			return nil, fmt.Errorf("sumber data tidak dapat dihubungi: %w", err)
		}
		defer resp.Body.Close()
		if resp.StatusCode != http.StatusOK {
			return nil, fmt.Errorf("sumber data membalas status %d", resp.StatusCode)
		}
		body, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
		if err != nil {
			return nil, err
		}
		if !json.Valid(body) {
			return nil, errors.New("respons sumber data bukan JSON")
		}
		return json.RawMessage(body), nil
	})
	if err != nil {
		return nil, err
	}
	return v.(json.RawMessage), nil
}

// Arbain mengambil 42 hadits Arbain Nawawi.
func (s *Service) Arbain(ctx context.Context) (json.RawMessage, error) {
	return s.fetch(ctx, "proxy:arbain", s.arbainURL)
}

// Hadith mengambil satu hadits dari kitab tertentu (mis. bukhari, muslim).
func (s *Service) Hadith(ctx context.Context, kitab, nomor string) (json.RawMessage, error) {
	if !kitabRe.MatchString(kitab) || !nomorRe.MatchString(nomor) {
		return nil, ErrInvalid
	}
	return s.fetch(ctx, "proxy:hadith:"+kitab+":"+nomor, fmt.Sprintf("%s/%s/items/%s", s.hadithBase, kitab, nomor))
}

// Reverse mengubah koordinat menjadi nama wilayah. Koordinat dibulatkan ke 2 desimal
// (sekitar 1 km) sebelum diteruskan: cukup untuk kota/kabupaten dan lebih ramah privasi.
func (s *Service) Reverse(ctx context.Context, lat, lng float64) (json.RawMessage, error) {
	if math.IsNaN(lat) || math.IsNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 {
		return nil, ErrInvalid
	}
	la := strconv.FormatFloat(math.Round(lat*100)/100, 'f', 2, 64)
	lo := strconv.FormatFloat(math.Round(lng*100)/100, 'f', 2, 64)
	q := url.Values{}
	q.Set("format", "jsonv2")
	q.Set("zoom", "10")
	q.Set("addressdetails", "1")
	q.Set("accept-language", "id")
	q.Set("lat", la)
	q.Set("lon", lo)
	return s.fetch(ctx, "proxy:geo:"+la+":"+lo, s.nominatimURL+"?"+q.Encode())
}
