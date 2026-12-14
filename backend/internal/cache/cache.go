package cache

import (
	"context"
	"sync"
	"time"
)

type item struct {
	value   any
	expires time.Time
}

// Cache sederhana di memori dengan TTL. Entri kedaluwarsa dibuang oleh Sweep
// (dijalankan berkala lewat StartJanitor) agar memori tidak terus bertambah.
type Cache struct {
	mu       sync.RWMutex
	items    map[string]item
	inflight map[string]*call
}

type call struct {
	wg  sync.WaitGroup
	val any
	err error
}

func New() *Cache {
	return &Cache{items: make(map[string]item), inflight: make(map[string]*call)}
}

// Do mengembalikan nilai di cache, atau menjalankan fn sekali saja walau banyak permintaan
// datang bersamaan untuk kunci yang sama (mencegah badai permintaan ke API hulu).
// Hanya hasil tanpa galat yang disimpan.
func (c *Cache) Do(key string, ttl time.Duration, fn func() (any, error)) (any, error) {
	if v, ok := c.Get(key); ok {
		return v, nil
	}
	c.mu.Lock()
	if cl, ok := c.inflight[key]; ok {
		c.mu.Unlock()
		cl.wg.Wait()
		return cl.val, cl.err
	}
	cl := &call{}
	cl.wg.Add(1)
	c.inflight[key] = cl
	c.mu.Unlock()

	cl.val, cl.err = fn()
	if cl.err == nil {
		c.Set(key, cl.val, ttl)
	}
	c.mu.Lock()
	delete(c.inflight, key)
	c.mu.Unlock()
	cl.wg.Done()
	return cl.val, cl.err
}

func (c *Cache) Get(key string) (any, bool) {
	c.mu.RLock()
	it, ok := c.items[key]
	c.mu.RUnlock()
	if !ok || time.Now().After(it.expires) {
		return nil, false
	}
	return it.value, true
}

func (c *Cache) Set(key string, value any, ttl time.Duration) {
	c.mu.Lock()
	c.items[key] = item{value: value, expires: time.Now().Add(ttl)}
	c.mu.Unlock()
}

// Sweep menghapus semua entri yang sudah kedaluwarsa dan mengembalikan jumlahnya.
func (c *Cache) Sweep() int {
	now := time.Now()
	removed := 0
	c.mu.Lock()
	for k, it := range c.items {
		if now.After(it.expires) {
			delete(c.items, k)
			removed++
		}
	}
	c.mu.Unlock()
	return removed
}

// StartJanitor menjalankan Sweep setiap interval sampai ctx dibatalkan.
func (c *Cache) StartJanitor(ctx context.Context, interval time.Duration) {
	go func() {
		t := time.NewTicker(interval)
		defer t.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-t.C:
				c.Sweep()
			}
		}
	}()
}
