// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { nextTick, ref } from "vue";

const surahData = {
  nomor: 1,
  nama: "الفاتحة",
  namaLatin: "Al-Fatihah",
  arti: "Pembukaan",
  jumlahAyat: 3,
  tempatTurun: "Mekah",
  deskripsi: "<p>desk</p>",
  audioFull: { "01": "x.mp3", "05": "y.mp3" },
  suratSelanjutnya: { nomor: 2 },
  suratSebelumnya: null,
  ayat: [1, 2, 3].map((n) => ({
    nomorAyat: n,
    teksArab: "بسم",
    teksLatin: `latin ${n}`,
    teksIndonesia: `terjemah ${n}`,
    audio: { "01": `https://a/${n}.mp3`, "05": `https://b/${n}.mp3` },
  })),
};
vi.mock("../src/api/quran", () => ({
  getSurah: vi.fn(async () => surahData),
  getSurahs: vi.fn(async () => []),
}));
vi.mock("../src/api/tajwid", () => ({
  getTajwid: vi.fn(async () => ({
    verses: [
      {
        ayah: 1,
        segments: [
          { text: "بس", rule: "ghunnah" },
          { text: "م", rule: null },
        ],
      },
    ],
  })),
}));

const playSpy = vi.fn(() => Promise.resolve());
const pauseSpy = vi.fn();
beforeEach(() => {
  localStorage.clear();
  playSpy.mockClear();
  pauseSpy.mockClear();
  window.HTMLMediaElement.prototype.play = playSpy;
  window.HTMLMediaElement.prototype.pause = pauseSpy;
  Element.prototype.scrollIntoView = vi.fn();
  window.matchMedia =
    window.matchMedia ||
    ((q) => ({
      matches: false,
      media: q,
      addEventListener() {},
      removeEventListener() {},
    }));
});

async function mountSurah() {
  const SurahDetail = (await import("../src/views/SurahDetail.vue")).default;
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { template: "<div/>" } },
      { path: "/surah/:nomor", component: SurahDetail },
      { path: "/surah/:nomor/tafsir", component: { template: "<div/>" } },
    ],
  });
  router.push("/surah/1");
  await router.isReady();
  const w = mount(SurahDetail, {
    global: { plugins: [router] },
    attachTo: document.body,
  });
  await flushPromises();
  await nextTick();
  return { w, router };
}

describe("SurahDetail", () => {
  it("menampilkan semua ayat dengan id, dan tidak memotong daftar saat audio diputar", async () => {
    const { w } = await mountSurah();
    expect(w.findAll("article.ayah").length).toBe(3);
    expect(document.getElementById("ayah-2")).not.toBeNull();
    await w.findAll("article.ayah")[1].trigger("click"); // putar ayat 2
    await flushPromises();
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(w.findAll("article.ayah").length).toBe(3); // sebelumnya terpotong jadi 2
    expect(w.findAll("article.ayah")[1].classes()).toContain("active");
  });

  it("jeda lalu lanjut memutar ayat yang sama (tidak mulai dari ayat 1)", async () => {
    const { w } = await mountSurah();
    await w.findAll("article.ayah")[1].trigger("click");
    await flushPromises();
    const banner = () => w.find(".audio-banner button");
    expect(banner().text()).toBe("Jeda audio");
    await banner().trigger("click");
    await flushPromises();
    expect(pauseSpy).toHaveBeenCalled();
    expect(banner().text()).toBe("Lanjutkan audio");
    playSpy.mockClear();
    await banner().trigger("click");
    await flushPromises();
    expect(playSpy).toHaveBeenCalledTimes(1);
    expect(w.findAll("article.ayah")[1].classes()).toContain("active");
  });

  it("mode tajwid memakai kartu yang sama (bintang nomor, tombol sama)", async () => {
    const { w } = await mountSurah();
    const before = w.find("article.ayah").html().replace(/\s+/g, "");
    const hasNum = w.find("article.ayah .num").exists();
    const chip = w.findAll(".toolbar .chip").find((c) => c.text() === "Tajwid");
    await chip.trigger("click");
    await flushPromises();
    expect(w.findAll("article.ayah").length).toBe(3);
    expect(w.find("article.ayah .num").exists()).toBe(hasNum);
    expect(w.find("article.ayah .tj").exists()).toBe(true);
    expect(w.find(".legend .chip").exists()).toBe(true);
    expect(w.find("article.ayah").html().replace(/\s+/g, "")).not.toBe(before);
  });

  it("pencarian tidak sensitif tanda baca dan menyaring ayat", async () => {
    const { w } = await mountSurah();
    await w.find("input[type=search]").setValue("terjemah 3");
    expect(w.findAll("article.ayah").length).toBe(1);
  });

  it("pemilih qari punya nama aksesibel", async () => {
    const { w } = await mountSurah();
    expect(w.find(".qari-label .sr-only").text()).toBe("Pilih qari");
  });

  it("preferensi tersimpan", async () => {
    const { w } = await mountSurah();
    const chip = w.findAll(".toolbar .chip").find((c) => c.text() === "Latin");
    await chip.trigger("click");
    await nextTick();
    expect(JSON.parse(localStorage.getItem("qafway:reader")).showLatin).toBe(
      false,
    );
  });
});

