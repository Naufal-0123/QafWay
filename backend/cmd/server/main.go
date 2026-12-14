package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	_ "time/tzdata" // zona waktu tertanam, penting untuk Windows

	"equran/backend/internal/cache"
	"equran/backend/internal/config"
	"equran/backend/internal/doa"
	"equran/backend/internal/handler"
	"equran/backend/internal/middleware"
	"equran/backend/internal/prayer"
	"equran/backend/internal/proxy"
	"equran/backend/internal/quran"
	"equran/backend/internal/tajwid"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	store := cache.New()
	store.StartJanitor(ctx, time.Hour)
	quranSvc := quran.NewService(quran.NewClient(cfg.EquranBaseURL), store, cfg.CacheTTL)
	prayerSvc := prayer.NewService(prayer.NewClient(cfg.EquranBaseURL), store, cfg.CacheTTL)
	doaSvc := doa.NewService(doa.NewClient(cfg.DoaBaseURL), store, cfg.CacheTTL)
	tajwidSvc := tajwid.NewService(tajwid.NewClient(cfg.UmmahBaseURL), store, cfg.CacheTTL)

	router := handler.NewRouter(
		handler.NewQuranHandler(quranSvc),
		handler.NewHijriHandler(cfg.HijriOffset, cfg.Location),
		handler.NewPrayerHandler(prayerSvc, cfg.Location),
		handler.NewDoaHandler(doaSvc),
		handler.NewFastingHandler(cfg.HijriOffset),
		handler.NewTajwidHandler(tajwidSvc),
		handler.NewProxyHandler(proxy.NewService(store, cfg.CacheTTL)),
	)
	app := middleware.Chain(router,
		middleware.Recover,
		middleware.Logger,
		middleware.CORS(cfg.CORSOrigin),
		middleware.RateLimit(10, 40),
		middleware.Gzip,
		middleware.CacheControl("public, max-age=300, stale-while-revalidate=3600"),
	)

	srv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           app,
		ReadHeaderTimeout: 5 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdownCtx)
	}()

	log.Printf("server jalan di http://localhost:%s", cfg.Port)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		log.Fatal(err)
	}
}
