import { watch, nextTick, onBeforeUnmount } from 'vue'

// Perilaku dialog yang sama untuk semua modal: Escape menutup, Tab terkurung di dalam dialog,
// scroll latar terkunci (aman untuk dialog bertumpuk) dan fokus kembali ke pemicu saat ditutup.
let locks = 0
let previousOverflow = ''
const lock = () => {
  if (locks++ === 0) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
}
const unlock = () => {
  if (--locks <= 0) {
    locks = 0
    document.body.style.overflow = previousOverflow
  }
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
const topDialog = () => {
  const all = document.querySelectorAll('[role="dialog"][aria-modal="true"]')
  return all[all.length - 1] ?? null
}

export function useDialog(isOpen, close) {
  let opener = null
  let active = false

  function onKey(e) {
    if (e.key === 'Escape') {
      e.stopPropagation()
      close()
      return
    }
    if (e.key !== 'Tab') return
    const dialog = topDialog()
    if (!dialog) return
    const items = [...dialog.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null)
    if (!items.length) {
      e.preventDefault()
      dialog.focus()
      return
    }
    const first = items[0]
    const last = items[items.length - 1]
    if (e.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }

  function open() {
    if (active) return
    active = true
    opener = document.activeElement
    lock()
    document.addEventListener('keydown', onKey, true)
    nextTick(() => {
      const dialog = topDialog()
      if (!dialog) return
      if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1')
      const target = dialog.querySelector('[data-autofocus]') ?? dialog.querySelector(FOCUSABLE) ?? dialog
      target.focus({ preventScroll: true })
    })
  }

  function shut() {
    if (!active) return
    active = false
    document.removeEventListener('keydown', onKey, true)
    unlock()
    if (opener && typeof opener.focus === 'function' && document.contains(opener)) {
      opener.focus({ preventScroll: true })
    }
    opener = null
  }

  watch(isOpen, (v) => (v ? open() : shut()), { immediate: true, flush: 'post' })
  onBeforeUnmount(shut)
}