describe("MenuView", () => {
  it("semua kartu adalah tautan (bisa difokus dan dibuka di tab baru)", async () => {
    const MenuView = (await import("../src/views/MenuView.vue")).default;
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }],
    });
    const w = mount(MenuView, { global: { plugins: [router] } });
    const links = w.findAll("a.menu-card");
    expect(links.length).toBe(10);
    expect(links.every((a) => a.attributes("href")?.startsWith("/"))).toBe(
      true,
    );
  });
});

describe("useDialog", () => {
  it("Escape menutup, scroll terkunci lalu dipulihkan", async () => {
    const { useDialog } = await import("../src/composables/useDialog.js");
    const open = ref(true);
    const close = vi.fn(() => (open.value = false));
    const C = {
      setup() {
        useDialog(() => open.value, close);
        return { open };
      },
      template:
        '<div v-if="open" role="dialog" aria-modal="true"><button>a</button><button>b</button></div>',
    };
    document.body.style.overflow = "";
    const w = mount(C, { attachTo: document.body });
    await flushPromises();
    expect(document.body.style.overflow).toBe("hidden");
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    await flushPromises();
    expect(close).toHaveBeenCalled();
    expect(document.body.style.overflow).toBe("");
    w.unmount();
  });
});

describe("utils", () => {
  it("fold/matches toleran ejaan", async () => {
    const { matches } = await import("../src/utils/text.js");
    expect(matches("Al-Baqarah", "al baqarah")).toBe(true);
    expect(matches("Al-Baqarah", "albaqarah")).toBe(true);
    expect(matches("Ar-Rahmān", "ar rahman")).toBe(true);
    expect(matches("Ali 'Imran", "ali imran")).toBe(true);
    expect(matches("Al-Baqarah", "yasin")).toBe(false);
  });
  it("arah kiblat lokal cocok dengan nilai Jakarta (~295 derajat)", async () => {
    const { calculateQibla } = await import("../src/utils/qibla.js");
    const r = calculateQibla(-6.2088, 106.8456);
    expect(r.bearing).toBeGreaterThan(294);
    expect(r.bearing).toBeLessThan(296);
    expect(r.compass).toBe("Barat Laut");
    expect(r.distanceKm).toBeGreaterThan(7900);
    expect(r.distanceKm).toBeLessThan(8000);
  });
  it("migrasi kunci lama ke qafway:*", async () => {
    localStorage.setItem("equran:theme", "dark");
    localStorage.setItem("quran_last_read", '{"a":1}');
    const { migrateLegacyKeys } = await import("../src/utils/storage.js");
    migrateLegacyKeys();
    expect(localStorage.getItem("qafway:theme")).toBe("dark");
    expect(localStorage.getItem("qafway:last-read")).toBe('{"a":1}');
    expect(localStorage.getItem("equran:theme")).toBeNull();
  });
});

