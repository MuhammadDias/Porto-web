# Design System Specification: Tactile Studio & Portfolio OS

Dokumen ini merupakan panduan spesifikasi desain resmi (*Design System Guideline*) untuk **Portfolio Studio OS** — sistem website portofolio interaktif dan panel kendali admin dengan pendekatan estetika **Modern Skeuomorphism & Neumorphic Tactile UI**.

---

## 1. Filosofi Desain & Karakter Visual

### "Tactile Engineering & Physical Weight"
Sistem antarmuka ini menggabungkan presisi rekayasa komputasi modern dengan bobot fisik nyata (*tangible tactile feel*). Setiap elemen antarmuka diperlakukan layaknya panel instrumen perangkat keras laboratorium atau stasiun kerja audio profesional:

* **Taktil & Responsif:** Komponen interaktif memiliki kedalaman dimensi (timbul/menonjol keluar dengan *raised bevel*, atau cekung ke dalam dengan *recessed/debossed wells*).
* **Analog Meets Digital:** Perpaduan kontrol mekanis (saklar geser 45°, tombol timbul berbobot pegas, fader analog, indikator LED menyala) dengan tipografi modern yang bersih dan performa web ultra-ringan.
* **Tone & Mood:** Asik, santai, namun sangat profesional, presisi, dan kokoh (*Playful yet Engineered*).

---

## 2. Palet Warna Resmi (Color Palette Tokens)

Sistem menggunakan warna dasar bernuansa substrat studio dingin (*chassis slate & cool white*) dengan aksen primer instrumen *Teal / Seafoam* dan dioda LED status.

### A. Substrat & Latar (Light Mode Baseline)
| Token / Peran | HEX | Penggunaan & Karakter |
| :--- | :--- | :--- |
| `surface` / Chassis Base | `#F6F9FF` | Latar belakang kanvas utama (*cool aluminum/chassis tone*) |
| `surface-container-lowest` | `#FFFFFF` | Puncak permukaan tombol timbul, kartu sorotan, modal |
| `surface-container-low` | `#EEF4FC` | Permukaan kartu datar dan panel sekunder |
| `surface-container` | `#E3EAF3` | Palung cekung (*wells*), alur slider, area input debossed |
| `surface-container-high` | `#D6E0EC` | Garis tepi (*bezel*), pembatas fisik, bayangan dalam |
| `surface-dim` | `#D4DBE2` | Bayangan tertekan (*pressed state*), border bayangan gelap |

### B. Aksen & Warna Fungsional (Instrument & Diode Accents)
| Token / Peran | HEX | Penggunaan & Karakter |
| :--- | :--- | :--- |
| `primary` (Teal Studio) | `#0D9488` | Tombol CTA mekanis utama, lencana status primer, indikator aktif |
| `primary-hover` | `#0F766E` | Keadaan hover & active tombol utama |
| `primary-soft` | `#CCFBF1` | Latar belakang kapsul penegas, pill highlight |
| `accent-cyan` | `#06B6D4` | Aksen sekunder, grafik gradient, indikator relay |
| `accent-violet` | `#6366F1` | Lencana interaksi khusus (Bookmark, Tag AI/ML) |
| `status-led-active` | `#10B981` | Indikator LED online ("Tersedia untuk Proyek Baru") |
| `status-led-alert` | `#F59E0B` | Indikator kalibrasi, warning counter |
| `status-led-danger` | `#EF4444` | Tombol destruktif ("Keluar", "Hapus Proyek") |

### C. Tipografi & Kontras Teks
| Token / Peran | HEX | Penggunaan |
| :--- | :--- | :--- |
| `text-primary` | `#0F172A` | Judul tebal, angka metrik utama, label penting |
| `text-secondary` | `#334155` | Sub-judul, label form, tombol sekunder |
| `text-muted` | `#64748B` | Teks paragraf pendukung, counter metadata, placeholder |
| `text-light` | `#94A3B8` | Caption mikro, timestamp, catatan kaki |

