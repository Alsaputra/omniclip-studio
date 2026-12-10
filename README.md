# OmniClip Studio

Panel kontrol web untuk pipeline **OpenSource Clipping** — ubah video panjang
(YouTube, TikTok, Instagram, Google Drive) jadi klip pendek vertikal dengan
subtitle, hook, dan B-roll otomatis.

Tema hitam + cyberpunk, aksen mint-cyan `#00F0B5` dan magenta `#FF2E88`,
antarmuka **bilingual Indonesia / English** yang bisa diganti tanpa reload.

**Demo live:** https://alsaputra.github.io/omniclip-studio/

> UI ini hanya lapisan tampilan. Semua pemrosesan video terjadi di backend
> FastAPI milik [NaufalRizqullah/opensource-clipping](https://github.com/NaufalRizqullah/opensource-clipping),
> yang tidak diubah selain satu baris CORS.

---

## Daftar isi

1. [Gambaran cara kerja](#1-gambaran-cara-kerja)
2. [Panduan pemakaian](#2-panduan-pemakaian)
   - [Menghubungkan backend](#21-menghubungkan-backend)
   - [Membuat job kliping](#22-membuat-job-kliping)
   - [Memantau job](#23-memantau-job)
   - [Mengunduh hasil](#24-mengunduh-hasil)
   - [Pengaturan](#25-pengaturan)
   - [Mengganti bahasa](#26-mengganti-bahasa)
3. [Menyiapkan backend](#3-menyiapkan-backend)
4. [Menjalankan UI secara lokal](#4-menjalankan-ui-secara-lokal)
5. [Deploy ke GitHub Pages](#5-deploy-ke-github-pages)
6. [Pemecahan masalah](#6-pemecahan-masalah)
7. [Struktur proyek](#7-struktur-proyek)
8. [Kredit & lisensi](#8-kredit--lisensi)

---

## 1. Gambaran cara kerja

```
┌────────────────────┐        HTTPS         ┌──────────────────────────┐
│  OmniClip Studio   │ ───────────────────▶ │  Tunnel (ngrok /         │
│  (GitHub Pages)    │ ◀─────────────────── │  cloudflared)            │
└────────────────────┘   JSON + SSE         └───────────┬──────────────┘
                                                         │
                                             ┌───────────▼──────────────┐
                                             │  FastAPI backend         │
                                             │  (Colab / Kaggle / VPS)  │
                                             │  Whisper + FFmpeg + AI   │
                                             └──────────────────────────┘
```

- UI adalah **file statis**. Ia tidak menyimpan data apa pun selain URL backend
  di `localStorage` browser.
- Backend menjalankan unduhan video, transkripsi Whisper, pemilihan momen oleh
  AI, dan render FFmpeg.
- Progres job dikirim balik lewat **SSE** (`/api/jobs/{id}/status`), dengan
  fallback polling otomatis bila koneksi stream terputus.

---

## 2. Panduan pemakaian

### 2.1 Menghubungkan backend

Buka situs, lalu klik **pill koneksi** di bagian bawah sidebar
(bertuliskan `Belum terhubung`).

1. Tempel URL tunnel backend, misalnya `https://abcd-1234.ngrok-free.app`.
2. Klik **Uji & hubungkan**.

Yang terjadi di balik layar:

| Kondisi | Hasil |
|---|---|
| `/api/ready` membalas `200` | Tersambung, dialog menutup, muncul toast `Backend terhubung.` |
| Backend hidup tapi renderer belum siap | Pesan *Backend belum siap* — tunggu notebook selesai memuat model |
| URL salah / mati | Pesan error, **koneksi lama tetap dipakai** (tidak merusak yang sudah jalan) |
| Bukan backend Studio | Ditolak sebagai backend tidak dikenal |

URL disimpan di `localStorage`, jadi cukup sekali per browser. Kalau tunnel
berubah (ngrok gratis memberi URL baru tiap sesi), klik pill lagi dan ganti.

**Penting:** situs live berjalan di HTTPS, jadi backend-nya **wajib** lewat
tunnel HTTPS. Alamat `http://` biasa akan diblokir browser.

### 2.2 Membuat job kliping

Menu **Job Baru**. Ada dua mode sumber:

**Mode Video URL** (default)

1. Tempel tautan video. Platform terdeteksi otomatis dan muncul sebagai chip:

   | Platform | Contoh |
   |---|---|
   | YouTube | `youtube.com/watch?v=…`, `youtu.be/…` |
   | TikTok | `tiktok.com/@user/video/…` |
   | Instagram | `instagram.com/reel/…` |
   | Google Drive | `drive.google.com/file/d/…` |

   Tautan harus diawali `http://` atau `https://`, kalau tidak form menolak.

2. Atur parameter:

   | Field | Pilihan | Catatan |
   |---|---|---|
   | Jumlah klip | 1 – 30 | Default 5 |
   | Rasio | `9:16`, `16:9`, `1:1`, `3:4`, `4:5` | `9:16` untuk Shorts/Reels/TikTok |
   | Gaya subtitle | Default, Storyteller, Hormozi, Cinematic | |
   | AI provider | Gemini, NVIDIA NIM, vLLM | Gemini/NVIDIA butuh API key di backend |
   | Whisper model | tiny → large-v3, distil-large-v3 | Makin besar makin akurat, makin lambat |
   | Whisper device | Auto, CUDA, CPU | Di GPU Colab/Kaggle pilih CUDA/Auto |

3. Nyalakan fitur yang diinginkan:

   | Fitur | Efek |
   |---|---|
   | B-roll | Sisip stok video kontekstual di antara segmen |
   | Hook intro | Teaser + transisi glitch di awal klip |
   | Background music | BGM otomatis menyesuaikan mood, audio asli di-duck |
   | Karaoke subtitles | Caption per kata dengan sorotan |
   | Hook V2 | Beberapa micro-hook sebelum klip utama |
   | Silence trim | Potong jeda panjang agar tempo lebih padat |
   | Use platform subtitles | Pakai caption platform daripada Whisper (lebih cepat) |
   | No subtitles | Render tanpa caption |
   | Bypass AI | Pakai ulang JSON analisis tersimpan, lewati analisis ulang |

4. Klik **Mulai job**. Kalau berhasil, kamu langsung diarahkan ke halaman detail
   job dan toast `Job dibuat.` muncul.

**Mode Pakai ulang job**

Masukkan ID job lama (tombol **Salin ID** ada di halaman detail job). Backend
memakai ulang video yang sudah terunduh dan hasil analisis AI-nya — jauh lebih
cepat dan hemat kuota, cocok untuk mencoba rasio atau gaya subtitle berbeda.

Tombol submit **nonaktif** bila backend belum terhubung atau belum siap.

### 2.3 Memantau job

Klik kartu job di Dashboard, atau buka `#/job/<id>` (deep link aman di-refresh).

Halaman detail menampilkan:

- **Badge status** — berdenyut saat job berjalan (`Langsung`).
- **Progress bar** dengan persentase.
- **Stepper 6 langkah**: `UNDUH` → `TRANSKRIPSI` → `ANALISIS` → `METADATA` →
  `RENDER` → `SELESAI`.
- **Log** — panel yang bisa dibuka/tutup, berisi keluaran backend.
- **Batalkan job** — job yang sedang jalan bisa dihentikan; muncul toast
  `Permintaan pembatalan dikirim.` lalu statusnya jadi `Dibatalkan`.
- **Hapus job** — menghapus job beserta file hasilnya. Job aktif dikonfirmasi
  dengan peringatan berbeda karena akan dibatalkan dulu.

Status yang mungkin muncul:

| Status | Arti |
|---|---|
| Antre | Menunggu giliran worker |
| Mengunduh | Mengunduh sumber |
| Transkripsi | Whisper berjalan |
| Analisis | AI memilih momen |
| Render | FFmpeg merender klip |
| Selesai | Selesai, klip siap |
| Gagal | Gagal — alasan ada di panel log |
| Dibatalkan | Dihentikan pengguna |

### 2.4 Mengunduh hasil

Di bagian **Klip** setiap kartu berisi:

- Pemutar `<video>` untuk pratinjau langsung,
- keterangan ranking dan durasi,
- tombol **Unduh** yang menyimpan file `.mp4` ke perangkat.

Klik kartu untuk memutar. Tombol unduh memakai nama file asli dari backend.

### 2.5 Pengaturan

Menu **Pengaturan**:

| Bagian | Isi |
|---|---|
| API keys | Google/Gemini, Pexels, Hugging Face, NVIDIA NIM — status `Terpasang` / `Belum diatur` |
| Defaults | Jumlah klip, rasio, gaya subtitle, Whisper model/device, AI provider, model vLLM, max token |
| YouTube cookies | Unggah `cookies.txt` (format Netscape) untuk video berbatas usia/wilayah |
| Backend | Status koneksi saat ini, tombol putuskan |

Catatan:

- Kolom API key **dikosongkan** berarti nilai lama dipertahankan. Isi hanya bila
  ingin mengganti.
- Nilai key tidak pernah ditampilkan kembali oleh backend, hanya statusnya.
- File cookies diunggah sebagai body biner ke
  `PUT /api/settings/youtube-cookies`, dan bisa dihapus dari halaman yang sama.

### 2.6 Mengganti bahasa

Klik menu **Bahasa** di sidebar (ikon globe). Pilihan: **Bahasa Indonesia** atau
**English**. Perubahan langsung tanpa reload, dan pilihan disimpan di
`localStorage` sehingga tetap dipakai di kunjungan berikutnya. Default: Indonesia.

---

## 3. Menyiapkan backend

UI butuh backend yang hidup. Dua opsi:

### Opsi A — Kaggle / Colab (gratis, GPU)

Notebook siap pakai ada di repo ini: **`notebooks/studio-backend.ipynb`**.
Notebook itu meng-clone backend upstream, memasang dependency, menambah origin
UI ini ke CORS (sel **2b**), lalu membuka tunnel. Tidak ada langkah edit manual.

**Kaggle (disarankan)**

1. Unduh notebook-nya:
   <https://raw.githubusercontent.com/Alsaputra/omniclip-studio/main/notebooks/studio-backend.ipynb>
   lalu di Kaggle pilih *File → Import Notebook*.
2. *Add-ons → Secrets*: buat `NGROK_AUTHTOKEN` (wajib) dan salah satu
   `GOOGLE_API_KEY` / `NVIDIA_API_KEY` untuk AI. Klik **Attach** ke notebook.
3. Di panel *Session options*: **Accelerator = GPU T4 ×2**, **Internet = On**.
4. **Run all**. Pemasangan dependency pertama kali butuh ±5–10 menit.
5. Tunggu sampai sel terakhir mencetak:

   ```
   BACKEND SERVER READY
   Public URL: https://xxxx.ngrok-free.app
   ```

6. Salin URL itu ke dialog Connect di UI (tanpa garis miring di akhir).

**Colab**

1. Buka lewat GitHub:
   <https://colab.research.google.com/github/Alsaputra/omniclip-studio/blob/main/notebooks/studio-backend.ipynb>
   (atau *File → Upload notebook*).
2. Ikon 🔑 di sidebar kiri → tambahkan `NGROK_AUTHTOKEN` (+ key AI) dan izinkan
   akses untuk notebook ini.
3. *Runtime → Change runtime type → T4 GPU*, lalu **Run all**.

> Jalur **Kaggle** adalah yang paling teruji (notebook diturunkan dari notebook
> resmi upstream). Di Colab, skrip bootstrap yang sama akan mengunduh CPython
> 3.12 lebih dulu, jadi sel pertama terasa lebih lama.

**Catatan**

- Biarkan sel **Start Backend Server** tetap berjalan. Menutup tab, menghentikan
  sel, atau runtime yang berakhir akan mematikan backend dan tunnel.
- ngrok gratis memberi URL baru setiap sesi. Setelah restart, tempel URL baru.
- `START_LOCAL_VLLM = False` secara default — Gemini/NVIDIA cukup. Ubah ke
  `True` hanya bila ingin menjalankan Gemma lokal (butuh GPU dan waktu setup
  tambahan).
- Sel 2b idempoten: aman dijalankan berulang, dan perlu dijalankan lagi bila
  repo di-clone ulang dari nol.
- **Tanpa GPU?** Di Kaggle tetap bisa pakai *Accelerator = None* + profil CPU:
  ubah `STUDIO_TORCH_PROFILE = "cpu"` pada sel **1b**. Render berjalan, hanya
  jauh lebih lambat (Whisper `small`/`base` disarankan).

**Biaya & batas**

| | Kaggle | Colab (gratis) |
|---|---|---|
| GPU | T4 ×2, 30 jam/minggu (verifikasi telepon) | T4, kuota dinamis |
| Batas sesi | 9 jam (GPU), 12 jam (CPU) | ±12 jam |
| Disk | ±20 GB `/kaggle/working` | ±100 GB `/content` |
| Butuh kartu kredit | tidak | tidak (hanya verifikasi nomor) |

Kalau sesi putus di tengah render, job di backend ikut hilang — file klip yang
sudah selesai tetap bisa diunduh sebelum sesi berakhir. Untuk pemakaian harian,
jalankan ulang notebook lalu sambungkan lagi; URL backend tersimpan di browser
dan akan diuji otomatis saat halaman dibuka.

### Opsi B — mesin sendiri / VPS

```bash
git clone https://github.com/NaufalRizqullah/opensource-clipping.git
cd opensource-clipping
pip install -r requirements.txt
uvicorn web.api.app:app --host 0.0.0.0 --port 8000
```

Lalu tambahkan origin UI ke `allow_origins` di `web/api/app.py`:

```python
allow_origins=[
    # ...origin yang sudah ada...
    "https://alsaputra.github.io",
],
```

Untuk diakses dari situs HTTPS, backend tetap perlu tunnel HTTPS
(`ngrok http 8000` atau `cloudflared tunnel --url http://localhost:8000`).

### Apakah perlu clone repo UI?

Tidak. Situs sudah online. Clone repo ini hanya bila kamu ingin mengubah
tampilannya (lihat bagian 4).

---

## 4. Menjalankan UI secara lokal

```bash
npm install
npm run dev      # http://localhost:5173/omniclip-studio/
```

Backend lokal di `http://127.0.0.1:8000` sudah diizinkan CORS oleh upstream,
jadi saat mengembangkan UI tidak perlu mengubah backend sama sekali.

Build produksi:

```bash
npm run build    # hasil di dist/
npm run preview  # cek hasil build
```

Perintah lain:

```bash
npm run typecheck   # tsc tanpa emit
```

---

## 5. Deploy ke GitHub Pages

1. Repo harus **public** (Pages gratis).
2. Settings → Pages → Source: **GitHub Actions**.
3. Push ke `main`. Workflow `.github/workflows/pages.yml` akan `npm ci` →
   `npm run build` → deploy `dist/`.
4. Base path (`vite.config.ts`):
   - Repo `username.github.io` → set repository variable `OMNI_BASE` = `/`
   - Repo lain (mis. `omniclip-studio`) → default `/omniclip-studio/`, biarkan
   - Bisa juga override lokal: `OMNI_BASE=/ npm run build`

`public/.nojekyll` ikut ter-build agar folder `assets/` tidak diabaikan Jekyll.

---

## 6. Pemecahan masalah

| Gejala | Penyebab & solusi |
|---|---|
| `Tidak bisa menghubungi backend` | URL tunnel salah/mati, atau origin UI belum ada di `allow_origins`. Cek konsol browser: `blocked by CORS policy` berarti sel **2b** belum dijalankan |
| `Backend belum siap` | FastAPI hidup tapi model/FFmpeg belum selesai dimuat. Tunggu 1–3 menit, lalu klik pill dan uji ulang |
| Terhubung lalu putus | Tunnel ngrok gratis mengganti URL per sesi. Buka pill, tempel URL baru |
| Kaggle: `NGROK_AUTHTOKEN is not available` | Secret ada di akun tapi belum di-*attach* ke notebook, atau nama tidak persis. Perbaiki lalu jalankan ulang sel **2**, bukan hanya sel server |
| Kaggle: `allow_origins=[ not found` | Upstream mengubah blok CORS. Buka `web/api/app.py`, cari `add_middleware(`, tambahkan origin UI manual, lalu jalankan ulang sel server |
| Kaggle: `Timed out waiting for FastAPI renderer readiness` | Import renderer gagal (biasanya dependency/VRAM). Lihat output sel **1c**, kurangi profil Torch ke `cpu` bila sesi CPU |
| Kaggle: sel server selamanya berjalan | Normal — sel itu adalah server. Hentikan sel atau pakai **Stop Server** di Pengaturan Studio |
| Sesi Kaggle mati saat ditinggal | Batas runtime Kaggle (9–12 jam untuk GPU, idle ±20–60 menit). Buka lagi dan `Run all` |
| Job `Failed` saat unduh | Video berbatas usia/wilayah. Unggah `cookies.txt` di Pengaturan |
| Job `Failed` saat render | VRAM/disk penuh di runtime. Turunkan Whisper model, atau hapus job lama |
| Halaman putih setelah refresh | Pastikan memakai URL hash (`#/job/...`), bukan path biasa — routing memakai `HashRouter` |
| Deep link 404 di GitHub Pages | Pastikan `.nojekyll` ter-deploy (sudah ada di `public/`) |

URL tunnel bersifat publik: siapa pun yang tahu alamatnya bisa mengakses backend.
Hentikan sel notebook untuk menutup akses.

---

## 7. Struktur proyek

```
src/
  styles/tokens.css      design tokens (warna, tipografi, chamfer)
  styles/globals.css     layer base + komponen (panel, btn, badge, dll.)
  lib/api.ts             satu-satunya jembatan ke backend
  lib/connection.tsx     status koneksi + probe /health & /ready
  lib/errors.ts          pemetaan kode error ke pesan i18n
  lib/i18n.tsx           dictionary id/en, persist localStorage
  lib/query.ts           QueryClient
  hooks/useJobStream.ts  SSE + fallback polling
  components/            AppShell, ConnectDialog, ClipCard, Toggle, …
  pages/                 Dashboard, NewJob, JobDetail, Settings
preview/                 tangkapan layar hasil build (desktop + mobile)
notebooks/               notebook backend Kaggle/Colab (sudah termasuk sel CORS)
.github/workflows/       build & deploy GitHub Pages
```

**Tumpukan:** Vite 6 · React 19 · TypeScript · Tailwind CSS v4 · TanStack Query ·
Motion · lucide-react · react-router-dom (HashRouter). Font self-host:
Space Grotesk, Inter, JetBrains Mono.

**Aksesibilitas:** kontras teks ≥ 4.5:1, target sentuh ≥ 44px, skip-link,
fokus pindah ke konten saat ganti rute, fokus kembali setelah dialog ditutup,
`prefers-reduced-motion` mematikan scanline dan animasi.

## 8. Kredit & lisensi

Pipeline asli: [NaufalRizqullah/opensource-clipping](https://github.com/NaufalRizqullah/opensource-clipping)
(MIT). UI OmniClip ditulis ulang dari nol; notice MIT upstream tetap berlaku untuk
bagian pipeline yang dipakai ulang. Lisensi UI ada di [LICENSE](./LICENSE).

### Pratinjau

| Dashboard | Job baru |
|---|---|
| ![Dashboard](preview/desktop-dashboard.png) | ![Job baru](preview/desktop-new-job.png) |

| Job detail | Pengaturan |
|---|---|
| ![Job detail](preview/desktop-job-done.png) | ![Pengaturan](preview/desktop-settings.png) |

| Mobile | Dialog koneksi |
|---|---|
| ![Mobile](preview/mobile-dashboard.png) | ![Koneksi](preview/desktop-connect-dialog.png) |
