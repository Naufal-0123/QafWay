// Arah kiblat dihitung langsung di perangkat (rumus great-circle), jadi tetap
// berfungsi tanpa internet dan koordinat pengguna tidak dikirim ke server.
const KAABA = { lat: 21.4225, lng: 39.8262 }
const R = 6371
const COMPASS = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut']
const rad = (d) => (d * Math.PI) / 180
const round = (v, p) => Math.round(v * 10 ** p) / 10 ** p

export function calculateQibla(lat, lng) {
  const p1 = rad(lat)
  const p2 = rad(KAABA.lat)
  const dl = rad(KAABA.lng - lng)
  const y = Math.sin(dl) * Math.cos(p2)
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)
  const bearing = (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2
  const distanceKm = 2 * R * Math.asin(Math.sqrt(a))
  return {
    bearing: round(bearing, 2),
    compass: COMPASS[Math.floor((round(bearing, 1) + 22.5) / 45) % 8],
    distanceKm: round(distanceKm, 1),
  }
}
