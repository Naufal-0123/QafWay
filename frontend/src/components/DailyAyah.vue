<script setup>
import { useCopy } from '../utils/clipboard'
import { todayKey } from '../utils/dates'
import { ref, onMounted } from 'vue'
import { getDailyAyah } from '../api/daily'

const data = ref(null)
const { copiedId, copy: doCopy } = useCopy()
const state = ref('loading') // 'loading' | 'ok' | 'fail'

onMounted(async () => {
  try {
    data.value = await getDailyAyah(todayKey())
    state.value = 'ok'
  } catch {
    state.value = 'fail' // kartu ini tambahan; jika gagal, cukup tidak ditampilkan
  }
})

function copy() {
  const d = data.value
  if (!d) return
  doCopy('ayah', [d.ayah.teksArab, d.ayah.teksIndonesia, `(QS ${d.surah.namaLatin}: ${d.ayah.nomorAyat})`].join('\n\n'))
}
</script>

<template>
  <div v-if="state === 'loading'" class="card skeleton daily-placeholder" aria-hidden="true"></div>
  <section v-else-if="state === 'ok' && data" class="banner daily" aria-label="Ayat hari ini">
    <span class="label">Ayat hari ini</span>
    <p class="ar" dir="rtl" lang="ar">{{ data.ayah.teksArab }}</p>
    <p class="idn">{{ data.ayah.teksIndonesia }}</p>
    <p class="ref">QS {{ data.surah.namaLatin }}: {{ data.ayah.nomorAyat }}</p>
    <div class="actions">
      <RouterLink :to="`/surah/${data.surah.nomor}?ayah=${data.ayah.nomorAyat}`" class="act">Baca di surah</RouterLink>
      <button class="act" @click="copy">{{ copiedId ? 'Tersalin' : 'Salin' }}</button>
    </div>
  </section>
</template>

<style scoped>.daily-placeholder { height: 215px; margin: 0 0 1rem; }
.ar { font-size: clamp(1.6rem, 6vw, 1.9rem); line-height: 2.2; margin: 8px 0 4px; font-family: var(--arab-font); }
.idn { margin: 4px 0; font-size: .95rem; line-height: 1.6; }
.ref { margin: 6px 0 0; font-size: .85rem; opacity: .9; }
.actions { display: flex; gap: 8px; margin-top: 12px; }
.act {
  min-height: 44px; padding: 0 16px; border-radius: var(--r-pill); display: inline-flex; align-items: center;
  border: 1px solid color-mix(in srgb, currentColor 55%, transparent); background: transparent; color: inherit; font: inherit;
  text-decoration: none; cursor: pointer; transition: background-color .15s;
}
.act:hover { background: color-mix(in srgb, currentColor 14%, transparent); }
.act:active { transform: scale(.97); }
</style>