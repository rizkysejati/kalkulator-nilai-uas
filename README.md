# Kalkulator Nilai UAS

Web statis (HTML, CSS, JavaScript murni) untuk menghitung nilai UAS minimal yang dibutuhkan agar mencapai target nilai akhir.

## Struktur

```
index.html   # kerangka halaman
style.css    # tampilan (tema terang/gelap otomatis mengikuti sistem)
script.js    # logika perhitungan dan interaksi
```

## Jalankan lokal

Buka `index.html` di browser, atau pakai ekstensi Live Server di VS Code.

## Deploy ke Vercel

1. Push folder ini ke GitHub.
2. Di Vercel: Add New Project, pilih repo ini.
3. Framework Preset: **Other**. Build Command dan Output Directory dibiarkan kosong.
4. Deploy.

## Rencana versi

- **1.0** (selesai) Hitung UAS minimal untuk target A sampai D, skala nilai bisa diatur.
- **1.1** (sekarang) Tabel skenario, slider simulasi, template bobot, simpan otomatis (localStorage), tombol mode gelap.
- **2.0** Banyak mata kuliah, prediksi IPS dari SKS, syarat minimal, mode kehadiran.
