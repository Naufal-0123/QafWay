<script setup>
import { ref, computed } from 'vue'
import Icon from '../components/Icon.vue'
import { useBookmarks } from '../composables/useBookmarks'
import { readLastRead } from '../utils/storage'

const { state, addFolder, renameFolder, deleteFolder, removeItem, moveItem, itemsIn, count } = useBookmarks()

const filter = ref('all') // 'all' | 'none' | id folder
const last = readLastRead()

const activeFolder = computed(() => state.folders.find((f) => f.id === filter.value) ?? null)
const items = computed(() => itemsIn(filter.value))

// Folder baru
const adding = ref(false)
const newName = ref('')
const newError = ref('')
function createFolder() {
  const res = addFolder(newName.value)
  if (!res.ok) {
    newError.value = res.error
    return
  }
  newName.value = ''
  newError.value = ''
  adding.value = false
  filter.value = res.folder.id
}

// Ganti nama dan hapus folder (konfirmasi di halaman, bukan dialog bawaan browser)
const renaming = ref(false)
const renameValue = ref('')
const renameError = ref('')
const confirmDelete = ref(false)

function startRename() {
  renameValue.value = activeFolder.value.name
  renameError.value = ''
  renaming.value = true
  confirmDelete.value = false
}
function saveRename() {
  const res = renameFolder(activeFolder.value.id, renameValue.value)
  if (!res.ok) {
    renameError.value = res.error
    return
  }
  renaming.value = false
}
function doDelete() {
  deleteFolder(activeFolder.value.id)
  confirmDelete.value = false
  filter.value = 'none'
}
function pick(f) {
  filter.value = f
  renaming.value = false
  confirmDelete.value = false
}

const linkOf = (i) => (i.ayat != null ? `/surah/${i.surah}?ayah=${i.ayat}` : `/surah/${i.surah}`)
</script>

