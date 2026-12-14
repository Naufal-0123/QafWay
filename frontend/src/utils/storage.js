// Akses localStorage yang aman (mode privat / kuota penuh tidak membuat app error).
export function readJSON(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readText(key, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writeText(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* abaikan */
  }
}

export const LAST_READ_KEY = "qafway:last-read";
export const readLastRead = () => readJSON(LAST_READ_KEY, null);
export const writeLastRead = (mark) =>
  mark ? writeJSON(LAST_READ_KEY, mark) : removeKey(LAST_READ_KEY);

// Satu skema kunci: "qafway:*". Menyalin data lama sekali lalu menghapus kunci lama.
const LEGACY = {
  "equran:theme": "qafway:theme",
  "equran:daily-reminders": "qafway:daily-reminders",
  "equran:prayer-cache": "qafway:prayer-cache",
  "equran:prayer-location": "qafway:prayer-location",
  "equran:reminder": "qafway:reminder",
  "equran:tilawah": "qafway:tilawah",
  "equran:tafsir-scale": "qafway:tafsir-scale",
  qafway_list_mode: "qafway:list-mode",
  "qafway-zakat-prices": "qafway:zakat-prices",
  quran_last_read: "qafway:last-read",
};

export function migrateLegacyKeys() {
  try {
    for (const [oldKey, newKey] of Object.entries(LEGACY)) {
      const old = localStorage.getItem(oldKey);
      if (old == null) continue;
      if (localStorage.getItem(newKey) == null)
        localStorage.setItem(newKey, old);
      localStorage.removeItem(oldKey);
    }
    localStorage.removeItem("equran-index");
  } catch {
    /* abaikan */
  }
}
