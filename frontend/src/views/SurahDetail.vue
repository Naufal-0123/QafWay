<script setup>
import { ref, computed, watch, onBeforeUnmount, nextTick } from "vue";
import { useRoute, useRouter } from "vue-router";
import { getSurah } from "../api/quran";
import { getTajwid } from "../api/tajwid";
import AyahCard from "../components/AyahCard.vue";
import BackLink from "../components/BackLink.vue";
import { fold } from "../utils/text";
import { readJSON, writeJSON } from "../utils/storage";
import BookmarkSheet from "../components/BookmarkSheet.vue";
import Icon from "../components/Icon.vue";
import { useBookmarks } from "../composables/useBookmarks";

const route = useRoute();
const router = useRouter();

const surah = ref(null);
const loading = ref(true);
const error = ref("");
const audioError = ref("");

// Preferensi baca diingat antar kunjungan
const PREFS_KEY = "qafway:reader";
const saved = readJSON(PREFS_KEY, {});
const qari = ref(saved.qari ?? "01");
const showLatin = ref(saved.showLatin ?? true);
const showTranslation = ref(saved.showTranslation ?? true);
const repeatMode = ref(saved.repeatMode ?? "off"); // 'off' | 'one' | 'all'
const fontScale = ref(saved.fontScale ?? 1);
watch([qari, showLatin, showTranslation, repeatMode, fontScale], () =>
  writeJSON(PREFS_KEY, {
    qari: qari.value,
    showLatin: showLatin.value,
    showTranslation: showTranslation.value,
    repeatMode: repeatMode.value,
    fontScale: fontScale.value,
  }),
);

const playingAyah = ref(null);
const isPlaying = ref(false);
const flashAyah = ref(null);
const ayahQuery = ref("");
const { isSaved } = useBookmarks();
const sheetTarget = ref(null);

// Mode tajwid memakai kartu ayat yang sama; hanya teks Arabnya yang diwarnai
const showTajwid = ref(false);
const tajwidLoading = ref(false);
const tajwidData = ref(null);
const selectedRule = ref("");

const RULES = [
  { key: "ghunnah", label: "Ghunnah", desc: "Dengung pada nun atau mim bertasydid, ditahan sekitar 2 harakat." },
  { key: "ikhfa", label: "Ikhfa", desc: "Nun mati atau tanwin bertemu 15 huruf ikhfa, dibaca samar disertai dengung." },
  { key: "ikhfa_shafawi", label: "Ikhfa Syafawi", desc: "Mim mati bertemu huruf ba, dibaca samar disertai dengung." },
  { key: "iqlab", label: "Iqlab", desc: "Nun mati atau tanwin bertemu huruf ba, bunyinya diganti menjadi mim disertai dengung." },
  { key: "idgham_ghunnah", label: "Idgham bighunnah", desc: "Nun mati atau tanwin bertemu ya, nun, mim, atau wau; dilebur dengan dengung." },
  { key: "idgham_no_ghunnah", label: "Idgham bilaghunnah", desc: "Nun mati atau tanwin bertemu lam atau ra; dilebur tanpa dengung." },
  { key: "idgham_shafawi", label: "Idgham Syafawi", desc: "Mim mati bertemu mim; dilebur disertai dengung." },
  { key: "idgham_mutajanisayn", label: "Idgham mutajanisain", desc: "Dua huruf yang satu makhraj bertemu, huruf pertama sukun; dilebur." },
  { key: "idgham_mutaqaribayn", label: "Idgham mutaqaribain", desc: "Dua huruf yang berdekatan makhraj atau sifatnya bertemu; dilebur." },
  { key: "qalqalah", label: "Qalqalah", desc: "Pantulan bunyi pada huruf ق ط ب ج د ketika sukun." },
  { key: "madda_normal", label: "Mad thabi'i", desc: "Mad asli, dipanjangkan 2 harakat." },
  { key: "madda_permissible", label: "Mad ja'iz", desc: "Mad yang boleh dibaca 2, 4, atau 6 harakat." },
  { key: "madda_obligatory", label: "Mad wajib muttasil", desc: "Mad bertemu hamzah dalam satu kata, dipanjangkan 4 sampai 5 harakat." },
  { key: "madda_necessary", label: "Mad lazim", desc: "Mad bertemu sukun asli atau tasydid, wajib dipanjangkan 6 harakat." },
  { key: "hamzat_wasl", label: "Hamzah wasal", desc: "Hamzah yang tidak dibaca ketika bersambung dengan kata sebelumnya." },
  { key: "laam_shamsiyah", label: "Lam syamsiyah", desc: 'Lam pada "al" tidak dibaca dan melebur ke huruf sesudahnya.' },
  { key: "silent", label: "Huruf tidak dibaca", desc: "Huruf yang ditulis tetapi tidak dilafalkan." },
];
const RULE_BY_KEY = Object.fromEntries(RULES.map((r) => [r.key, r]));

