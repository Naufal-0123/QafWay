import { readText, writeText } from "../utils/storage";
import { ref, watch } from "vue";

const KEY = "qafway:theme";
export const THEMES = [
  { value: "auto", label: "Otomatis" },
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "sepia", label: "Sepia" },
];

function read() {
  const v = readText(KEY);
  return THEMES.some((t) => t.value === v) ? v : "auto";
}

function apply(v) {
  const el = document.documentElement;
  if (v === "auto") el.removeAttribute("data-theme");
  else el.setAttribute("data-theme", v);
}

export const theme = ref(read());
apply(theme.value); // langsung diterapkan saat modul dimuat, sebelum tampilan dirender

watch(theme, (v) => {
  apply(v);
  writeText(KEY, v);
});
