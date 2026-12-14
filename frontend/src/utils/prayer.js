// Satu-satunya tempat perhitungan waktu sholat di sisi klien (dipakai Jadwal Sholat,
// Dynamic Island, dan pengingat notifikasi). Semua waktu mengikuti jam perangkat.
export const PRAYERS = [
  ["subuh", "Subuh"],
  ["dzuhur", "Dzuhur"],
  ["ashar", "Ashar"],
  ["maghrib", "Maghrib"],
  ["isya", "Isya"],
];

export { dateKey } from "./dates";

/** Date pada hari `day` dengan jam "HH:MM". */
export function timeOn(day, hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m, 0, 0);
}

/**
 * Sholat wajib berikutnya setelah `nowMs`.
 * `rowFor(date)` mengembalikan baris waktu hari itu ({subuh: "04:31", ...}) atau null.
 */
export function findNextPrayer(rowFor, nowMs, lookaheadDays = 2) {
  const base = new Date(nowMs);
  for (let i = 0; i < lookaheadDays; i++) {
    const day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    const row = rowFor(day);
    if (!row) continue;
    for (const [key, label] of PRAYERS) {
      const time = row[key];
      if (!time) continue;
      const when = timeOn(day, time);
      if (when.getTime() > nowMs) {
        return { key, label, time, when, left: when.getTime() - nowMs, tomorrow: i > 0 };
      }
    }
  }
  return null;
}

/**
 * Sholat yang waktunya baru saja masuk (dalam `windowMs` terakhir). Berbeda dengan
 * membandingkan menit persis, ini tidak terlewat bila timer tertunda saat tab di latar belakang.
 */
export function findJustStarted(row, nowMs, windowMs = 2 * 60 * 1000) {
  if (!row) return null;
  const today = new Date(nowMs);
  for (const [key, label] of PRAYERS) {
    const time = row[key];
    if (!time) continue;
    const diff = nowMs - timeOn(today, time).getTime();
    if (diff >= 0 && diff < windowMs) return { key, label, time };
  }
  return null;
}

/** Semua waktu sholat pada peta jadwal {"YYYY-MM-DD": row} yang jatuh di antara fromMs dan toMs. */
export function* upcomingPrayers(days, fromMs, toMs) {
  for (const [day, row] of Object.entries(days ?? {})) {
    const [Y, M, D] = day.split("-").map(Number);
    for (const [key, label] of PRAYERS) {
      const time = row[key];
      if (!time) continue;
      const when = timeOn(new Date(Y, M - 1, D), time).getTime();
      if (when > fromMs && when < toMs) yield { key, label, time, when };
    }
  }
}
