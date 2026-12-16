import { reactive, watch } from "vue";
import { readJSON, writeJSON } from "../utils/storage";

// Bookmark lokal: banyak item (ayat atau seluruh surah), dikelompokkan ke folder bernama.
// Item tanpa folder (folderId null) tampil di "Tanpa folder". Satu ayat boleh ada di beberapa
// folder, tetapi hanya sekali per folder.
export const BOOKMARKS_KEY = "qafway:bookmarks";
export const MAX_FOLDER_NAME = 40;

const isObj = (v) => v && typeof v === "object";

function load() {
  const v = readJSON(BOOKMARKS_KEY);
  if (!isObj(v) || !Array.isArray(v.folders) || !Array.isArray(v.items)) return { folders: [], items: [] };
  return {
    folders: v.folders.filter((f) => isObj(f) && f.id && typeof f.name === "string"),
    items: v.items.filter((i) => isObj(i) && i.id && Number.isInteger(i.surah)),
  };
}

const state = reactive(load());
let applyingExternal = false;

watch(
  state,
  () => {
    if (applyingExternal) {
      applyingExternal = false;
      return;
    }
    writeJSON(BOOKMARKS_KEY, { version: 1, folders: state.folders, items: state.items });
  },
  { deep: true },
);

// Sinkron antar tab/jendela
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== BOOKMARKS_KEY) return;
    const next = load();
    applyingExternal = true;
    state.folders = next.folders;
    state.items = next.items;
  });
}

const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
const cleanName = (name) => String(name ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_FOLDER_NAME);
const sameTarget = (i, surah, ayat) => i.surah === Number(surah) && (i.ayat ?? null) === (ayat ?? null);
const nameTaken = (name, exceptId) =>
  state.folders.some((f) => f.id !== exceptId && f.name.toLowerCase() === name.toLowerCase());

export function useBookmarks() {
  function addFolder(name) {
    const n = cleanName(name);
    if (!n) return { ok: false, error: "Nama folder tidak boleh kosong." };
    if (nameTaken(n)) return { ok: false, error: "Nama folder itu sudah dipakai." };
    const folder = { id: uid(), name: n, createdAt: Date.now() };
    state.folders.push(folder);
    return { ok: true, folder };
  }

  function renameFolder(id, name) {
    const f = state.folders.find((x) => x.id === id);
    if (!f) return { ok: false, error: "Folder tidak ditemukan." };
    const n = cleanName(name);
    if (!n) return { ok: false, error: "Nama folder tidak boleh kosong." };
    if (nameTaken(n, id)) return { ok: false, error: "Nama folder itu sudah dipakai." };
    f.name = n;
    return { ok: true };
  }

  // Isi folder dipindah ke "Tanpa folder" (tidak ikut terhapus)
  function deleteFolder(id) {
    for (const item of [...state.items]) {
      if (item.folderId !== id) continue;
      const dup = state.items.some((o) => o !== item && o.folderId == null && sameTarget(o, item.surah, item.ayat));
      if (dup) state.items.splice(state.items.indexOf(item), 1);
      else item.folderId = null;
    }
    state.folders = state.folders.filter((f) => f.id !== id);
  }

  const isInFolder = (surah, ayat, folderId) =>
    state.items.some((i) => sameTarget(i, surah, ayat) && (i.folderId ?? null) === (folderId ?? null));

  const isSaved = (surah, ayat) => state.items.some((i) => sameTarget(i, surah, ayat));

  // Menyimpan bila belum ada di folder itu, menghapus bila sudah. Mengembalikan status terbaru.
  function toggleSaved(target, folderId = null) {
    const idx = state.items.findIndex(
      (i) => sameTarget(i, target.surah, target.ayat) && (i.folderId ?? null) === (folderId ?? null),
    );
    if (idx >= 0) {
      state.items.splice(idx, 1);
      return false;
    }
    state.items.push({
      id: uid(),
      surah: Number(target.surah),
      ayat: target.ayat ?? null,
      namaLatin: target.namaLatin ?? "",
      preview: (target.preview ?? "").slice(0, 120),
      folderId: folderId ?? null,
      createdAt: Date.now(),
    });
    return true;
  }

  const removeItem = (id) => {
    state.items = state.items.filter((i) => i.id !== id);
  };

  function moveItem(id, folderId) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    const dest = folderId || null;
    if ((item.folderId ?? null) === dest) return;
    const dup = state.items.some((o) => o !== item && (o.folderId ?? null) === dest && sameTarget(o, item.surah, item.ayat));
    if (dup) removeItem(id);
    else item.folderId = dest;
  }

  // filter: "all" | "none" | id folder. Terbaru di atas.
  function itemsIn(filter = "all") {
    const list =
      filter === "all"
        ? state.items
        : state.items.filter((i) => (filter === "none" ? i.folderId == null : i.folderId === filter));
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }
  const count = (filter) => itemsIn(filter).length;

  return { state, addFolder, renameFolder, deleteFolder, isInFolder, isSaved, toggleSaved, removeItem, moveItem, itemsIn, count };
}