const qariNames = {
  "01": "Abdullah Al-Juhany",
  "02": "Abdul Muhsin Al-Qasim",
  "03": "Abdurrahman as-Sudais",
  "04": "Ibrahim Al-Dossari",
  "05": "Misyari Rasyid Al-Afasy",
  "06": "Yasser Al-Dosari",
};

const qariIds = computed(() => Object.keys(surah.value?.audioFull ?? {}).sort());
const description = computed(() => (surah.value?.deskripsi ?? "").replace(/<[^>]*>/g, ""));
const next = computed(() => surah.value?.suratSelanjutnya?.nomor ?? null);
const prev = computed(() => surah.value?.suratSebelumnya?.nomor ?? null);

// Pencarian saja: daftar ayat tidak pernah dipotong oleh status audio
const filteredAyat = computed(() => {
  const list = surah.value?.ayat ?? [];
  const q = fold(ayahQuery.value);
  if (!q) return list;
  return list.filter(
    (a) =>
      fold(a.teksIndonesia).includes(q) ||
      fold(a.teksLatin).includes(q) ||
      String(a.nomorAyat) === q,
  );
});

const tajwidByAyah = computed(() => {
  const map = {};
  for (const v of tajwidData.value?.verses ?? []) map[v.ayah] = v.segments;
  return map;
});

const presentRules = computed(() => {
  const seen = new Set();
  for (const v of tajwidData.value?.verses ?? []) {
    for (const s of v.segments) if (s.rule) seen.add(s.rule);
  }
  return RULES.filter((r) => seen.has(r.key));
});

const selectedRuleInfo = computed(() => RULE_BY_KEY[selectedRule.value] ?? null);
const pickRule = (key) => (selectedRule.value = selectedRule.value === key ? "" : key);
const colorOf = (rule) => (RULE_BY_KEY[rule] ? `var(--tj-${rule})` : undefined);

async function loadTajwid(nomor, token) {
  tajwidLoading.value = true;
  try {
    const data = await getTajwid(nomor);
    if (token === requestId) tajwidData.value = data;
  } catch {
    if (token === requestId) tajwidData.value = null;
  } finally {
    if (token === requestId) tajwidLoading.value = false;
  }
}

function toggleTajwidMode() {
  showTajwid.value = !showTajwid.value;
  selectedRule.value = "";
  if (showTajwid.value && !tajwidData.value && surah.value) {
    loadTajwid(surah.value.nomor, requestId);
  }
}

function changeFontSize(delta) {
  const value = Number((fontScale.value + delta).toFixed(1));
  if (value >= 0.8 && value <= 1.6) fontScale.value = value;
}

// Ketuk ikon bookmark: pilih folder (ayat) atau simpan seluruh surah
function openSheet(ayah = null) {
  sheetTarget.value = {
    surah: surah.value.nomor,
    namaLatin: surah.value.namaLatin,
    ayat: ayah ? ayah.nomorAyat : null,
    preview: ayah ? ayah.teksIndonesia : `${surah.value.arti}, ${surah.value.jumlahAyat} ayat`,
  };
}

const isBookmarked = (a) => isSaved(surah.value?.nomor, a.nomorAyat);

// ---------- Audio ----------
const audio = new Audio();
audio.preload = "auto";
const warm = new Audio(); // memuat ayat berikutnya lebih dulu agar tidak ada jeda
warm.preload = "auto";
let currentUrl = "";
let flashTimer = 0;

const audioUrl = (ayah) => ayah.audio?.[qari.value] || ayah.audio?.["01"];
const indexOfPlaying = () =>
  (surah.value?.ayat ?? []).findIndex((a) => a.nomorAyat === playingAyah.value);

function stop() {
  audio.pause();
  currentUrl = "";
  playingAyah.value = null;
  isPlaying.value = false;
}

function pauseAudio() {
  audio.pause();
  isPlaying.value = false;
}