describe("utils/prayer", () => {
  const row = {
    subuh: "04:31",
    dzuhur: "11:55",
    ashar: "15:12",
    maghrib: "18:03",
    isya: "19:14",
  };
  it("findNextPrayer memilih sholat berikutnya, dan Subuh besok setelah Isya", async () => {
    const { findNextPrayer } = await import("../src/utils/prayer.js");
    const at = (h, m) => new Date(2026, 11, 13, h, m).getTime();
    const rowFor = () => row;
    expect(findNextPrayer(rowFor, at(12, 0)).key).toBe("ashar");
    const late = findNextPrayer(rowFor, at(21, 0));
    expect(late.key).toBe("subuh");
    expect(late.tomorrow).toBe(true);
  });
  it("findJustStarted tidak terlewat walau timer terlambat 90 detik", async () => {
    const { findJustStarted } = await import("../src/utils/prayer.js");
    const t = new Date(2026, 11, 13, 11, 55, 0).getTime();
    expect(findJustStarted(row, t + 90000).key).toBe("dzuhur");
    expect(findJustStarted(row, t + 5 * 60000)).toBeNull();
  });
  it("upcomingPrayers hanya mengembalikan yang masih di depan", async () => {
    const { upcomingPrayers } = await import("../src/utils/prayer.js");
    const days = { "2026-12-13": row };
    const from = new Date(2026, 11, 13, 12, 0).getTime();
    const keys = [...upcomingPrayers(days, from, from + 36 * 3600000)].map(
      (p) => p.key,
    );
    expect(keys).toEqual(["ashar", "maghrib", "isya"]);
  });
});

describe("clipboard dan ikon", () => {
  it("copyText memakai Clipboard API, dan useCopy mengisi lalu mengosongkan copiedId", async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const { useCopy } = await import("../src/utils/clipboard.js");
    let api;
    const C = {
      setup() {
        api = useCopy(1000);
        return () => null;
      },
    };
    mount(C);
    expect(await api.copy("a", "halo")).toBe(true);
    expect(writeText).toHaveBeenCalledWith("halo");
    expect(api.copiedId.value).toBe("a");
    vi.advanceTimersByTime(1100);
    expect(api.copiedId.value).toBeNull();
    vi.useRealTimers();
  });
  it("copyText gagal bersih bila tidak ada clipboard dan execCommand", async () => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("x")) },
      configurable: true,
    });
    document.execCommand = vi.fn(() => false);
    const { copyText } = await import("../src/utils/clipboard.js");
    expect(await copyText("x")).toBe(false);
  });
  it("Icon menggambar path untuk nama yang dikenal", async () => {
    const Icon = (await import("../src/components/Icon.vue")).default;
    const w = mount(Icon, { props: { name: "x" } });
    expect(w.findAll("path").length).toBe(2);
    expect(w.attributes("aria-hidden")).toBe("true");
  });
});

describe("MenuView stagger", () => {
  it("setiap kartu membawa --i untuk jeda animasi", async () => {
    const MenuView = (await import("../src/views/MenuView.vue")).default;
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }],
    });
    const w = mount(MenuView, { global: { plugins: [router] } });
    const styles = w.findAll("a.menu-card").map((a) => a.attributes("style"));
    expect(styles[0]).toContain("--i: 0");
    expect(styles[9]).toContain("--i: 9");
  });
});

describe("data hadits", () => {
  it("id unik dan setiap entri punya kitab, nomor, judul, perawi", async () => {
    const { HADITS_POPULER } = await import("../src/data/haditsPopuler.js");
    const ids = HADITS_POPULER.map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const h of HADITS_POPULER) {
      expect(h.kitab).toMatch(/^[a-z0-9-]+$/);
      expect(Number.isInteger(h.nomor) && h.nomor > 0).toBe(true);
      expect(h.judul.length).toBeGreaterThan(3);
      expect(h.perawi.length).toBeGreaterThan(3);
    }
    const niat = HADITS_POPULER.find((h) => h.judul.includes("Berkata Baik"));
    expect(niat.nomor).toBe(6018);
  });
});

