<script setup>
import { computed } from 'vue'
import {
  reminder,
  permission,
  supported as notifSupported,
  setEnabled,
} from '../composables/usePrayerReminder'

const hint = computed(() => {
  if (!notifSupported) return 'Perangkat ini belum mendukung notifikasi web.'
  if (permission.value === 'denied') return 'Notifikasi diblokir. Izinkan lewat pengaturan situs atau aplikasi.'
  if (reminder.enabled) return 'Aktif untuk Subuh, Dzuhur, Ashar, Maghrib, dan Isya.'
  return 'Dapatkan notifikasi saat waktu sholat tiba.'
})
</script>

<template>
  <section class="card reminder">
    <div class="reminder-row">
      <div>
        <strong>Pengingat sholat</strong>
        <br />
        <small class="muted">{{ hint }}</small>
      </div>
      <button
        class="switch"
        role="switch"
        :aria-checked="reminder.enabled"
        aria-label="Pengingat sholat"
        :disabled="!notifSupported || permission === 'denied'"
        @click="setEnabled(!reminder.enabled)"
      >
        <span></span>
      </button>
    </div>

    <div v-if="reminder.enabled" class="reminder-opts">
      <label>
        Ingatkan
        <select v-model.number="reminder.lead">
          <option :value="0">Tepat waktu</option>
          <option :value="5">5 menit sebelum</option>
          <option :value="10">10 menit sebelum</option>
          <option :value="15">15 menit sebelum</option>
        </select>
      </label>
    </div>

    <p v-if="reminder.enabled" class="muted reminder-note">
      Pengingat berjalan selama QafWay terbuka atau masih aktif di latar belakang. Jika aplikasi ditutup
      sepenuhnya oleh perangkat, notifikasi bisa tidak muncul.
    </p>
  </section>
</template>

<style scoped>
.reminder { margin: 1rem 0; }
.reminder-row { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.reminder-opts { display: flex; flex-wrap: wrap; align-items: center; gap: .6rem; margin-top: .8rem; }
.reminder-opts label { display: flex; align-items: center; gap: .5rem; font-size: .9rem; color: var(--muted); }
.reminder-note { font-size: .8rem; margin: .8rem 0 0; }
</style>