async function scrollToAyah(nomorAyat) {
  await nextTick();
  const el = document.getElementById(`ayah-${nomorAyat}`);
  if (!el) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  flashAyah.value = nomorAyat;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => (flashAyah.value = null), 2000);
}

function updateMediaSession(ayah) {
  if (!("mediaSession" in navigator) || typeof MediaMetadata === "undefined") return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: `QS. ${surah.value.namaLatin}: ${ayah.nomorAyat}`,
    artist: qariNames[qari.value] ?? "Murottal",
    album: "QafWay",
  });
}

function preloadNext(ayah) {
  const list = surah.value?.ayat ?? [];
  const i = list.findIndex((a) => a.nomorAyat === ayah.nomorAyat);
  const url = list[i + 1] && audioUrl(list[i + 1]);
  if (url && warm.src !== url) warm.src = url;
}

async function play(ayah) {
  const url = audioUrl(ayah);
  if (!url) return;
  audioError.value = "";
  if (currentUrl !== url) {
    audio.src = url;
    currentUrl = url;
  }
  playingAyah.value = ayah.nomorAyat;
  try {
    await audio.play();
    isPlaying.value = true;
    scrollToAyah(ayah.nomorAyat);
    updateMediaSession(ayah);
    preloadNext(ayah);
  } catch (e) {
    if (e?.name === "AbortError") return; // digantikan oleh pemutaran lain
    stop();
    audioError.value = "Audio tidak dapat diputar. Periksa koneksi internet Anda lalu coba lagi.";
  }
}

function toggle(ayah) {
  if (playingAyah.value === ayah.nomorAyat && isPlaying.value) pauseAudio();
  else play(ayah);
}

function toggleFullAudio() {
  const list = surah.value?.ayat ?? [];
  if (!list.length) return;
  if (isPlaying.value) return pauseAudio();
  const resume = list.find((a) => a.nomorAyat === playingAyah.value);
  play(resume ?? filteredAyat.value[0] ?? list[0]);
}

function step(delta) {
  const list = surah.value?.ayat ?? [];
  const target = list[indexOfPlaying() + delta];
  if (target) play(target);
}

function cycleRepeatMode() {
  repeatMode.value = repeatMode.value === "off" ? "one" : repeatMode.value === "one" ? "all" : "off";
}

const repeatLabel = computed(
  () => ({ off: "Ulangi: mati", one: "Ulangi: 1 ayat", all: "Ulangi: semua" })[repeatMode.value],
);

let autoplayNext = false;
audio.onended = () => {
  const list = surah.value?.ayat ?? [];
  const idx = indexOfPlaying();
  if (repeatMode.value === "one" && idx >= 0) return play(list[idx]);
  if (idx >= 0 && idx < list.length - 1) return play(list[idx + 1]);
  if (repeatMode.value === "all" && list.length) return play(list[0]);
  if (next.value) {
    autoplayNext = true;
    router.push(`/surah/${next.value}`);
    return;
  }
  stop();
};
audio.onerror = () => {
  if (!currentUrl) return;
  stop();
  audioError.value = "Audio gagal dimuat. Periksa koneksi internet Anda lalu coba lagi.";
};

// Qari diganti saat sedang memutar: lanjutkan ayat yang sama dengan qari baru
watch(qari, () => {
  const list = surah.value?.ayat ?? [];
  const current = list.find((a) => a.nomorAyat === playingAyah.value);
  if (!current) return;
  const wasPlaying = isPlaying.value;
  currentUrl = "";
  if (wasPlaying) play(current);
  else stop();
});

if ("mediaSession" in navigator) {
  const set = (action, handler) => {
    try {
      navigator.mediaSession.setActionHandler(action, handler);
    } catch {
      /* aksi tidak didukung */
    }
  };
  set("play", toggleFullAudio);
  set("pause", pauseAudio);
  set("nexttrack", () => step(1));
  set("previoustrack", () => step(-1));
}

onBeforeUnmount(() => {
  stop();
  audio.onended = null;
  audio.onerror = null;
  clearTimeout(flashTimer);
  if ("mediaSession" in navigator) {
    for (const a of ["play", "pause", "nexttrack", "previoustrack"]) {
      try {
        navigator.mediaSession.setActionHandler(a, null);
      } catch {
        /* abaikan */
      }
    }
  }
});

// ---------- Pemuatan surah ----------
let requestId = 0;