<template>
  <div class="bookmark-page">
    <h1>Bookmark</h1>
    <p class="muted intro">Simpan ayat atau seluruh surah, lalu kelompokkan ke folder. Tersimpan di perangkat ini.</p>

    <RouterLink
      v-if="last"
      class="card last"
      :to="last.nomorAyat ? `/surah/${last.surahNomor}?ayah=${last.nomorAyat}` : `/surah/${last.surahNomor}`"
    >
      <Icon name="bookmark" />
      <span>
        <small class="muted">Terakhir dibaca</small><br />
        <strong>{{ last.surahNama }}<template v-if="last.nomorAyat">, ayat {{ last.nomorAyat }}</template></strong>
      </span>
    </RouterLink>

    <div class="chips" role="group" aria-label="Folder bookmark">
      <button class="chip" :class="{ on: filter === 'all' }" :aria-pressed="filter === 'all'" @click="pick('all')">
        Semua ({{ count('all') }})
      </button>
      <button class="chip" :class="{ on: filter === 'none' }" :aria-pressed="filter === 'none'" @click="pick('none')">
        Tanpa folder ({{ count('none') }})
      </button>
      <button
        v-for="f in state.folders"
        :key="f.id"
        class="chip"
        :class="{ on: filter === f.id }"
        :aria-pressed="filter === f.id"
        @click="pick(f.id)"
      >
        {{ f.name }} ({{ count(f.id) }})
      </button>
      <button class="chip add" @click="adding = !adding">
        <Icon name="plus" /> Folder baru
      </button>
    </div>

    <form v-if="adding" class="card new-folder" @submit.prevent="createFolder">
      <label class="sr-only" for="nama-folder">Nama folder baru</label>
      <input id="nama-folder" v-model="newName" class="input" maxlength="40" placeholder="Nama folder, mis. Hafalan" autocomplete="off" data-autofocus />
      <button class="btn primary" type="submit">Simpan</button>
      <button class="btn" type="button" @click="adding = false; newError = ''">Batal</button>
      <p v-if="newError" class="error" role="alert">{{ newError }}</p>
    </form>

    <section v-if="activeFolder" class="card folder-head">
      <template v-if="renaming">
        <form class="rename" @submit.prevent="saveRename">
          <label class="sr-only" for="ganti-nama">Nama folder</label>
          <input id="ganti-nama" v-model="renameValue" class="input" maxlength="40" autocomplete="off" />
          <button class="btn primary" type="submit">Simpan</button>
          <button class="btn" type="button" @click="renaming = false">Batal</button>
        </form>
        <p v-if="renameError" class="error" role="alert">{{ renameError }}</p>
      </template>
      <template v-else-if="confirmDelete">
        <p class="warn">
          Hapus folder "{{ activeFolder.name }}"? Isinya tidak ikut terhapus; semuanya dipindah ke Tanpa folder.
        </p>
        <div class="row">
          <button class="btn danger" @click="doDelete">Ya, hapus folder</button>
          <button class="btn" @click="confirmDelete = false">Batal</button>
        </div>
      </template>
      <template v-else>
        <h2 class="card-title">{{ activeFolder.name }}</h2>
        <div class="row">
          <button class="btn" @click="startRename">Ganti nama</button>
          <button class="btn" @click="confirmDelete = true">Hapus folder</button>
        </div>
      </template>
    </section>

    <ul v-if="items.length" class="list">
      <li v-for="i in items" :key="i.id" class="card item">
        <RouterLink :to="linkOf(i)" class="item-link">
          <strong>{{ i.namaLatin || `Surah ${i.surah}` }}</strong>
          <span class="where">{{ i.ayat != null ? `Ayat ${i.ayat}` : 'Seluruh surah' }}</span>
          <span v-if="i.preview" class="muted preview">{{ i.preview }}</span>
        </RouterLink>
        <div class="item-actions">
          <label class="sr-only" :for="`move-${i.id}`">Pindahkan ke folder</label>
          <select :id="`move-${i.id}`" :value="i.folderId ?? ''" @change="moveItem(i.id, $event.target.value)">
            <option value="">Tanpa folder</option>
            <option v-for="f in state.folders" :key="f.id" :value="f.id">{{ f.name }}</option>
          </select>
          <button class="del" :aria-label="`Hapus bookmark ${i.namaLatin} ${i.ayat ?? ''}`" @click="removeItem(i.id)">
            <Icon name="x" />
          </button>
        </div>
      </li>
    </ul>

    <p v-else class="card empty muted">
      <template v-if="state.items.length">Folder ini masih kosong.</template>
      <template v-else>
        Belum ada bookmark. Buka sebuah surah, lalu ketuk ikon bookmark pada ayat, atau tombol "Simpan surah" di
        bagian atas surah.
      </template>
    </p>
  </div>
</template>

<style scoped>
.intro { margin: .2rem 0 1rem; }
.last { display: flex; align-items: center; gap: .9rem; color: inherit; }
.last .icon { width: 1.6rem; height: 1.6rem; color: var(--gold); }
.chips { flex-wrap: wrap; overflow: visible; padding: 0; margin: .6rem 0; }
.chip.add { border-style: dashed; }
.new-folder, .rename { display: flex; flex-wrap: wrap; gap: .6rem; align-items: center; }
.new-folder .input, .rename .input { flex: 1 1 200px; }
.folder-head { display: grid; gap: .7rem; }
.folder-head h2 { margin: 0; }
.row { display: flex; flex-wrap: wrap; gap: .6rem; }
.warn { margin: 0; }
.btn.danger { background: var(--error); color: #fff; border-color: var(--error); }
.list { list-style: none; margin: 0; padding: 0; display: grid; gap: .6rem; }
.item { display: grid; gap: .6rem; margin: 0; padding: .9rem 1rem; }
.item-link { display: grid; gap: .2rem; color: inherit; min-height: 44px; }
.where { color: var(--primary); font-size: .85rem; font-weight: 600; }
.preview { font-size: .88rem; line-height: 1.5; }
.item-actions { display: flex; gap: .6rem; align-items: center; justify-content: space-between; }
.item-actions select { flex: 1; max-width: 260px; }
.del { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--border); background: var(--bg); color: var(--muted); display: grid; place-items: center; cursor: pointer; }
.del:hover { color: var(--error); border-color: var(--error); }
.empty { text-align: center; padding: 1.5rem 1rem; line-height: 1.6; }
</style>
