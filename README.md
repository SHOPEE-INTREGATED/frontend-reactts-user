<div align="center">
  <br />
  <h1>📊 Gesi Fresh Shopee — Frontend Dashboard</h1>
  <p><strong>Single Page Application (SPA) Manajemen Toko Shopee, Kalkulator HPP Adaptif, Pesanan & Analitik Strategi</strong></p>
  <p><em>Dibangun dengan React 19, TypeScript, Vite 8, Tailwind CSS v4, TanStack Query, React Router, dan Apache ECharts.</em></p>

  <p>
    <a href="https://react.dev"><img src="https://img.shields.io/badge/Framework-React%2019-61DAFB?style=flat-square&logo=react" alt="React 19" /></a>
    <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/Language-TypeScript-3178C6?style=flat-square&logo=typescript" alt="TypeScript" /></a>
    <a href="https://vite.dev"><img src="https://img.shields.io/badge/Bundler-Vite%208-646CFF?style=flat-square&logo=vite" alt="Vite 8" /></a>
    <a href="https://tailwindcss.com"><img src="https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-38B2AC?style=flat-square&logo=tailwindcss" alt="Tailwind CSS v4" /></a>
    <a href="https://echarts.apache.org"><img src="https://img.shields.io/badge/Charts-Apache%20ECharts-AA344D?style=flat-square&logo=apacheecharts" alt="Apache ECharts" /></a>
    <a href="https://github.com/SHOPEE-INTREGATED/frontend-reactts-user/actions"><img src="https://img.shields.io/github/actions/workflow/status/SHOPEE-INTREGATED/frontend-reactts-user/ci.yml?branch=main&style=flat-square&logo=github-actions&label=CI" alt="CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square" alt="MIT License" /></a>
  </p>
  <br />
</div>

