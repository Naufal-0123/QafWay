<script setup>
import { ref, reactive, computed, watch } from 'vue'
import MoneyInput from '../components/MoneyInput.vue'
import { readJSON, writeJSON } from '../utils/storage'

/* ---------- Konstanta (ketentuan syariat; periksa angka resmi terbaru sebelum dipakai) ---------- */
const RATE = 0.025 // 2,5%
const NISAB_EMAS_GRAM = 85 // nisab emas
const NISAB_BERAS_KG = 524 // 653 kg gabah ≈ 524 kg beras (PMA No. 52 Tahun 2014)
const FITRAH_KG = 2.5 // per jiwa (≈ 3,5 liter)

const rupiah = (n) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(
    Math.round(n || 0),
  )
const num = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : 0)

/* ---------- Harga acuan (disimpan lokal, diisi pengguna) ---------- */
const STORE_KEY = 'qafway:zakat-prices'
const prices = reactive({ emas: 0, beras: 0 })
const savedPrices = readJSON(STORE_KEY, {})
prices.emas = num(savedPrices.emas)
prices.beras = num(savedPrices.beras)
watch(
  prices,
  () => writeJSON(STORE_KEY, { emas: prices.emas, beras: prices.beras }),
  { deep: true },
)

const tab = ref('maal')
const tabs = [
  { id: 'maal', label: 'Zakat Maal' },
  { id: 'penghasilan', label: 'Penghasilan' },
  { id: 'fitrah', label: 'Fitrah' },
]

/* ---------- Zakat Fitrah ---------- */
const fitrah = reactive({ jiwa: 1 })
const fitrahResult = computed(() => {
  const jiwa = Math.max(0, Math.floor(num(fitrah.jiwa)))
  const kg = jiwa * FITRAH_KG
  return { jiwa, kg, uang: kg * prices.beras, ready: prices.beras > 0 && jiwa > 0 }
})

/* ---------- Zakat Maal ---------- */
const maal = reactive({
  tunai: 0,
  emasGram: 0,
  investasi: 0,
  piutang: 0,
  usaha: 0,
  hutang: 0,
  haul: true,
})
const maalResult = computed(() => {
  const emasNilai = num(maal.emasGram) * prices.emas
  const bruto = maal.tunai + emasNilai + maal.investasi + maal.piutang + maal.usaha
  const neto = Math.max(0, bruto - maal.hutang)
  const nisab = NISAB_EMAS_GRAM * prices.emas
  const ready = prices.emas > 0
  const wajib = ready && maal.haul && neto >= nisab
  return { bruto, neto, nisab, ready, wajib, zakat: wajib ? neto * RATE : 0 }
})

/* ---------- Zakat Penghasilan ---------- */
const income = reactive({ gaji: 0, lain: 0, cicilan: 0, basis: 'emas' })
const incomeResult = computed(() => {
  const neto = Math.max(0, income.gaji + income.lain - income.cicilan)
  const nisabTahun = income.basis === 'emas' ? NISAB_EMAS_GRAM * prices.emas : NISAB_BERAS_KG * prices.beras
  const nisabBulan = nisabTahun / 12
  const ready = nisabTahun > 0
  const wajib = ready && neto >= nisabBulan
  return { neto, nisabTahun, nisabBulan, ready, wajib, zakat: wajib ? neto * RATE : 0 }
})
</script>

