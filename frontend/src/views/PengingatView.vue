<script setup>
import { computed, ref } from 'vue'
import Icon from '../components/Icon.vue'
import PrayerReminderToggle from '../components/PrayerReminderToggle.vue'
import ReminderToggle from '../components/ReminderToggle.vue'
import { permission, ensurePermission, testNotification } from '../composables/usePrayerReminder'
import { detectNotifyEnv, explainNotify } from '../utils/notifyEnv'
import { readJSON } from '../utils/storage'

const env = detectNotifyEnv()
const info = computed(() => explainNotify(env, permission.value))
const location = readJSON('qafway:prayer-location')
const testMsg = ref('')
const testing = ref(false)

const permissionLabel = computed(
  () =>
    ({ granted: 'Diizinkan', denied: 'Diblokir', default: 'Belum diminta', unsupported: 'Tidak tersedia' })[
      permission.value
    ] ?? permission.value,
)

async function runTest() {
  testMsg.value = ''
  testing.value = true
  try {
    if (!env.supported) {
      testMsg.value = 'Notifikasi tidak tersedia di perangkat ini. Lihat penjelasan di atas.'
      return
    }
    if (!(await ensurePermission())) {
      testMsg.value = 'Izin notifikasi belum diberikan, jadi tes tidak bisa dikirim.'
      return
    }
    const ok = await testNotification()
    testMsg.value = ok
      ? 'Notifikasi tes sudah dikirim. Jika tidak muncul, periksa mode Jangan Ganggu atau pengaturan notifikasi perangkat.'
      : 'Notifikasi tes gagal dikirim oleh perangkat ini.'
  } finally {
    testing.value = false
  }
}
</script>

<template>
  <div class="pengingat">
    <h1>Pengingat</h1>
    <p class="muted intro">Atur notifikasi sholat, puasa sunnah, dan tilawah dari satu tempat.</p>

    <section class="card status" :class="`is-${info.level}`" aria-live="polite">
      <div class="status-head">
        <Icon :name="info.level === 'ok' ? 'check' : 'bell'" />
        <strong>{{ info.title }}</strong>
      </div>
      <ol v-if="info.steps.length" class="steps">
        <li v-for="step in info.steps" :key="step">{{ step }}</li>
      </ol>

      <dl class="facts">
        <div><dt>Dukungan notifikasi</dt><dd>{{ env.supported ? 'Ada' : 'Tidak ada' }}</dd></div>
        <div><dt>Izin</dt><dd>{{ permissionLabel }}</dd></div>
        <div><dt>Mode</dt><dd>{{ env.standalone ? 'Aplikasi terpasang' : 'Tab browser' }}</dd></div>
      </dl>

      <button class="btn" :disabled="testing" @click="runTest">
        {{ testing ? 'Mengirim…' : 'Kirim notifikasi tes' }}
      </button>
      <p v-if="testMsg" class="muted test-msg" role="status">{{ testMsg }}</p>
    </section>

    <PrayerReminderToggle />
    <p v-if="location" class="muted where">
      Jadwal sholat untuk {{ location.kabkota }}.
      <RouterLink to="/jadwal-sholat">Ubah wilayah</RouterLink>
    </p>
    <p v-else class="muted where">
      Pengingat sholat memerlukan wilayah.
      <RouterLink to="/jadwal-sholat">Pilih wilayah di Jadwal Sholat</RouterLink>
    </p>

    <ReminderToggle kind="fasting" title="Pengingat puasa sunnah" description="Diingatkan malam sebelum puasa sunnah (Senin, Kamis, Ayyamul Bidh, dan lainnya)." />
    <ReminderToggle kind="tilawah" title="Pengingat tilawah" description="Pengingat harian untuk membaca Al-Qur'an." />

    <section class="card how">
      <h2 class="card-title">Cara kerja dan batasannya</h2>
      <p>
        Pengingat dijalankan oleh QafWay sendiri di perangkat Anda, tanpa server. Karena itu notifikasi hanya muncul
        selama QafWay masih terbuka atau berjalan di latar belakang. Jika perangkat menutup aplikasi sepenuhnya
        (misalnya untuk menghemat baterai), notifikasi bisa tertunda atau tidak muncul.
      </p>
      <p>
        Notifikasi yang andal saat aplikasi benar-benar tertutup membutuhkan push dari server atau aplikasi native
        yang memakai alarm bawaan perangkat.
      </p>
    </section>
  </div>
</template>

<style scoped>
.intro { margin: .2rem 0 1rem; }
.status { display: grid; gap: .8rem; }
.status-head { display: flex; align-items: center; gap: .6rem; }
.status-head .icon { width: 1.4rem; height: 1.4rem; flex: none; }
.is-ok .status-head .icon { color: var(--primary); }
.is-warn .status-head .icon { color: var(--gold); }
.is-error .status-head .icon { color: var(--error); }
.steps { margin: 0; padding-left: 1.3rem; display: grid; gap: .3rem; font-size: .92rem; }
.facts { display: grid; gap: .4rem; margin: 0; font-size: .9rem; }
.facts div { display: flex; justify-content: space-between; gap: 1rem; border-top: 1px solid var(--border); padding-top: .4rem; }
.facts dt { color: var(--muted); }
.facts dd { margin: 0; font-weight: 600; }
.test-msg { margin: 0; font-size: .85rem; }
.where { font-size: .85rem; margin: -.4rem 0 .8rem; }
.how p { margin: .4rem 0; font-size: .9rem; line-height: 1.6; }
</style>
