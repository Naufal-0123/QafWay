import { createRouter, createWebHistory } from "vue-router";

// Semua halaman dimuat lazy: bundle awal hanya berisi daftar surah + kerangka aplikasi.
const route = (path, name, loader, title) => ({
  path,
  name,
  component: loader,
  meta: { title },
});

const router = createRouter({
  history: createWebHistory(),

  routes: [
    route(
      "/",
      "surah-list",
      () => import("../views/SurahList.vue"),
      "Al-Qur’an",
    ),
    route(
      "/surah/:nomor(\\d+)",
      "surah-detail",
      () => import("../views/SurahDetail.vue"),
      "Surah",
    ),
    route(
      "/surah/:nomor(\\d+)/tafsir",
      "tafsir",
      () => import("../views/TafsirView.vue"),
      "Tafsir",
    ),
    route(
      "/kalender",
      "kalender",
      () => import("../views/HijriCalendar.vue"),
      "Kalender Hijriyah",
    ),
    route(
      "/jadwal-sholat",
      "jadwal-sholat",
      () => import("../views/PrayerTimes.vue"),
      "Jadwal Sholat",
    ),
    route("/doa", "doa", () => import("../views/DoaList.vue"), "Doa"),
    route("/menu", "menu", () => import("../views/MenuView.vue"), "Lainnya"),
    route(
      "/kiblat",
      "kiblat",
      () => import("../views/QiblaView.vue"),
      "Arah Kiblat",
    ),
    route(
      "/tilawah",
      "tilawah",
      () => import("../views/TilawahView.vue"),
      "Target Tilawah",
    ),
    route(
      "/dzikir",
      "dzikir",
      () => import("../views/DzikirView.vue"),
      "Dzikir Pagi dan Petang",
    ),
    route(
      "/bookmark",
      "bookmark",
      () => import("../views/BookmarkView.vue"),
      "Bookmark",
    ),
    route(
      "/pengingat",
      "pengingat",
      () => import("../views/PengingatView.vue"),
      "Pengingat",
    ),
    route(
      "/zakat",
      "zakat",
      () => import("../views/ZakatView.vue"),
      "Kalkulator Zakat",
    ),
    route(
      "/asmaul-husna",
      "asmaul-husna",
      () => import("../views/AsmaulHusnaView.vue"),
      "Asmaul Husna",
    ),
    route(
      "/kisah-nabi",
      "kisah-nabi",
      () => import("../views/KisahNabiView.vue"),
      "Kisah 25 Nabi",
    ),
    route(
      "/hadits",
      "hadits",
      () => import("../views/HaditsView.vue"),
      "Hadits",
    ),
    route(
      "/:pathMatch(.*)*",
      "not-found",
      () => import("../views/NotFoundView.vue"),
      "Halaman tidak ditemukan",
    ),
  ],

  // Tombol kembali mengembalikan posisi scroll; navigasi baru ke atas halaman.
  // Perpindahan antar ayat (?ayah=) diatur sendiri oleh halaman surah.
  scrollBehavior(to, from, saved) {
    if (saved) return saved;
    if (to.path === from.path) return false;
    return { top: 0 };
  },
});

router.afterEach((to, from) => {
  document.title = to.meta.title ? `${to.meta.title} · QafWay` : "QafWay";
  // Pembaca layar: pindahkan fokus ke konten saat berpindah halaman
  if (to.path !== from.path) {
    requestAnimationFrame(() =>
      document.getElementById("main")?.focus({ preventScroll: true }),
    );
  }
});

export default router;