---

## 3. Tipografi (Typography System)

Sistem menggunakan font sans-serif dengan geometri modern dan keterbacaan tinggi.

* **Primary Font Family:** `Plus Jakarta Sans`, `Inter`, atau `system-ui, sans-serif`
* **Monospace Font (Teknis & Data):** `JetBrains Mono`, `Fira Code`, atau `monospace` (digunakan pada kode, metrik version `V2.4`, dan indikator kapasitas).

### Hirarki Teks:
| Tingkat | Ukuran (Desktop) | Weight | Line Height | Tracking | Karakteristik |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Display / Hero** | `48px - 56px` | Extra Bold (800) | `1.1` | `-0.02em` | Judul utama berbobot tegas dengan aksen highlight teal |
| **Headline H1 / Section** | `32px - 36px` | Bold (700) | `1.2` | `-0.01em` | Judul modul dan section katalog |
| **Headline H2 / Sub** | `20px - 24px` | Semi-Bold (600) | `1.3` | `0` | Judul kartu proyek, panel form |
| **Body Large** | `16px - 18px` | Regular (400) / Medium (500) | `1.6` | `0` | Narasi hero, deskripsi studi kasus |
| **Body Regular** | `14px - 15px` | Regular (400) / Medium (500) | `1.5` | `0` | Isi tabel, deskripsi kartu, placeholder |
| **Caption & Micro** | `11px - 12px` | Semi-Bold (600) | `1.4` | `+0.05em` | Status stasiun kerja, badge kategori, versi chassis |

---

## 4. Efek Skeuomorphism & Formula Bayangan (Tactile Shadows Formula)

Kunci autentisitas estetika ini terletak pada **bayangan ganda multi-arah** yang meniru pencahayaan studio dari sudut 45 derajat (kiri-atas):

### A. Permukaan Timbul / Menonjol (Extruded Surface / Raised Card)
```css
/* Permukaan Kartu & Panel Timbul Lembut */
background: #FFFFFF;
border-radius: 20px;
border: 1px solid rgba(255, 255, 255, 0.85);
box-shadow: 
  -8px -8px 16px rgba(255, 255, 255, 0.95),   /* Pantulan cahaya kiri-atas */
  10px 12px 24px rgba(160, 175, 200, 0.28);   /* Bayangan lembut kanan-bawah */
```

### B. Tombol Taktil Interaktif (Tactile Button Raised)
```css
/* Tombol Fisik Menonjol */
background: linear-gradient(145deg, #ffffff, #f0f4fa);
border-radius: 12px;
border: 1px solid rgba(255, 255, 255, 0.9);
box-shadow: 
  -4px -4px 10px rgba(255, 255, 255, 1),
  4px 6px 14px rgba(160, 175, 200, 0.35);
transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
```

### C. Kondisi Tertekan / Aktif (Pressed / Active State)
```css
/* Efek Tombol Tertekan ke Dalam */
box-shadow: 
  inset 3px 3px 6px rgba(160, 175, 200, 0.35),
  inset -3px -3px 6px rgba(255, 255, 255, 0.9);
transform: translateY(1px) scale(0.99);
```

### D. Palung / Input Cekung ke Dalam (Debossed / Inset Well)
```css
/* Kolom Input, Textarea, & Alur Fader */
background: #EDF2F9;
border-radius: 12px;
border: 1px solid rgba(200, 212, 228, 0.6);
box-shadow: 
  inset 3px 3px 8px rgba(160, 175, 200, 0.35),
  inset -3px -3px 8px rgba(255, 255, 255, 0.9);
```

### E. Tombol Aksi Primer Teal (Tactile Teal Push Button)
```css
/* Tombol Utama "Kepoin Karyaku" / "Publikasikan" */
background: linear-gradient(135deg, #0D9488 0%, #0F766E 100%);
color: #FFFFFF;
border: 1px solid rgba(255, 255, 255, 0.2);
box-shadow: 
  -3px -3px 8px rgba(255, 255, 255, 0.8),
  4px 6px 16px rgba(13, 148, 136, 0.4),
  inset 0px 1px 1px rgba(255, 255, 255, 0.3);
```

