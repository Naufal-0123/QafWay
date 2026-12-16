<script setup>
// Ikon garis satu keluarga dengan navigasi (bukan emoji, agar tampil sama di semua perangkat)
const menuItems = [
  { title: 'Pengingat', desc: 'Notifikasi sholat, puasa, dan tilawah', path: '/pengingat',
    icon: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'] },
  { title: 'Tracker Tilawah', desc: 'Target dan progres khatam', path: '/tilawah',
    icon: ['M6 3h12v18l-6-4-6 4z'] },
  { title: 'Doa', desc: 'Kumpulan doa sehari-hari', path: '/doa',
    icon: ['M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z'] },
  { title: 'Bookmark', desc: 'Ayat dan surah tersimpan, per folder', path: '/bookmark',
    icon: ['M6 3h12v18l-6-4-6 4z'] },  
  { title: 'Arah Kiblat', desc: 'Kompas ke Ka’bah', path: '/kiblat',
    icon: ['M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z', 'M16.2 7.8l-2.1 6.3-6.3 2.1 2.1-6.3z'] },  

  { title: 'Kalender Hijriyah dan Puasa Sunnah', desc: 'Tanggal dan hari besar', path: '/kalender',
    icon: ['M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', 'M16 2v4', 'M8 2v4', 'M3 10h18'] },
  { title: 'Hadits', desc: 'Arbain Nawawi dan hadits populer', path: '/hadits',
    icon: ['M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z', 'M14 3v6h6', 'M8 13h8', 'M8 17h6'] },
  { title: 'Asmaul Husna', desc: '99 nama Allah beserta artinya', path: '/asmaul-husna',
    icon: ['M12 2l2.4 5.6L20 8l-4.4 3.9L17 18l-5-3-5 3 1.4-6.1L4 8l5.6-.4z'] },  
  { title: 'Cerita 25 Nabi dan Rasul', desc: 'Kisah, hikmah, dan rujukan Al-Qur’an', path: '/kisah-nabi',
    icon: ['M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z', 'M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z'] },
  { title: 'Kalkulator Zakat', desc: 'Maal, penghasilan, dan fitrah', path: '/zakat',
    icon: ['M3 7h18v13H3z', 'M3 7l2-3h14l2 3', 'M16 13h2'] },
]
</script>

<template>
  <div class="lainnya-container">
    <h1>Lainnya</h1>

    <nav class="grid-menu" aria-label="Fitur lainnya">
      <RouterLink v-for="(item, i) in menuItems" :key="item.path" :to="item.path" class="card menu-card" :style="{ '--i': i }">
        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path v-for="d in item.icon" :key="d" :d="d" />
        </svg>
        <span class="menu-info">
          <strong>{{ item.title }}</strong>
          <span class="muted">{{ item.desc }}</span>
        </span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.lainnya-container { max-width: 900px; margin: 0 auto; }
.grid-menu {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: .8rem;
  margin-top: 1rem;
}
.menu-card { display: flex; align-items: flex-start; gap: 1rem; padding: 1.2rem; margin: 0; min-width: 0; color: inherit; }
.icon { width: 28px; height: 28px; flex: none; color: var(--primary); }
.menu-info { display: grid; gap: 4px; min-width: 0; }
.menu-info strong { font-size: 1rem; font-weight: 600; }
.menu-info .muted { font-size: .85rem; }
</style>
