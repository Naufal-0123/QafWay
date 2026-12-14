package handler

import (
	"errors"
	"log"
	"net/http"
	"strconv"

	"equran/backend/internal/proxy"
)

type ProxyHandler struct {
	svc *proxy.Service
}

func NewProxyHandler(svc *proxy.Service) *ProxyHandler {
	return &ProxyHandler{svc: svc}
}

func (h *ProxyHandler) fail(w http.ResponseWriter, what string, err error) {
	if errors.Is(err, proxy.ErrInvalid) {
		writeError(w, http.StatusBadRequest, "parameter tidak valid")
		return
	}
	log.Println(what+":", err)
	writeError(w, http.StatusBadGateway, "gagal mengambil data dari sumber")
}

func (h *ProxyHandler) Arbain(w http.ResponseWriter, r *http.Request) {
	raw, err := h.svc.Arbain(r.Context())
	if err != nil {
		h.fail(w, "arbain", err)
		return
	}
	writeJSON(w, http.StatusOK, raw)
}

func (h *ProxyHandler) Hadith(w http.ResponseWriter, r *http.Request) {
	raw, err := h.svc.Hadith(r.Context(), r.PathValue("kitab"), r.PathValue("nomor"))
	if err != nil {
		h.fail(w, "hadits", err)
		return
	}
	writeJSON(w, http.StatusOK, raw)
}

func (h *ProxyHandler) Reverse(w http.ResponseWriter, r *http.Request) {
	lat, err1 := strconv.ParseFloat(r.URL.Query().Get("lat"), 64)
	lng, err2 := strconv.ParseFloat(r.URL.Query().Get("lng"), 64)
	if err1 != nil || err2 != nil {
		writeError(w, http.StatusBadRequest, "lat dan lng wajib diisi")
		return
	}
	raw, err := h.svc.Reverse(r.Context(), lat, lng)
	if err != nil {
		h.fail(w, "geocode", err)
		return
	}
	writeJSON(w, http.StatusOK, raw)
}