> Repositori Backend: [**`SHOPEE-INTREGATED/backend-laravel`**](https://github.com/SHOPEE-INTREGATED/backend-laravel) | Profil Organisasi: [**`SHOPEE-INTREGATED`**](https://github.com/SHOPEE-INTREGATED)

---

## ⚡ Fitur Utama

* 🔐 **Aktivasi Pemilik & Autentikasi Aman**: Halaman login dengan pratinjau brand toko terhubung, aktivasi pemilik toko satu kali pada instalasi lokal baru, pengukur kekuatan kata sandi, proteksi anti-autofill, serta alur lupa & reset kata sandi.
* 📈 **Dashboard Ringkasan Toko (`/`)**: Metrik KPI harian, mingguan, dan bulanan (penjualan kotor, escrow, profit bersih), grafik tren penjualan Apache ECharts, peringatan stok menipis, serta notifikasi *fee drift*.
* 📦 **Manajemen Pesanan & Resi (`/orders`)**: Pemantauan pesanan masuk, filter status, sinkronisasi manual dari Shopee, pembaruan status internal, pengajuan pengiriman (`ship`), serta cetak/unduh resi PDF secara langsung.
* 🏷️ **Produk, Varian & HPP (`/products`)**: Sinkronisasi produk Shopee (normal & unlisted), pembaruan stok dan harga dua arah ke Shopee, pengisian HPP per varian, serta filter stok rendah.
* 🧮 **Kalkulator Harga Jual Adaptif (`/pricing`)**: Simulasi harga jual terhadap komponen potongan Shopee (komisi, layanan, transaksi, ads buffer, biaya program, dan biaya tetap), nilai *Break-Even Price*, rekomendasi harga jual, serta penerapan harga + HPP langsung ke varian.
* 📊 **Analitik Strategi SKU (`/analytics`)**: Evaluasi profitabilitas per SKU, grafik perbandingan performa dengan Apache ECharts, paginasi tabel, dan filter periode tanggal fleksibel (`Asia/Jakarta`).
* 💸 **Biaya Operasional (`/expenses`)**: Pencatatan dan riwayat pengeluaran operasional toko untuk perhitungan laba bersih yang akurat.
* ⚙️ **Pengaturan & Integrasi Shopee (`/settings`)**: Otorisasi OAuth 2.0 Shopee Partner, status token & refresh token, riwayat sinkronisasi dan webhook, pengaturan skema biaya Shopee, unggah/reset logo toko, tema terang/gelap, serta pembaruan kredensial akun.

---

## 🏗️ Arsitektur Frontend

```mermaid
flowchart LR
    subgraph UI [Pages & Components]
        Pages[Dashboard • Orders • Products<br/>Pricing • Analytics • Expenses • Settings]
        Charts[Apache ECharts + TanStack Table]
    end

    subgraph State [State & Networking]
        Router[React Router v8<br/>ProtectedRoute]
        Query[TanStack Query v5<br/>Cache & Auto-Polling]
        Context[AuthContext & ThemeContext]
        Axios[Axios Client<br/>/api & /sanctum]
    end

    subgraph Backend [API Server]
        Laravel[backend-laravel<br/>http://127.0.0.1:8000]
    end

    Router --> Pages
    Pages --> Charts
    Pages --> Query
    Pages --> Context
    Query --> Axios
    Context --> Axios
    Axios -->|Vite Proxy / CORS| Laravel
```

---

## 🚀 Panduan Instalasi Lokal (Quick Start)

### 1. Kebutuhan Sistem
* **Node.js 22 / 24 LTS** dan **npm 10+**
* Backend **`backend-laravel`** berjalan di `http://localhost:8000`

### 2. Langkah Menjalankan
```powershell
# 1. Clone repositori & masuk ke direktori frontend
git clone https://github.com/SHOPEE-INTREGATED/frontend-reactts-user.git
cd frontend-reactts-user

# 2. Pasang dependensi
npm install

# 3. Salin konfigurasi environment
copy .env.example .env

# 4. Jalankan development server (Vite proxy meneruskan /api & /sanctum ke http://127.0.0.1:8000)
npm run dev
```

Buka `http://localhost:5173` di browser.

---

## 🛠️ Perintah Skrip Tersedia

| Script | Perintah | Fungsi |
| :--- | :--- | :--- |
| `dev` | `npm run dev` | Menjalankan Vite dev server pada port `5173` dengan HMR |
| `lint` | `npm run lint` | Menjalankan static analysis `oxlint` (React, TypeScript, Oxc) |
| `build` | `npm run build` | Melakukan typecheck (`tsc -b`) dan build produksi ke `dist/` |
| `preview` | `npm run preview` | Menjalankan preview lokal hasil build produksi |

---

## 📁 Struktur Direktori

```text
frontend-reactts-user/
├── .github/workflows/
│   └── ci.yml                 # GitHub Actions CI (oxlint, tsc -b, vite build)
├── public/                    # Aset statis publik
├── src/
│   ├── components/
│   │   ├── charts/            # Wrapper Apache ECharts (EChartBox)
│   │   ├── filters/           # Filter rentang periode tanggal
│   │   ├── layout/            # Shell tata letak aplikasi & kartu auth
│   │   ├── pricing/           # Tab data HPP & field skema biaya Shopee
│   │   ├── settings/          # Kartu keamanan kredensial akun
│   │   └── ui/                # Komponen UI reusable (Button, Card, Modal, BrandLogoSlot, dll.)
│   ├── context/               # AuthContext & ThemeContext
│   ├── lib/                   # Axios client, formatter, period helper, state view, validator
│   ├── pages/                 # Halaman Dashboard, Orders, Products, Pricing, Analytics, Expenses, Settings, Auth
│   ├── types/                 # Definisi tipe TypeScript API
│   ├── App.tsx                # Konfigurasi routing & QueryClientProvider
│   ├── index.css              # Tailwind CSS v4 & tema
│   └── main.tsx               # Entrypoint React 19
├── .env.example               # Template VITE_API_URL
├── .oxlintrc.json             # Aturan linter Oxlint
├── package.json
├── tsconfig.json
└── vite.config.ts             # Konfigurasi Vite 8, Tailwind plugin, & proxy backend
```

---

## 📄 Lisensi

Didistribusikan di bawah lisensi MIT. Lihat file [LICENSE](LICENSE) untuk informasi selengkapnya.