describe("semua halaman dapat dimuat tanpa galat runtime", () => {
  vi.mock("../src/api/client", () => ({
    get: vi.fn(() => Promise.reject(new Error("jaringan mati"))),
    API_BASE: "",
  }));
  const views = [
    "SurahList",
    "TafsirView",
    "HijriCalendar",
    "PrayerTimes",
    "DoaList",
    "MenuView",
    "QiblaView",
    "TilawahView",
    "DzikirView",
    "PengingatView",
    "BookmarkView",
    "ZakatView",
    "AsmaulHusnaView",
    "KisahNabiView",
    "HaditsView",
    "NotFoundView",
  ];
  for (const name of views) {
    it(`${name}`, async () => {
      const errors = [];
      const mod = (await import(`../src/views/${name}.vue`)).default;
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }],
      });
      router.push("/surah/1/tafsir");
      await router.isReady();
      const w = mount(mod, {
        global: {
          plugins: [router],
          config: { errorHandler: (e) => errors.push(e) },
        },
        attachTo: document.body,
      });
      await flushPromises();
      await nextTick();
      expect(errors.map(String)).toEqual([]);
      expect(w.html().length).toBeGreaterThan(20);
      w.unmount();
    });
  }
  for (const name of [
    "DailyAyah",
    "ReminderToggle",
    "ScrollTopButton",
    "MoneyInput",
    "DynamicIsland",
  ]) {
    it(`komponen ${name}`, async () => {
      const errors = [];
      const mod = (await import(`../src/components/${name}.vue`)).default;
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }],
      });
      router.push("/");
      await router.isReady();
      const w = mount(mod, {
        props:
          name === "MoneyInput"
            ? { modelValue: 1500 }
            : name === "ReminderToggle"
              ? { kind: "fasting", title: "Pengingat puasa" }
              : {},
        global: {
          plugins: [router],
          config: { errorHandler: (e) => errors.push(e) },
        },
      });
      await flushPromises();
      expect(errors.map(String)).toEqual([]);
      w.unmount();
    });
  }
});

describe("pengingat dan lingkungan notifikasi", () => {
  const base = {
    supported: true,
    serviceWorker: true,
    secure: true,
    ios: false,
    standalone: false,
    webview: false,
  };
  it("menjelaskan penyebab tiap kondisi dengan langkah yang jelas", async () => {
    const { explainNotify } = await import("../src/utils/notifyEnv.js");
    expect(explainNotify(base, "granted").level).toBe("ok");
    expect(explainNotify(base, "default").level).toBe("warn");
    const denied = explainNotify(base, "denied");
    expect(denied.level).toBe("error");
    expect(denied.steps.length).toBeGreaterThan(1);
    const ios = explainNotify(
      { ...base, supported: false, ios: true },
      "unsupported",
    );
    expect(ios.title).toMatch(/Layar Utama/);
    expect(ios.steps.join(" ")).toMatch(/16\.4/);
    const wv = explainNotify(
      { ...base, supported: false, webview: true },
      "unsupported",
    );
    expect(wv.title).toMatch(/WebView/);
    expect(
      explainNotify({ ...base, supported: false }, "unsupported").level,
    ).toBe("error");
    expect(explainNotify({ ...base, secure: false }, "default").title).toMatch(
      /HTTPS/,
    );
  });
  it("detectNotifyEnv membaca user agent dan mode standalone", async () => {
    const { detectNotifyEnv } = await import("../src/utils/notifyEnv.js");
    const win = {
      isSecureContext: true,
      navigator: {
        userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel; wv) AppleWebKit",
        maxTouchPoints: 5,
      },
      matchMedia: () => ({ matches: true }),
    };
    const env = detectNotifyEnv(win);
    expect(env.webview).toBe(true);
    expect(env.standalone).toBe(true);
    expect(env.supported).toBe(false);
    const iphone = detectNotifyEnv({
      navigator: {
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
      },
      Notification: function () {},
    });
    expect(iphone.ios).toBe(true);
    expect(iphone.supported).toBe(true);
  });
  it("halaman Pengingat menampilkan status dan ketiga pengaturan", async () => {
    const PengingatView = (await import("../src/views/PengingatView.vue"))
      .default;
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }],
    });
    const w = mount(PengingatView, { global: { plugins: [router] } });
    await flushPromises();
    expect(w.text()).toContain("Pengingat sholat");
    expect(w.text()).toContain("Pengingat puasa sunnah");
    expect(w.text()).toContain("Pengingat tilawah");
    expect(w.text()).toContain("Kirim notifikasi tes");
    expect(w.find(".status").exists()).toBe(true);
  });
});

