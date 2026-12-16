<script setup>
import { ref, computed } from 'vue'
import Icon from './Icon.vue'
import { useDialog } from '../composables/useDialog'
import { useBookmarks } from '../composables/useBookmarks'
import { readLastRead, writeLastRead } from '../utils/storage'

// target: { surah, namaLatin, ayat (angka, atau null untuk seluruh surah), preview }
const props = defineProps({ target: { type: Object, required: true } })
const emit = defineEmits(['close', 'changed'])
useDialog(() => true, () => emit('close'))

const { state, addFolder, isInFolder, toggleSaved } = useBookmarks()
const newName = ref('')
const error = ref('')
const lastRead = ref(readLastRead())

const isAyat = computed(() => props.target.ayat != null)
const heading = computed(() =>
  isAyat.value ? `QS. ${props.target.namaLatin}: ${props.target.ayat}` : `Surah ${props.target.namaLatin}`,
)
const isLastRead = computed(
  () => lastRead.value?.surahNomor === props.target.surah && lastRead.value?.nomorAyat === props.target.ayat,
)

// Ketuk folder = simpan atau lepas dari folder itu (langsung tersimpan)
function toggle(folderId) {
  toggleSaved(props.target, folderId)
  emit('changed')
}

function createFolder() {
  const res = addFolder(newName.value)
  if (!res.ok) {
    error.value = res.error
    return
  }
  error.value = ''
  newName.value = ''
  toggle(res.folder.id) // folder baru langsung dipakai untuk item ini
}

function markLastRead() {
  const mark = { surahNomor: props.target.surah, surahNama: props.target.namaLatin, nomorAyat: props.target.ayat }
  lastRead.value = isLastRead.value ? null : mark
  writeLastRead(lastRead.value)
  emit('changed')
}
</script>

<template>
  <Teleport to="body">
    <div class="sheet-overlay" @click.self="emit('close')">
      <div class="sheet" role="dialog" aria-modal="true" :aria-label="`Simpan ${heading} ke bookmark`">
        <header class="sheet-head">
          <div>
            <h2>{{ isAyat ? 'Simpan ayat' : 'Simpan surah' }}</h2>
            <p class="muted">{{ heading }}</p>
          </div>
          <button class="x" aria-label="Tutup" @click="emit('close')"><Icon name="x" /></button>
        </header>

        <p v-if="target.preview" class="preview">{{ target.preview }}</p>

        <fieldset class="folders">
          <legend>Pilih folder</legend>
          <label class="row">
            <input type="checkbox" :checked="isInFolder(target.surah, target.ayat, null)" @change="toggle(null)" />
            <span>Tanpa folder</span>
          </label>
          <label v-for="f in state.folders" :key="f.id" class="row">
            <input type="checkbox" :checked="isInFolder(target.surah, target.ayat, f.id)" @change="toggle(f.id)" />
            <span>{{ f.name }}</span>
          </label>
        </fieldset>

        <form class="new" @submit.prevent="createFolder">
          <label class="sr-only" for="folder-baru">Nama folder baru</label>
          <input id="folder-baru" v-model="newName" class="input" maxlength="40" placeholder="Folder baru (mis. Hafalan)" autocomplete="off" />
          <button class="btn" type="submit">Buat</button>
        </form>
        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <button v-if="isAyat" class="btn last" :aria-pressed="isLastRead" @click="markLastRead">
          <Icon v-if="isLastRead" name="check" />
          {{ isLastRead ? 'Ditandai terakhir dibaca' : 'Jadikan terakhir dibaca' }}
        </button>

        <button class="btn primary done" @click="emit('close')">Selesai</button>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.sheet-overlay { position: fixed; inset: 0; z-index: 60; background: rgba(0, 0, 0, .5); backdrop-filter: blur(3px); display: grid; align-items: end; justify-items: center; }
.sheet { width: min(520px, 100%); max-height: 88vh; overflow-y: auto; background: var(--surface); color: var(--text); border-radius: var(--r-lg) var(--r-lg) 0 0; padding: 1.2rem 1.2rem calc(1.2rem + env(safe-area-inset-bottom, 0px)); display: grid; gap: .9rem; box-shadow: var(--shadow-lg); }
@media (min-width: 640px) { .sheet-overlay { align-items: center; } .sheet { border-radius: var(--r-lg); } }
.sheet-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; }
.sheet-head h2 { margin: 0; font-size: 1.15rem; }
.sheet-head p { margin: .2rem 0 0; }
.x { width: 44px; height: 44px; border-radius: 50%; border: 1px solid var(--border); background: var(--bg); color: var(--text); display: grid; place-items: center; cursor: pointer; }
.preview { margin: 0; padding: .7rem .9rem; border-radius: var(--r-sm); background: var(--bg); font-size: .9rem; line-height: 1.55; }
.folders { border: 0; margin: 0; padding: 0; display: grid; gap: .3rem; }
.folders legend { font-weight: 600; margin-bottom: .3rem; padding: 0; }
.row { display: flex; align-items: center; gap: .7rem; min-height: 44px; padding: 0 .6rem; border-radius: var(--r-sm); cursor: pointer; }
.row:hover { background: var(--primary-soft); }
.row input { width: 20px; height: 20px; accent-color: var(--primary); }
.new { display: grid; grid-template-columns: 1fr auto; gap: .6rem; }
.last { justify-content: center; }
.done { width: 100%; justify-content: center; }
</style>