<template>
  <div class="zakat">
    <h1>Kalkulator Zakat</h1>

    <section class="card stack">
      <h2>Harga acuan</h2>
      <p class="muted small">Isi sesuai harga terbaru di daerah Anda. Tersimpan di perangkat ini.</p>
      <label class="field">
        Harga emas per gram
        <MoneyInput v-model="prices.emas" placeholder="contoh: harga emas hari ini" />
      </label>
      <label class="field">
        Harga beras per kg
        <MoneyInput v-model="prices.beras" placeholder="contoh: harga beras yang Anda konsumsi" />
      </label>
    </section>

    <div class="chips tabs" role="group" aria-label="Jenis zakat">
      <button
        v-for="t in tabs"
        :key="t.id"
        class="chip"
        :class="{ on: tab === t.id }"
        :aria-pressed="tab === t.id"
        @click="tab = t.id"
      >
        {{ t.label }}
      </button>
    </div>

    <!-- ===== MAAL ===== -->
    <section v-if="tab === 'maal'" class="card stack">
      <p class="muted small">
        Wajib jika total harta bersih mencapai nisab ({{ NISAB_EMAS_GRAM }} gram emas) dan sudah dimiliki
        selama satu tahun (haul). Kadar 2,5%.
      </p>
      <label class="field">Uang tunai, tabungan, deposito<MoneyInput v-model="maal.tunai" /></label>
      <label class="field">
        Emas yang disimpan (gram)
        <input v-model.number="maal.emasGram" class="input" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" />
      </label>
      <label class="field">Saham, reksa dana, investasi lain<MoneyInput v-model="maal.investasi" /></label>
      <label class="field">Piutang yang pasti kembali<MoneyInput v-model="maal.piutang" /></label>
      <label class="field">Aset usaha / barang dagangan<MoneyInput v-model="maal.usaha" /></label>
      <label class="field">Hutang jatuh tempo (pengurang)<MoneyInput v-model="maal.hutang" /></label>
      <label class="check"><input v-model="maal.haul" type="checkbox" /> Harta sudah dimiliki 1 tahun (haul)</label>

      <div class="result" :class="{ ok: maalResult.wajib }">
        <div class="row"><span>Harta bersih</span><strong>{{ rupiah(maalResult.neto) }}</strong></div>
        <div class="row">
          <span>Nisab</span><strong>{{ maalResult.ready ? rupiah(maalResult.nisab) : '-' }}</strong>
        </div>
        <p v-if="!maalResult.ready" class="hint">Isi harga emas di atas untuk menghitung nisab.</p>
        <p v-else-if="!maal.haul" class="hint">Belum wajib: harta belum mencapai satu tahun.</p>
        <p v-else-if="!maalResult.wajib" class="hint">Belum wajib: harta belum mencapai nisab.</p>
        <template v-else>
          <p class="hint">Sudah wajib zakat. Zakat yang dikeluarkan:</p>
          <p class="big">{{ rupiah(maalResult.zakat) }}</p>
        </template>
      </div>
    </section>

    <!-- ===== PENGHASILAN ===== -->
    <section v-else-if="tab === 'penghasilan'" class="card stack">
      <p class="muted small">
        Dihitung dari penghasilan bulanan. Wajib jika penghasilan bersih sebulan mencapai nisab tahunan dibagi 12.
        Kadar 2,5%. Sebagai pembanding, BAZNAS menetapkan nisab penghasilan 2026 senilai 85 gram emas
        (Rp7.640.144 per bulan, Keputusan Ketua BAZNAS No. 15 Tahun 2026); BAZNAS memakai harga emas 14 karat,
        jadi isi harga emas yang sesuai.
      </p>
      <label class="field">Gaji / penghasilan per bulan<MoneyInput v-model="income.gaji" /></label>
      <label class="field">Penghasilan lain per bulan (bonus, usaha sampingan)<MoneyInput v-model="income.lain" /></label>
      <label class="field">Cicilan hutang pokok per bulan (opsional)<MoneyInput v-model="income.cicilan" /></label>
      <label class="field">
        Dasar nisab
        <select v-model="income.basis">
          <option value="emas">Emas ({{ NISAB_EMAS_GRAM }} gram)</option>
          <option value="beras">Beras ({{ NISAB_BERAS_KG }} kg, PMA 52/2014)</option>
        </select>
      </label>

      <div class="result" :class="{ ok: incomeResult.wajib }">
        <div class="row"><span>Penghasilan bersih / bulan</span><strong>{{ rupiah(incomeResult.neto) }}</strong></div>
        <div class="row">
          <span>Nisab / bulan</span
          ><strong>{{ incomeResult.ready ? rupiah(incomeResult.nisabBulan) : '-' }}</strong>
        </div>
        <p v-if="!incomeResult.ready" class="hint">
          Isi harga {{ income.basis === 'emas' ? 'emas' : 'beras' }} di atas untuk menghitung nisab.
        </p>
        <p v-else-if="!incomeResult.wajib" class="hint">Belum wajib: penghasilan belum mencapai nisab bulanan.</p>
        <template v-else>
          <p class="hint">Sudah wajib zakat. Zakat per bulan:</p>
          <p class="big">{{ rupiah(incomeResult.zakat) }}</p>
        </template>
      </div>
    </section>

    <!-- ===== FITRAH ===== -->
    <section v-else class="card stack">
      <p class="muted small">
        Zakat fitrah wajib bagi setiap jiwa: {{ FITRAH_KG }} kg beras (± 3,5 liter), ditunaikan sebelum sholat Idulfitri.
      </p>
      <label class="field">
        Jumlah jiwa
        <input v-model.number="fitrah.jiwa" class="input" type="number" min="1" step="1" inputmode="numeric" />
      </label>

      <div class="result" :class="{ ok: fitrahResult.ready }">
        <div class="row"><span>Dalam bentuk beras</span><strong>{{ fitrahResult.kg.toLocaleString('id-ID') }} kg</strong></div>
        <p v-if="!fitrahResult.ready" class="hint">Isi harga beras di atas untuk melihat nilai uangnya.</p>
        <template v-else>
          <p class="hint">Jika dibayar dengan uang:</p>
          <p class="big">{{ rupiah(fitrahResult.uang) }}</p>
        </template>
      </div>
    </section>

    <p class="muted note">
      Hasil ini perkiraan untuk membantu Anda. Nisab dan harga acuan dapat berubah tiap tahun, jadi cocokkan
      dengan pengumuman resmi BAZNAS atau Kemenag, dan tanyakan ke amil zakat terpercaya bila ragu.
    </p>
  </div>
</template>

<style scoped>
.zakat { max-width: 900px; margin: 0 auto; }

h2 { font-size: 1.05rem; margin: 0 0 4px; }

.small { font-size: .85rem; margin: 0; }
.stack { display: grid; gap: 12px; padding: 14px; }
.tabs { margin: 14px 0; flex-wrap: wrap; }
.note { font-size: .8rem; margin-top: 18px; }


.field { display: grid; gap: 4px; font-size: .85rem; color: var(--muted); min-width: 0; }


.field select { width: 100%; margin: 0; }
.check { display: flex; align-items: center; gap: 8px; font-size: .9rem; }





.result { padding: 14px; border-radius: var(--r-sm); background: var(--bg); border: 1px solid var(--border); }
.result.ok { background: var(--primary-soft); border-color: var(--primary); }
.row { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 4px 0; font-size: .92rem; }
.hint { margin: 8px 0 0; font-size: .88rem; color: var(--muted); }
.big { margin: 2px 0 0; font-size: 1.7rem; font-weight: 700; color: var(--primary); }
</style>