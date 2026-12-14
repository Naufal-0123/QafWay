<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'

// Tampil selama halaman sudah digulir cukup jauh (tidak hilang sendiri, agar sempat diketuk)
const show = ref(false)

function onScroll() {
  show.value = window.scrollY > 300
}

function toTop() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
}

onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
})
</script>

<template>
  <button
    class="to-top-btn"
    :class="{ show }"
    :aria-hidden="!show"
    :tabindex="show ? 0 : -1"
    aria-label="Kembali ke atas"
    @click="toTop"
  >
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6" /></svg>
  </button>
</template>