describe("bookmark: banyak item, per ayat atau surah, dengan folder", () => {
  async function fresh() {
    localStorage.clear();
    const { useBookmarks } = await import("../src/composables/useBookmarks.js");
    const api = useBookmarks();
    api.state.folders.splice(0);
    api.state.items.splice(0);
    return api;
  }
  const t = (surah, ayat, name = "S") => ({
    surah,
    ayat,
    namaLatin: name,
    preview: "teks",
  });

  it("menyimpan banyak bookmark tanpa menimpa yang sebelumnya", async () => {
    const b = await fresh();
    b.toggleSaved(t(2, 255, "Al-Baqarah"));
    b.toggleSaved(t(36, 1, "Yasin"));
    b.toggleSaved(t(18, null, "Al-Kahfi"));
    expect(b.state.items.length).toBe(3);
    expect(b.isSaved(2, 255)).toBe(true);
    expect(b.isSaved(18, null)).toBe(true);
    expect(b.isSaved(18, 5)).toBe(false);
    expect(b.toggleSaved(t(2, 255))).toBe(false); // ketuk lagi = lepas
    expect(b.state.items.length).toBe(2);
  });
  it("validasi nama folder: kosong, duplikat tanpa peduli huruf besar, dan dipangkas", async () => {
    const b = await fresh();
    expect(b.addFolder("   ").ok).toBe(false);
    expect(b.addFolder("  Hafalan   Harian ").folder.name).toBe(
      "Hafalan Harian",
    );
    expect(b.addFolder("hafalan harian").ok).toBe(false);
    expect(b.addFolder("x".repeat(100)).folder.name.length).toBe(40);
  });
  it("satu ayat boleh di beberapa folder, tetapi sekali per folder", async () => {
    const b = await fresh();
    const a = b.addFolder("A").folder,
      c = b.addFolder("B").folder;
    b.toggleSaved(t(1, 1), a.id);
    b.toggleSaved(t(1, 1), c.id);
    b.toggleSaved(t(1, 1), null);
    expect(b.state.items.length).toBe(3);
    expect(b.isInFolder(1, 1, a.id)).toBe(true);
    b.toggleSaved(t(1, 1), a.id);
    expect(b.isInFolder(1, 1, a.id)).toBe(false);
    expect(b.state.items.length).toBe(2);
  });
  it("menghapus folder memindahkan isinya ke Tanpa folder (tanpa duplikat)", async () => {
    const b = await fresh();
    const f = b.addFolder("Sementara").folder;
    b.toggleSaved(t(2, 1), f.id);
    b.toggleSaved(t(3, 1), f.id);
    b.toggleSaved(t(2, 1), null);
    b.deleteFolder(f.id);
    expect(b.state.folders.length).toBe(0);
    expect(b.count("none")).toBe(2); // (2:1 sudah ada di Tanpa folder, jadi digabung) + (3:1)
    expect(b.state.items.every((i) => i.folderId === null)).toBe(true);
  });
  it("memindahkan item, menggabung bila sudah ada di tujuan, dan mengurutkan terbaru di atas", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 1));
    const b = await fresh();
    const f = b.addFolder("F").folder;
    b.toggleSaved(t(5, 1), null);
    vi.advanceTimersByTime(1000);
    b.toggleSaved(t(6, 1), null);
    expect(b.itemsIn("all").map((i) => i.surah)).toEqual([6, 5]);
    const first = b.itemsIn("none").find((i) => i.surah === 5);
    b.moveItem(first.id, f.id);
    expect(b.count(f.id)).toBe(1);
    b.toggleSaved(t(5, 1), null);
    const dup = b.itemsIn("none").find((i) => i.surah === 5);
    b.moveItem(dup.id, f.id);
    expect(b.count(f.id)).toBe(1); // tidak jadi dua
    vi.useRealTimers();
  });
  it("tersimpan di localStorage dan tahan data rusak", async () => {
    const b = await fresh();
    b.addFolder("Simpan");
    b.toggleSaved(t(9, 9));
    await nextTick();
    const raw = JSON.parse(localStorage.getItem("qafway:bookmarks"));
    expect(raw.version).toBe(1);
    expect(raw.folders[0].name).toBe("Simpan");
    expect(raw.items[0].surah).toBe(9);
    localStorage.setItem("qafway:bookmarks", "{rusak");
    vi.resetModules();
    const { useBookmarks } = await import("../src/composables/useBookmarks.js");
    expect(useBookmarks().state.items).toEqual([]);
  });
});

