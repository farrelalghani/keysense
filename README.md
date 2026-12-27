# KeySense — Interactive Piano & Keyboard Trainer

Aplikasi pembelajaran piano & keyboard lintas platform (**Web, Android, iOS**) dengan **Real-Time Acoustic Pitch & Chord Detection** melalui mikrofon perangkat (tanpa kabel MIDI).

## Fitur Utama (MVP)
- **Daftar Lagu Terkurasi (`/`):** Filter berdasarkan tingkat kesulitan (*Beginner, Intermediate, Advanced*), genre, dan pencarian. Menampilkan skor terbaik & bintang per lagu.
- **Kalibrasi & Tes Mikrofon (`/setup`):** Izin mikrofon dengan mode instrumen (`echoCancellation: false`, `noiseSuppression: false`, `autoGainControl: false`), meteran gain, visualizer waveform 60 FPS, slider *Noise Gate*, tuner gaya GuitarTuna, detektor akor, dan uji nada referensi `C4`.
- **Practice Arena (`/play/:songId`):**
  - *Falling Notes* bergaya Synthesia di HTML5 Canvas 60 FPS yang sejajar presisi dengan Virtual Piano.
  - **Wait Mode (Mode Tunggu)** & **Play-Along Mode**.
  - Umpan balik real-time: Biru (target), Hijau (benar + efek partikel), Merah (salah, menampilkan nada terdeteksi vs seharusnya).
  - Pengatur Tempo (`50%`, `75%`, `100%`, `125%`) dan sakelar *Guide Sound* (default OFF saat mikrofon aktif untuk mencegah *echo loop*).
  - Dapat juga dimainkan langsung dengan klik/sentuh tuts virtual atau keyboard komputer (`A W S E D F T G Y H U J K`).
- **Audio DSP Pipeline (`public/audio/pitch-processor.js`, `src/audio/`):**
  - Bandpass filter rentang piano 88-tuts (`27.5 Hz – 4186 Hz`).
  - Deteksi nada monofonik **YIN** di thread terpisah via `AudioWorkletNode` (<50ms latensi) + stabilisasi/debounce nada.
  - Deteksi akor polifonik dasar (triad Mayor/Minor) berbasis **8192-pt FFT Chromagram / Pitch Class Profile (PCP)**.
- **Ringkasan Sesi (Result Modal):** Rating 1–3 bintang, akurasi %, skor, streak tertinggi, dan tombol *Main Lagi* / *Lagu Berikutnya*.

## Menjalankan Secara Lokal (Web)
```bash
npm install
npm run dev
```

## Build Produksi
```bash
npm run build
```

## Build Mobile (Android & iOS via Capacitor)
1. Build aplikasi web terlebih dahulu:
   ```bash
   npm run build
   ```
2. Tambahkan platform native:
   ```bash
   npm run cap:android
   # atau
   npm run cap:ios
   ```
3. Tambahkan izin mikrofon:
   - **Android:** Salin entri dari `mobile/android-permissions.xml` ke `android/app/src/main/AndroidManifest.xml`.
   - **iOS:** Salin entri dari `mobile/ios-info-plist-snippet.xml` ke `ios/App/App/Info.plist`.
4. Sinkronisasi dan buka di Android Studio / Xcode:
   ```bash
   npx cap sync
   npx cap open android
   ```

## Database Supabase
Skema tabel `songs` dan `practice_sessions` beserta kebijakan RLS siap dijalankan melalui `supabase/schema.sql`.