---

## 5. Komponen Inti & Pola Perilaku (Component Library Patterns)

### 1. Header Navigasi Fisik ("Chassis Dock")
* Desain melayang (*floating capsule*), sudut melengkung penuh (`border-radius: 9999px` atau `16px`).
* Menggabungkan logo bertanda taktil, pill tab dengan status aktif tertekan/highlight lembut, serta tombol saklar bahasa (`ID / EN`) dan saklar mode iluminasi fisik (`Terang / Gelap / Sistem`).

### 2. Status Dioda LED (Telemetry Status Indicator)
* Lingkaran 8px dengan efek pendaran neon (*subtle pulse & outer glow*):
```css
box-shadow: 0 0 10px #10B981, inset 0 0 3px #FFFFFF;
```
* Digunakan pada: Ketersediaan proyek, status stasiun kerja, dan status koneksi server.

### 3. Kartu Showcase Proyek (Project Machine Bay)
* Bezel luar timbul dengan rasio visual mockup 16:10.
* Area preview layar berbingkai bevel yang bersih.
* Footer kartu dilengkapi chip tag teknologi timbul, counter likes & views, serta tombol aksi ganda (*Live Demo* & *Source Code*).

### 4. Analog Fader / Slider (Anggaran & Kalibrasi)
* Track berupa palung debossed dengan fill progres teal.
* Knob geser (*slider thumb*) berupa silinder perak 3D dengan alur grip taktil dan bayangan jatuh tegas.

### 5. AI Prompt Generator Panel (GitHub Integration Module)
* Panel khusus di dalam admin dashboard dengan badge status "READY".
* Kolom input URL repositori debossed dengan tombol inferensi AI bergradasi.
* Output sirkuit sintesis teks dengan penghitung kata (*Word Count*) dan tombol konfirmasi "Terapkan ke Proyek".

---

## 6. Struktur Spacing & Grid (Layout System)

* **Baseline Spacing Scale:** Kelipatan 4px / 8px (`8px`, `16px`, `24px`, `32px`, `48px`, `64px`).
* **Container Width:**
  * Konten Portofolio Publik: `max-w-6xl` (1152px) atau `max-w-7xl` (1280px) terpusat dengan padding aman horizontal `24px - 32px`.
  * Panel Dashboard Admin: Layout split fleksibel — Sidebar persisten `280px` + Main Stage fleksibel (`calc(100% - 280px)`).
* **Corner Radius Hierarchy:**
  * Micro Chips & Small Buttons: `8px` - `10px`
  * Standard Buttons & Inputs: `12px` - `14px`
  * Cards & Modul Panel: `20px` - `24px`
  * Outer Modal & Floating Chassis: `28px` - `32px`

---

## 7. Prinsip Copywriting & Suara Produk (Tone of Voice)

* **Gaya Komunikasi:** Bahasa Indonesia yang santai, akrab, modern, namun berbobot teknis (*Conversational Tech-Savvy*).
* **Karakter Kata Kunci:**
  * Hindari kalimat kaku seperti *"Selamat datang di portofolio saya"*, gunakan *"Halo, Saya Reza Pratama — Full-Stack Engineer & Creative UI Builder"*.
  * Hindari tombol monoton *"Submit"*, gunakan *"Kepoin Karyaku"*, *"Tarik CV"*, *"Yuk Ngopi / Diskusi"*, *"Terapkan ke Proyek"*.
  * Konversi label formal menjadi istilah komunitas: *"5+ Tahun Ngulik Kode"*, *"40+ Project Beres"*, *"98% Klien Happy"*, *"Deretan teknologi yang udah biasa diajak tempur"*.

---
*Dokumen design.md ini adalah acuan baku implementasi CSS, token warna, struktur komponen, dan konsistensi estetika portofolio skeuomorfik.*