watch(
  () => [route.params.nomor, route.query.ayah],
  async ([nomor, targetAyah]) => {
    if (!nomor) return;

    // Hanya parameter ?ayah= yang berubah: cukup gulir, tidak perlu memuat ulang
    if (surah.value && String(surah.value.nomor) === String(nomor)) {
      if (targetAyah) scrollToAyah(Number(targetAyah));
      return;
    }

    const token = ++requestId;
    stop();
    loading.value = true;
    error.value = "";
    audioError.value = "";
    ayahQuery.value = "";
    tajwidData.value = null;
    selectedRule.value = "";

    try {
      const data = await getSurah(nomor);
      if (token !== requestId) return; // respons usang
      surah.value = data;
      document.title = `${data.namaLatin} · QafWay`;
    } catch (e) {
      if (token !== requestId) return;
      error.value = e.message;
      surah.value = null;
    } finally {
      if (token === requestId) loading.value = false;
    }
    if (!surah.value || token !== requestId) return;

    if (showTajwid.value) loadTajwid(nomor, token);

    await nextTick();
    if (autoplayNext) {
      autoplayNext = false;
      const first = surah.value.ayat?.[0];
      if (first) play(first);
    } else if (targetAyah) {
      scrollToAyah(Number(targetAyah));
    }
  },
  { immediate: true },
);
</script>

