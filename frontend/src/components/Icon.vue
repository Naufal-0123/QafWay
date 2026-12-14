<script setup>
// Satu keluarga ikon garis untuk seluruh aplikasi (menggantikan emoji dan glyph teks yang tampil beda di tiap perangkat)
const PATHS = {
  x: ["M18 6 6 18", "M6 6l12 12"],
  "chevron-left": ["m15 18-6-6 6-6"],
  "chevron-right": ["m9 18 6-6-6-6"],
  "chevron-down": ["m6 9 6 6 6-6"],
  "arrow-right": ["M5 12h14", "m12 5 7 7-7 7"],
  locate: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z", "M12 2v3", "M12 19v3", "M2 12h3", "M19 12h3"],
  minus: ["M5 12h14"],
  undo: ["M3 7v6h6", "M3.5 13a9 9 0 1 0 2.6-6.4L3 10"],
};
defineProps({ name: { type: String, required: true } });
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path v-for="d in PATHS[name]" :key="d" :d="d" />
  </svg>
</template>
