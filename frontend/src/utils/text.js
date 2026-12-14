// Normalisasi untuk pencarian: huruf kecil, tanpa harakat/aksen/apostrof, tanda baca jadi spasi.
// "Al-Baqarah", "al baqarah" dan "AL BAQARAH" sama; "Ar-Rahmān" cocok dengan "ar rahman".
export function fold(value) {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '')
    .replace(/[\u02bf\u02be'`\u2019]/g, '')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim()
}

// Cocok walau spasi/tanda hubung berbeda: "albaqarah" juga menemukan "Al-Baqarah"
export function matches(haystack, query) {
  const h = fold(haystack)
  const q = fold(query)
  if (!q) return true
  return h.includes(q) || h.replace(/ /g, '').includes(q.replace(/ /g, ''))
}
