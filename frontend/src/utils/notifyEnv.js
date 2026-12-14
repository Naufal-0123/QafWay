// Mendeteksi lingkungan notifikasi dan menjelaskan, dalam bahasa awam, kenapa pengingat
// bisa atau tidak bisa diaktifkan di perangkat ini.
export function detectNotifyEnv(win = window) {
  const nav = win.navigator ?? {};
  const ua = nav.userAgent ?? "";
  return {
    supported: "Notification" in win,
    serviceWorker: "serviceWorker" in nav,
    secure: win.isSecureContext !== false,
    ios:
      /iPad|iPhone|iPod/.test(ua) ||
      (nav.platform === "MacIntel" && nav.maxTouchPoints > 1),
    standalone: !!(
      win.matchMedia?.("(display-mode: standalone)")?.matches || nav.standalone
    ),
    // Penanda WebView Android ("; wv)") dan pembungkus umum yang tidak menyediakan notifikasi web
    webview: /; wv\)|WebView/i.test(ua),
  };
}

/**
 * @returns {{ level: 'ok'|'warn'|'error', title: string, steps: string[] }}
 */
export function explainNotify(env, permission) {
  if (!env.secure) {
    return {
      level: "error",
      title: "Notifikasi hanya berfungsi lewat koneksi aman (HTTPS)",
      steps: ["Buka QafWay lewat alamat yang diawali https://."],
    };
  }
  if (!env.supported) {
    if (env.ios && !env.standalone) {
      return {
        level: "warn",
        title: "Di iPhone/iPad, QafWay perlu dipasang ke Layar Utama dulu",
        steps: [
          "Buka QafWay di Safari.",
          "Ketuk tombol Bagikan, lalu pilih Tambah ke Layar Utama.",
          "Buka QafWay dari ikon barunya, lalu aktifkan pengingat di sini. Fitur ini membutuhkan iOS 16.4 atau lebih baru.",
        ],
      };
    }
    if (env.webview) {
      return {
        level: "error",
        title:
          "Aplikasi ini membuka QafWay lewat WebView yang tidak mendukung notifikasi web",
        steps: [
          "Buka QafWay lewat Chrome (Android) atau Safari (iPhone), lalu pasang ke Layar Utama.",
          "Atau gunakan versi aplikasi native yang memakai notifikasi bawaan perangkat.",
        ],
      };
    }
    return {
      level: "error",
      title: "Browser ini belum mendukung notifikasi web",
      steps: [
        "Coba buka QafWay di Chrome, Edge, Firefox, atau Safari versi terbaru.",
      ],
    };
  }
  if (permission === "denied") {
    return {
      level: "error",
      title: "Notifikasi QafWay sedang diblokir",
      steps: [
        "Buka pengaturan situs atau aplikasi di perangkat Anda.",
        "Pilih Notifikasi untuk QafWay, lalu ubah menjadi Izinkan.",
        "Kembali ke halaman ini dan aktifkan pengingat.",
      ],
    };
  }
  if (permission === "granted") {
    return { level: "ok", title: "Notifikasi siap dipakai", steps: [] };
  }
  return {
    level: "warn",
    title: "Izin notifikasi belum diminta",
    steps: [
      "Aktifkan salah satu pengingat di bawah; browser akan menanyakan izin.",
    ],
  };
}
