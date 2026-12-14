<script setup>
defineProps({ to: { type: [String, Object], required: true } })
</script>

<template>
  <RouterLink :to="to" class="back-link">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
    <slot />
  </RouterLink>
</template>
