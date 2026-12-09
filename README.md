# OmniClip Studio

Frontend panel kontrol untuk pipeline **OpenSource Clipping** (backend FastAPI tetap
dipakai apa adanya). Tema hitam + cyberpunk modern, aksen mint-cyan `#00F0B5` dan
magenta `#FF2E88`, bilingual **Indonesia / English**.

- Build: Vite 6 + React 19 + TypeScript
- Styling: Tailwind CSS v4 + CSS variables (`src/styles/tokens.css`)
- Data: TanStack Query + SSE (`/api/jobs/{id}/status`) dengan fallback polling
- Routing: `HashRouter` (deep link `#/job/:id` aman di-refresh)
- Font self-host: Space Grotesk, Inter, JetBrains Mono

**Demo live:** https://alsaputra.github.io/omniclip-studio/

## Menjalankan lokal

```bash
npm install
npm run dev      # http://localhost:5173/omniclip-studio/
npm run build    # hasil di dist/
npm run preview
```

Backend lokal:

```bash
uvicorn web.api.app:app --port 8000
```

Lalu buka UI, klik pill koneksi di sidebar, dan tempel `http://127.0.0.1:8000`.

## Konfigurasi backend

1. **CORS** — tambahkan origin UI ke `allow_origins` di `web/api/app.py`:

   ```python
   allow_origins = [
       # ...origin yang sudah ada...
       "https://<username>.github.io",
   ]
   ```

   Tanpa ini browser memblokir semua request dari GitHub Pages.

2. **HTTPS wajib** — GitHub Pages berjalan di HTTPS, jadi backend harus lewat
   tunnel HTTPS (ngrok / cloudflared). Contoh: `ngrok http 8000`.

3. Semua request mengirim header `ngrok-skip-browser-warning: true`.

4. URL backend disimpan di `localStorage` browser (`omniclip.backend_url`),
   bukan di bundle. Ganti kapan pun tunnel berubah.

## Deploy ke GitHub Pages

1. Repo harus **public** (Pages gratis).
2. Settings → Pages → Source: **GitHub Actions**.
3. Push ke `main`; workflow `.github/workflows/pages.yml` akan build & deploy `dist/`.
4. Base path:
   - Repo `username.github.io` → set repository variable `OMNI_BASE` = `/`
   - Repo lain (mis. `omniclip-studio`) → default `/omniclip-studio/`, tidak perlu diubah

`public/.nojekyll` ikut ter-build agar folder `assets/` tidak diabaikan Jekyll.

## Pratinjau

Folder `preview/` berisi tangkapan layar hasil build (desktop + mobile, ID & EN)
untuk rujukan visual tanpa harus menjalankan dev server.

## Struktur

```
src/
  styles/tokens.css      design tokens (warna, tipografi, chamfer)
  styles/globals.css     layer base + komponen (panel, btn, badge, dll.)
  lib/api.ts             satu-satunya jembatan ke backend
  lib/connection.tsx     status koneksi + probe /health & /ready
  lib/i18n.tsx           dictionary id/en, persist localStorage
  lib/query.ts           QueryClient
  hooks/useJobStream.ts  SSE + fallback polling
  components/            AppShell, ConnectDialog, ClipCard, Toggle, …
  pages/                 Dashboard, NewJob, JobDetail, Settings
```

## Kredit & lisensi

Pipeline asli: [NaufalRizqullah/opensource-clipping](https://github.com/NaufalRizqullah/opensource-clipping)
(MIT). UI OmniClip ditulis ulang dari nol; notice MIT upstream tetap berlaku untuk
bagian pipeline yang dipakai ulang. Lisensi UI ada di [LICENSE](./LICENSE).
