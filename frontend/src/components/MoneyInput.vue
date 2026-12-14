<script setup>
import { computed } from 'vue'

const props = defineProps({
  modelValue: { type: Number, default: 0 },
  placeholder: { type: String, default: '0' },
})
const emit = defineEmits(['update:modelValue'])

const text = computed(() => (props.modelValue ? props.modelValue.toLocaleString('id-ID') : ''))

function onInput(e) {
  const el = e.target
  // Hitung berapa digit berada di kiri kursor, lalu pulihkan posisi setelah diformat ulang
  const digitsBeforeCaret = el.value.slice(0, el.selectionStart ?? el.value.length).replace(/\D/g, '').length
  const digits = el.value.replace(/\D/g, '').slice(0, 15)
  const n = digits ? Number(digits) : 0
  emit('update:modelValue', n)
  const formatted = n ? n.toLocaleString('id-ID') : ''
  el.value = formatted
  let seen = 0
  let pos = formatted.length
  if (digitsBeforeCaret === 0) pos = 0
  else {
    for (let i = 0; i < formatted.length; i++) {
      if (/\d/.test(formatted[i]) && ++seen === digitsBeforeCaret) { pos = i + 1; break }
    }
  }
  el.setSelectionRange?.(pos, pos)
}
</script>

<template>
  <div class="money">
    <span class="rp">Rp</span>
    <input class="input" type="text" inputmode="numeric" autocomplete="off" :value="text" :placeholder="placeholder" @input="onInput" />
  </div>
</template>

<style scoped>.money { position: relative; }
.rp {
  position: absolute; left: 14px; top: 50%; transform: translateY(-50%);
  color: var(--muted); font-size: .9rem; pointer-events: none;
}
.money .input { padding-left: 2.6rem; }
</style>