<template>
  <div class="surah-detail-page">
    <BackLink to="/">Al-Qur’an</BackLink>

    <div v-if="loading" aria-busy="true">
      <div class="card skeleton" style="height: 180px"></div>
      <div class="card skeleton" style="height: 120px"></div>
    </div>
    <p v-else-if="error" class="error" role="alert">{{ error }}</p>

    <template v-else-if="surah">
      <section class="card hero">
        <p class="arab-title" dir="rtl" lang="ar">{{ surah.nama }}</p>
        <h1>{{ surah.namaLatin }}</h1>
        <p class="muted">{{ surah.arti }}, {{ surah.jumlahAyat }} ayat, {{ surah.tempatTurun }}</p>
        <div class="hero-actions">
          <RouterLink :to="`/surah/${surah.nomor}/tafsir`" class="btn">Baca Tafsir</RouterLink>
          <button class="btn" :aria-pressed="isSaved(surah.nomor, null)" @click="openSheet()">
            <Icon name="bookmark" /> {{ isSaved(surah.nomor, null) ? 'Surah tersimpan' : 'Simpan surah' }}
          </button>
        </div>
        <p v-if="description" class="desc">{{ description }}</p>
      </section>

      <section class="toolbar" aria-label="Pengaturan bacaan">
        <label class="qari-label">
          <span class="sr-only">Pilih qari</span>
          <select v-model="qari">
            <option v-for="id in qariIds" :key="id" :value="id">
              {{ qariNames[id] || `Qari ${id}` }}
            </option>
          </select>
        </label>
        <button class="chip" :class="{ on: showLatin }" :aria-pressed="showLatin" @click="showLatin = !showLatin">
          Latin
        </button>
        <button
          class="chip"
          :class="{ on: showTranslation }"
          :aria-pressed="showTranslation"
          @click="showTranslation = !showTranslation"
        >
          Terjemahan
        </button>
        <button class="chip" :class="{ on: showTajwid }" :aria-pressed="showTajwid" @click="toggleTajwidMode">
          Tajwid
        </button>
        <button
          class="chip"
          :class="{ on: repeatMode !== 'off' }"
          :aria-pressed="repeatMode !== 'off'"
          @click="cycleRepeatMode"
        >
          {{ repeatLabel }}
        </button>

        <div class="font-controls" role="group" aria-label="Ukuran teks Arab">
          <button class="chip" :disabled="fontScale <= 0.8" aria-label="Kecilkan teks Arab" @click="changeFontSize(-0.1)">
            A−
          </button>
          <button class="chip" :disabled="fontScale >= 1.6" aria-label="Besarkan teks Arab" @click="changeFontSize(0.1)">
            A+
          </button>
        </div>
      </section>

      <section v-if="showTajwid" class="card tajwid-panel">
        <p v-if="tajwidLoading" class="muted small">Memuat penanda warna tajwid…</p>
        <template v-else-if="presentRules.length">
          <div class="legend" role="group" aria-label="Keterangan warna tajwid">
            <button
              v-for="r in presentRules"
              :key="r.key"
              class="chip"
              :class="{ on: selectedRule === r.key }"
              :aria-pressed="selectedRule === r.key"
              @click="pickRule(r.key)"
            >
              <i class="sw" :style="{ background: colorOf(r.key) }"></i>{{ r.label }}
            </button>
          </div>
          <div v-if="selectedRuleInfo" class="rule-info" aria-live="polite">
            <strong :style="{ color: colorOf(selectedRuleInfo.key) }">{{ selectedRuleInfo.label }}: </strong>
            <span>{{ selectedRuleInfo.desc }}</span>
          </div>
          <p v-else class="muted small">
            Pilih label hukum di atas, atau ketuk huruf berwarna, untuk melihat penjelasan bacaannya.
          </p>
        </template>
        <p v-else class="muted small">Data warna tajwid tidak tersedia untuk surah ini.</p>
      </section>

      <div class="search">
        <input
          v-model="ayahQuery"
          class="input"
          type="search"
          placeholder="Cari ayat di surah ini (terjemahan, latin, atau nomor)"
          aria-label="Cari ayat"
        />
        <button v-if="ayahQuery" class="clear" aria-label="Hapus pencarian ayat" @click="ayahQuery = ''"><Icon name="x" /></button>
      </div>

      <div class="audio-banner card">
        <span>Murottal {{ qariNames[qari] || "" }}</span>
        <button class="btn primary" :aria-pressed="isPlaying" @click="toggleFullAudio">
          {{ isPlaying ? "Jeda audio" : playingAyah ? "Lanjutkan audio" : "Putar surah" }}
        </button>
      </div>
      <p v-if="audioError" class="error" role="alert">{{ audioError }}</p>

      <p v-if="!filteredAyat.length" class="muted empty">Ayat tidak ditemukan dalam surah ini.</p>

      <AyahCard
        v-for="a in filteredAyat"
        :key="a.nomorAyat"
        :ayah="a"
        :surah-nomor="surah.nomor"
        :surah-name="surah.namaLatin"
        :playing="playingAyah === a.nomorAyat && isPlaying"
        :highlight="flashAyah === a.nomorAyat"
        :show-latin="showLatin"
        :show-translation="showTranslation"
        :font-scale="fontScale"
        :is-bookmarked="isBookmarked(a)"
        :segments="showTajwid ? (tajwidByAyah[a.nomorAyat] ?? null) : null"
        :rules="RULE_BY_KEY"
        :selected-rule="selectedRule"
        @toggle="toggle(a)"
        @bookmark="openSheet(a)"
        @pick-rule="pickRule"
      />

      <BookmarkSheet v-if="sheetTarget" :target="sheetTarget" @close="sheetTarget = null" />

      <nav class="pager" aria-label="Surah sebelum dan sesudah">
        <RouterLink v-if="prev" :to="`/surah/${prev}`" class="btn"><Icon name="chevron-left" /> Sebelumnya</RouterLink>
        <span v-else></span>
        <RouterLink v-if="next" :to="`/surah/${next}`" class="btn">Berikutnya <Icon name="chevron-right" /></RouterLink>
      </nav>
    </template>
  </div>
</template>

<style scoped>
.hero-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: .6rem; margin-top: .5rem; }
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
  margin-bottom: 1rem;
}
.toolbar select {
  width: min(220px, 100%);
}
.font-controls {
  display: flex;
  gap: 0.3rem;
  margin-left: auto;
}
.font-controls .chip:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.tajwid-panel {
  margin-bottom: 1rem;
  padding: 0.9rem 1rem;
}
.small {
  margin: 0.4rem 0 0;
  font-size: 0.85rem;
}
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sw {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  display: inline-block;
  margin-right: 6px;
}
.rule-info {
  margin-top: 0.7rem;
  padding: 0.65rem 0.9rem;
  border-radius: var(--r-sm);
  background: var(--bg);
  font-size: 0.88rem;
  line-height: 1.5;
}

.search {
  margin-bottom: 1rem;
}
.audio-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.8rem 1.2rem;
  margin-bottom: 1rem;
  gap: 1rem;
}
.empty {
  text-align: center;
  margin: 2rem 0;
}

@media (max-width: 480px) {
  .hero {
    padding: 1.2rem 0.8rem;
  }
  .audio-banner {
    flex-direction: column;
    align-items: stretch;
    text-align: center;
  }
  .audio-banner .btn {
    width: 100%;
  }
}
</style>
