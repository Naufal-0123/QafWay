import { ref, onBeforeUnmount } from "vue";

// Salin teks; memakai Clipboard API dan cadangan execCommand untuk browser/konteks lama.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;opacity:0;pointer-events:none";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

// Satu perilaku "Salin" untuk semua halaman: copiedId terisi sebentar setelah berhasil.
export function useCopy(resetMs = 1800) {
  const copiedId = ref(null);
  let timer = 0;
  async function copy(id, text) {
    if (!(await copyText(text))) return false;
    copiedId.value = id;
    clearTimeout(timer);
    timer = setTimeout(() => (copiedId.value = null), resetMs);
    return true;
  }
  const reset = () => {
    clearTimeout(timer);
    copiedId.value = null;
  };
  onBeforeUnmount(() => clearTimeout(timer));
  return { copiedId, copy, reset };
}
