import { get } from "./client";

// Dilewatkan lewat backend sendiri (di-cache, tanpa CORS, alamat pengguna tidak sampai ke pihak ketiga)
export const getArbain = () => get("/hadits/arbain");
export const getHaditsPopuler = (kitab, nomor) => get(`/hadits/populer/${kitab}/${nomor}`);
