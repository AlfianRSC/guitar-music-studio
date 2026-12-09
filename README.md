# Guitar Music Studio — Tahap 1

Kerangka awal aplikasi web Guitar Music Studio menggunakan React, Vite, JavaScript, dan CSS biasa.

## Persyaratan
- Node.js versi LTS
- Browser modern

## Menjalankan aplikasi
Buka terminal di folder project, lalu jalankan:

```bash
npm install
npm run dev
```

Buka alamat lokal yang ditampilkan Vite, biasanya `http://localhost:5173`.

## Memeriksa build produksi

```bash
npm run build
```

## Isi tahap pertama
- Kerangka halaman utama
- Navigasi dasar yang dapat dipilih
- CSS global dan responsive layout
- Belum ada fitur gitar, audio, database, login, atau PWA

## Struktur

```text
guitar-music-studio/
├── index.html
├── package.json
├── vite.config.js
├── README.md
└── src/
    ├── main.jsx
    ├── App.jsx
    └── styles/
        ├── global.css
        └── App.css
```