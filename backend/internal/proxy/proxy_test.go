package proxy

import (
	"context"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"equran/backend/internal/cache"
)

func newTestService(t *testing.T, h http.HandlerFunc) (*Service, *httptest.Server) {
	srv := httptest.NewServer(h)
	t.Cleanup(srv.Close)
	s := NewService(cache.New(), time.Hour)
	s.arbainURL = srv.URL + "/arbain"
	s.hadithBase = srv.URL + "/books"
	s.nominatimURL = srv.URL + "/reverse"
	return s, srv
}

func TestHadithValidatesAndCaches(t *testing.T) {
	var hits int32
	s, _ := newTestService(t, func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&hits, 1)
		if r.URL.Path != "/books/bukhari/items/6018" {
			t.Errorf("jalur tidak sesuai: %s", r.URL.Path)
		}
		_, _ = w.Write([]byte(`{"data":{"arab":"x"}}`))
	})
	if _, err := s.Hadith(context.Background(), "../etc", "1"); err != ErrInvalid {
		t.Fatalf("kitab berbahaya harus ditolak, dapat %v", err)
	}
	if _, err := s.Hadith(context.Background(), "bukhari", "abc"); err != ErrInvalid {
		t.Fatalf("nomor tidak valid harus ditolak, dapat %v", err)
	}
	for i := 0; i < 3; i++ {
		raw, err := s.Hadith(context.Background(), "bukhari", "6018")
		if err != nil || !strings.Contains(string(raw), "arab") {
			t.Fatalf("hasil tidak sesuai: %s %v", raw, err)
		}
	}
	if hits != 1 {
		t.Fatalf("hulu dipanggil %d kali, seharusnya 1 (cache)", hits)
	}
}

func TestReverseRoundsCoordinatesAndSendsUserAgent(t *testing.T) {
	var gotQuery, gotUA string
	s, _ := newTestService(t, func(w http.ResponseWriter, r *http.Request) {
		gotQuery = r.URL.RawQuery
		gotUA = r.UserAgent()
		_, _ = w.Write([]byte(`{"address":{"state":"Jawa Barat"}}`))
	})
	if _, err := s.Reverse(context.Background(), -6.234567, 106.987654); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(gotQuery, "lat=-6.23") || !strings.Contains(gotQuery, "lon=106.99") {
		t.Fatalf("koordinat harus dibulatkan: %s", gotQuery)
	}
	if strings.Contains(gotQuery, "234567") {
		t.Fatalf("presisi penuh bocor ke hulu: %s", gotQuery)
	}
	if !strings.HasPrefix(gotUA, "QafWay/") {
		t.Fatalf("User-Agent tidak sesuai: %q", gotUA)
	}
	if _, err := s.Reverse(context.Background(), 123, 0); err != ErrInvalid {
		t.Fatal("lintang di luar rentang harus ditolak")
	}
}