describe("BookmarkSheet dan halaman Bookmark", () => {
  it("sheet: ketuk folder menyimpan, buat folder baru langsung dipakai, tandai terakhir dibaca", async () => {
    localStorage.clear();
    const { useBookmarks } = await import("../src/composables/useBookmarks.js");
    const api = useBookmarks();
    api.state.folders.splice(0);
    api.state.items.splice(0);
    const BookmarkSheet = (await import("../src/components/BookmarkSheet.vue"))
      .default;
    const w = mount(BookmarkSheet, {
      props: {
        target: { surah: 36, namaLatin: "Yasin", ayat: 1, preview: "Ya Sin" },
      },
      attachTo: document.body,
    });
    await flushPromises();
    expect(document.body.textContent).toContain("QS. Yasin: 1");
    await document.body
      .querySelector(".row input")
      .dispatchEvent(new Event("change"));
    await nextTick();
    expect(api.isInFolder(36, 1, null)).toBe(true);
    await document.getElementById("folder-baru").setAttribute("value", "");
    const input = document.getElementById("folder-baru");
    input.value = "Hafalan";
    input.dispatchEvent(new Event("input"));
    document.body
      .querySelector(".new")
      .dispatchEvent(new Event("submit", { cancelable: true }));
    await flushPromises();
    expect(api.state.folders[0].name).toBe("Hafalan");
    expect(api.isInFolder(36, 1, api.state.folders[0].id)).toBe(true);
    document.body.querySelector(".btn.last").click();
    await nextTick();
    expect(JSON.parse(localStorage.getItem("qafway:last-read")).nomorAyat).toBe(
      1,
    );
    w.unmount();
  });
  it("halaman: filter folder, ganti nama, hapus folder dengan konfirmasi", async () => {
    localStorage.clear();
    const { useBookmarks } = await import("../src/composables/useBookmarks.js");
    const api = useBookmarks();
    api.state.folders.splice(0);
    api.state.items.splice(0);
    const f = api.addFolder("Favorit").folder;
    api.toggleSaved(
      {
        surah: 1,
        ayat: 7,
        namaLatin: "Al-Fatihah",
        preview: "jalan yang lurus",
      },
      f.id,
    );
    api.toggleSaved(
      { surah: 18, ayat: null, namaLatin: "Al-Kahfi", preview: "Gua" },
      null,
    );
    const BookmarkView = (await import("../src/views/BookmarkView.vue"))
      .default;
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/:p(.*)*", component: { template: "<div/>" } }],
    });
    const w = mount(BookmarkView, {
      global: { plugins: [router] },
      attachTo: document.body,
    });
    await flushPromises();
    expect(w.findAll("li.item").length).toBe(2);
    expect(w.text()).toContain("Seluruh surah");
    expect(w.text()).toContain("Ayat 7");
    expect(w.find("li a").attributes("href")).toMatch(/\/surah\/(18|1)/);
    const chip = w.findAll(".chip").find((c) => c.text().startsWith("Favorit"));
    await chip.trigger("click");
    expect(w.findAll("li.item").length).toBe(1);
    await w
      .findAll(".folder-head .btn")
      .find((b) => b.text() === "Ganti nama")
      .trigger("click");
    await w.find("#ganti-nama").setValue("Pilihan");
    await w.find(".rename").trigger("submit");
    expect(api.state.folders[0].name).toBe("Pilihan");
    await w
      .findAll(".folder-head .btn")
      .find((b) => b.text() === "Hapus folder")
      .trigger("click");
    expect(w.text()).toContain("tidak ikut terhapus");
    await w.find(".btn.danger").trigger("click");
    expect(api.state.folders.length).toBe(0);
    expect(api.state.items.length).toBe(2); // isi folder tetap ada
    expect(w.findAll("li.item").length).toBe(2);
    w.unmount();
  });
  it("SurahDetail: ikon bookmark pada ayat dan tombol Simpan surah membuka sheet", async () => {
    localStorage.clear();
    const { useBookmarks } = await import("../src/composables/useBookmarks.js");
    const api = useBookmarks();
    api.state.folders.splice(0);
    api.state.items.splice(0);
    const { w } = await mountSurah();
    await w
      .findAll(".hero-actions .btn")
      .find((b) => b.text().includes("Simpan surah"))
      .trigger("click");
    await flushPromises();
    expect(document.body.textContent).toContain("Simpan surah");
    document.body
      .querySelector(".row input")
      .dispatchEvent(new Event("change"));
    await nextTick();
    document.body.querySelector(".btn.done").click();
    await flushPromises();
    expect(w.text()).toContain("Surah tersimpan");
    const bm = w
      .findAll("article.ayah")[1]
      .find('[aria-label="Simpan ayat ke bookmark"]');
    await bm.trigger("click");
    await flushPromises();
    expect(document.body.textContent).toContain("QS. Al-Fatihah: 2");
    w.unmount();
  });
});
