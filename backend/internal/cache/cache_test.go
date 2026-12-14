package cache

import (
	"errors"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

func TestGetSetExpire(t *testing.T) {
	c := New()
	c.Set("a", 1, time.Hour)
	if v, ok := c.Get("a"); !ok || v.(int) != 1 {
		t.Fatalf("seharusnya ada, dapat %v %v", v, ok)
	}
	c.Set("b", 2, -time.Second)
	if _, ok := c.Get("b"); ok {
		t.Fatal("entri kedaluwarsa tidak boleh dikembalikan")
	}
}

func TestSweepRemovesExpired(t *testing.T) {
	c := New()
	c.Set("hidup", 1, time.Hour)
	c.Set("mati", 2, -time.Second)
	if n := c.Sweep(); n != 1 {
		t.Fatalf("Sweep menghapus %d entri, seharusnya 1", n)
	}
	if len(c.items) != 1 {
		t.Fatalf("sisa entri %d, seharusnya 1", len(c.items))
	}
}

func TestDoRunsOnceForConcurrentCalls(t *testing.T) {
	c := New()
	var calls int32
	var wg sync.WaitGroup
	for i := 0; i < 20; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			v, err := c.Do("k", time.Hour, func() (any, error) {
				atomic.AddInt32(&calls, 1)
				time.Sleep(30 * time.Millisecond)
				return "ok", nil
			})
			if err != nil || v.(string) != "ok" {
				t.Errorf("hasil tidak sesuai: %v %v", v, err)
			}
		}()
	}
	wg.Wait()
	if calls != 1 {
		t.Fatalf("fn dipanggil %d kali, seharusnya 1", calls)
	}
}

func TestDoDoesNotCacheErrors(t *testing.T) {
	c := New()
	_, err := c.Do("e", time.Hour, func() (any, error) { return nil, errors.New("gagal") })
	if err == nil {
		t.Fatal("seharusnya galat")
	}
	v, err := c.Do("e", time.Hour, func() (any, error) { return "pulih", nil })
	if err != nil || v.(string) != "pulih" {
		t.Fatalf("galat tidak boleh disimpan: %v %v", v, err)
	}
}
