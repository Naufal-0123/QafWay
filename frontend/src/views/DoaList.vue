<script setup>
import Icon from '../components/Icon.vue'
import { ref, computed, onMounted } from 'vue'
import { getDoaList } from '../api/doa'
import { fold } from '../utils/text'
import { useCopy } from '../utils/clipboard'

const items = ref([])
const loading = ref(true)
const error = ref('')
const query = ref('')
const openId = ref(null)

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await getDoaList()
    items.value = data.items ?? []
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
onMounted(load)

const filtered = computed(() => {
  const q = fold(query.value)
  if (!q) return items.value
  return items.value.filter((d) => fold([d.nama, d.idn, d.tr, ...(d.tag ?? [])].join(' ')).includes(q))
})

const toggle = (id) => (openId.value = openId.value === id ? null : id)

const { copiedId: copied, copy: doCopy } = useCopy()
function copy(d) {
  doCopy(d.id, [d.nama, d.ar, d.tr, d.idn].filter(Boolean).join('\n\n'))
}
</script>

<template>
  <div class="doa">
    <h1>Doa</h1>

    <div class="search">
      <input
        v-model="query"
        class="input"
        type="search"
        placeholder="Cari doa (nama, arti, atau kata kunci)"
        aria-label="Cari doa"
        autocomplete="off"
      />
      <button v-if="query" class="clear" aria-label="Hapus pencarian" @click="query = ''"><Icon name="x" /></button>
    </div>

    <div v-if="loading" aria-busy="true">
      <div v-for="n in 5" :key="n" class="card skeleton"></div>
    </div>
    <div v-else-if="error" class="error" role="alert">
      <span>{{ error }}</span>
      <button class="btn" @click="load">Coba lagi</button>
    </div>
    <p v-else class="muted count" aria-live="polite">{{ filtered.length }} doa ditemukan</p>

    <article v-for="d in filtered" :key="d.id" class="card doa-card">
      <button class="head" :aria-expanded="openId === d.id" @click="toggle(d.id)">
        <span class="num">{{ d.id }}</span>
        <span class="nama">{{ d.nama }}</span>
        <span class="chev" :class="{ up: openId === d.id }" aria-hidden="true"></span>
      </button>

      <div v-if="openId === d.id" class="body">
        <p class="ar" dir="rtl" lang="ar">{{ d.ar }}</p>
        <p v-if="d.tr" class="tr">{{ d.tr }}</p>
        <p v-if="d.idn" class="idn">{{ d.idn }}</p>
        <p v-if="d.tentang" class="tentang muted">{{ d.tentang }}</p>
        <button class="btn copy-btn" @click="copy(d)">{{ copied === d.id ? 'Tersalin' : 'Salin doa' }}</button>
        <div v-if="d.tag?.length" class="tags">
          <span v-for="t in d.tag" :key="t" class="tag">{{ t }}</span>
        </div>
      </div>
    </article>

    <p v-if="!loading && !error && !filtered.length" class="muted center">Doa tidak ditemukan.</p>
  </div>
</template>

<style scoped>
.center { text-align: center; }

/* Perbaikan Tata Letak Filter & Search agar Sejajar dan Nyaman */






@media (min-width: 640px) { 
   
  
}

.count { 
  margin: .6rem 0 1rem; 
  font-size: .85rem; 
}

.card.doa-card { 
  padding: 0; 
  margin: .6rem 0; 
  overflow: hidden; 
  transition: border-color 0.2s ease;
}

.card.doa-card:hover {
  border-color: var(--primary);
}

.head {
  width: 100%; 
  min-height: 60px; 
  display: grid; 
  grid-template-columns: auto 1fr auto; 
  gap: .8rem; 
  align-items: center;
  padding: .8rem 1rem; 
  border: 0; 
  background: transparent; 
  cursor: pointer; 
  text-align: left; 
  font: inherit; 
  color: inherit;
}

.head:hover { 
  background: var(--primary-soft); 
}

.nama { 
  font-weight: 600; 
  line-height: 1.4; 
}

.chev { 
  width: .55rem; 
  height: .55rem; 
  margin: 0 .3rem .15rem 0; 
  border-right: 2px solid var(--muted); 
  border-bottom: 2px solid var(--muted); 
  transform: rotate(45deg); 
  transition: transform .2s ease; 
}

.chev.up { 
  transform: rotate(-135deg); 
  margin: .15rem .3rem 0 0; 
}

.body { 
  padding: .4rem 1.2rem 1.4rem; 
  border-top: 1px solid var(--border);
  background: var(--surface);
}

.ar { 
  font-size: var(--arab-size); 
  line-height: 2.4; 
  margin: .6rem 0 .8rem; 
  font-family: var(--arab-font); 
  text-align: right;
}

.tr { 
  color: var(--primary); 
  font-style: italic; 
  margin: .4rem 0; 
  font-size: .95rem;
}

.idn { 
  margin: .6rem 0; 
  line-height: 1.6;
}

.tentang { 
  font-size: .88rem; 
  margin: .8rem 0; 
  white-space: pre-line; 
  line-height: 1.5;
}

.copy-btn {
  margin-top: .4rem;
}

.tags { 
  display: flex; 
  flex-wrap: wrap; 
  gap: .4rem; 
  margin-top: 1rem; 
}

.tag { 
  font-size: .75rem; 
  padding: .15rem .75rem; 
  border-radius: var(--r-pill); 
  background: var(--gold-soft); 
  color: var(--gold); 
  font-weight: 500;
}
</style>