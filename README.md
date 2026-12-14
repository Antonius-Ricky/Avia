# Avia

Aplikasi bantuan aksesibilitas untuk Gedung **BINUS Syahdan** (Lantai Dasar sampai Lantai 3), tersedia dalam Bahasa Indonesia dan Inggris.

## Baca Arah: membaca teks dan arah untuk tunanetra

**Arahkan kamera ke papan petunjuk, lalu dengarkan isinya.** Tidak perlu memilih ruang dan tidak perlu menekan tombol foto.

> "K1A, ke kiri. K1B, ke kanan. L1C, panah ke atas."

<img src="docs/images/baca-arah.png" alt="Halaman Baca Arah: kamera menampilkan papan petunjuk, hasil bacaan muncul di atasnya" width="320">

*Contoh dengan papan buatan komputer pada kamera simulasi.*

### Cara memakai

1. Buka **Baca** (tombol kamera di tengah bar bawah ponsel), atau alamat `/id/signs`.
2. Izinkan akses kamera. Bila halaman dibuka langsung atau dimuat ulang, ketuk gambar kamera sekali agar suara aktif.
3. Arahkan kamera ke papan dan tahan beberapa detik.
4. Ketuk gambar kamera untuk menjeda atau melanjutkan. Tombol **Ulangi** membacakan hasil terakhir.

Tombol **Baca dari foto** dipakai bila ingin membaca satu foto saja.

### Cara kerjanya

| Bagian | Teknologi |
|---|---|
| Membaca teks dan kode ruang | PaddleOCR (server Python FastAPI di folder `server/`) |
| Membaca arah panah | Pencocokan bentuk dengan OpenCV |
| Memasangkan teks dengan panah | Panah terdekat pada baris yang sama |
| Suara | `speechSynthesis` bawaan browser, dengan suara Indonesia |

Fitur ini tidak memakai LLM. Gambar dikirim ke server pembaca dan tidak disimpan.

Agar tidak salah memberi arah:

- hasil baru diucapkan bila dua gambar berurutan sama;
- panah yang meragukan dibacakan sebagai "arah tidak pasti";
- aplikasi hanya membacakan isi papan, **tidak** memeriksa apakah jalan aman.

Rancangan awal ada di [docs/BacaRuang-brief.md](docs/BacaRuang-brief.md). Versi ini berbeda dari rancangan itu: pengguna tidak memilih tujuan, dan kamera membaca terus-menerus.

## Fitur lain

| Fitur | Alamat | Status |
|---|---|---|
| [Masuk dengan akun demo](#masuk-dengan-akun-demo) | `/id/login` | Berfungsi |
| [Beranda](#beranda) | `/id` | Berfungsi |
| [Peta & Rute](#peta--rute) | `/id/map` | Berfungsi; jalur masih perkiraan |
| [Titik QR/NFC](#titik-qrnfc) | `/id/p/<kode>` | Berfungsi |
| [Simulasi Wi-Fi](#simulasi-wi-fi) | `/id/map` | Simulasi |
| [Minta Bantuan](#minta-bantuan) | `/id/help` | Berfungsi |
| [SOS Darurat](#sos-darurat) | `/id/sos` | Berfungsi; tanpa notifikasi ke ponsel |
| [Status permintaan](#status-permintaan) | `/id/requests/<nomor>` | Berfungsi |
| [Permintaan saya](#permintaan-saya) | `/id/requests` | Berfungsi |
| [Antrean Satpam](#antrean-satpam) | `/id/guard` | Berfungsi |
| [Status Fasilitas](#status-fasilitas) | `/id/facilities` | Data contoh tetap |
| [Lapor Kendala](#lapor-kendala) | `/id/report` | Tampilan demo, laporan tidak disimpan |
| [Profil Aksesibilitas](#profil-aksesibilitas) | `/id/profile` | Tampilan demo, pilihan tidak disimpan |
| [Dasbor Pengelola Gedung](#dasbor-pengelola-gedung) | `/id/admin` | Berfungsi |
| [Registri Zona & Titik](#registri-zona--titik) | `/id/admin/zones` | Hanya bisa dilihat |
| [Bahasa Inggris](#bahasa-inggris) | `/en` | Berfungsi |
| [Aplikasi ponsel dan mode luring](#aplikasi-ponsel-dan-mode-luring) | `/id/offline` | Dasar |

### Masuk dengan akun demo

`/id/login` · Berfungsi

<img src="docs/images/masuk.png" alt="Daftar akun demo yang dikelompokkan menurut peran" width="300">

- Cukup klik nama untuk masuk, tanpa kata sandi.
- Ada akun pengguna dengan berbagai kebutuhan, satpam, ruang kontrol, pengelola gedung, teknisi, dan layanan disabilitas.
- Menu aplikasi menyesuaikan dengan peran akun. Satpam dan ruang kontrol langsung masuk ke antrean permintaan.
- Semua akun adalah persona fiktif.

### Beranda

`/id` · Berfungsi

<img src="docs/images/beranda.png" alt="Beranda dengan tombol Minta Bantuan, SOS, dan Baca arah" width="300">

- Menampilkan nama pengguna dan lokasi yang terdeteksi.
- Tombol besar **Minta Bantuan**, **SOS Darurat**, dan **Baca arah**.
- Permintaan yang sedang berjalan, akses cepat, peringatan fasilitas rusak, dan ringkasan profil.
- Satpam melihat jumlah permintaan yang menunggu.

### Peta & Rute

`/id/map` · Berfungsi; jalur masih perkiraan

<img src="docs/images/peta-rute.png" alt="Rute dari Lift Barat ke Ruang K1D digambar di denah, dengan petunjuk jalan di kiri" width="800">

- Pilih **Dari** dan **Ke**, lalu dapatkan petunjuk belok kiri dan kanan, termasuk perpindahan lantai.
- Secara bawaan **tanpa tangga**: hanya lewat lift dan ramp. Lift yang rusak dihindari.
- Rute digambar di denah dengan tanda **A** (awal) dan **B** (tujuan).
- Petunjuk bisa dibacakan dengan tombol **Bacakan**.
- Ruangan bisa diketuk di denah, lalu pilih **Mulai dari sini** atau **Ke sini**.
- Ada pencarian ruangan, pilihan lantai, dan tombol perbesar.

### Titik QR/NFC

`/id/p/<kode>` · Berfungsi

<img src="docs/images/titik-qr.png" alt="Halaman hasil pindai plat QR di Lift Barat Lantai 3" width="300">

- Memindai plat di gedung membuka halaman yang sudah tahu posisi pengguna.
- Tidak perlu memasang aplikasi atau masuk akun.
- Tombol **Minta bantuan** mengisi lokasi itu ke formulir bantuan.

### Simulasi Wi-Fi

`/id/map` · Simulasi

<img src="docs/images/simulasi-wifi.png" alt="Panel simulasi Wi-Fi yang tersambung ke ruang L1C" width="300">

- Meniru absensi Wi-Fi kampus: Wi-Fi ruangan yang dipilih menentukan lokasi pengguna.
- Lokasi ini dipakai di beranda, formulir bantuan, SOS, dan sebagai titik awal rute.
- Ini simulasi, karena browser tidak bisa membaca Wi-Fi yang sebenarnya.

### Minta Bantuan

`/id/help` · Berfungsi

<img src="docs/images/minta-bantuan.png" alt="Formulir bantuan dengan pilihan jenis bantuan" width="300">

- Jenis bantuan: dorong kursi roda, naik atau turun tangga, pendampingan, medis, dan lainnya.
- Lokasi terisi otomatis dari titik QR atau simulasi Wi-Fi, dan bisa diganti sendiri.
- Bisa menambahkan catatan.
- Permintaan diarahkan ke satpam di lantai yang sama dengan beban paling sedikit.
- Bisa dipakai tanpa masuk akun.

### SOS Darurat

`/id/sos` · Berfungsi; tanpa notifikasi ke ponsel

<img src="docs/images/sos.png" alt="Tombol SOS bulat di halaman merah, dengan daftar penerima" width="300">

- Tahan tombol 1,5 detik agar tidak terkirim tanpa sengaja. Bisa juga lewat keyboard.
- Muncul paling atas di antrean semua satpam, walaupun lokasi belum diketahui.

### Status permintaan

`/id/requests/<nomor>` · Berfungsi

<img src="docs/images/status-permintaan.png" alt="Tahapan permintaan dari terkirim sampai selesai" width="300">

- Tahapan: terkirim, diterima, menuju lokasi, tiba, selesai, lengkap dengan jamnya.
- Menampilkan nama satpam yang menangani.
- Pengguna bisa membatalkan, atau mengonfirmasi selesai setelah satpam tiba.
- Diperbarui otomatis.

### Permintaan saya

`/id/requests` · Berfungsi

<img src="docs/images/permintaan-saya.png" alt="Daftar permintaan bantuan milik pengguna" width="300">

- Daftar semua permintaan yang dikirim pengguna beserta statusnya.
- Ketuk satu permintaan untuk melihat tahapannya.

### Antrean Satpam

`/id/guard` · Berfungsi

<img src="docs/images/antrean-satpam.png" alt="Kartu permintaan bantuan di aplikasi satpam" width="300">

- Menampilkan pemohon, kebutuhan aksesibilitas, lokasi beserta tingkat keyakinannya, catatan, dan sudah berapa lama permintaan dikirim.
- Satpam menekan **Terima**, **Menuju lokasi**, **Sudah tiba**, lalu **Selesaikan**.
- Tombol **Lihat rute ke lokasi** membuka peta.
- Diperbarui otomatis setiap 5 detik.

### Status Fasilitas

`/id/facilities` · Data contoh tetap

<img src="docs/images/status-fasilitas.png" alt="Daftar lift, ramp, toilet, dan pintu beserta statusnya" width="300">

- Status lift, ramp, toilet aksesibel, dan pintu otomatis. Yang rusak ditampilkan paling atas.
- Lift yang rusak tidak dilewati oleh rute.

### Lapor Kendala

`/id/report` · Tampilan demo, laporan tidak disimpan

<img src="docs/images/lapor-kendala.png" alt="Formulir laporan hambatan aksesibilitas" width="300">

- Pilih jenis masalah, ceritakan, pilih lokasi dan tingkat keparahan.
- Saat ini hanya contoh tampilan: nomor tiketnya acak dan laporan tidak dikirim ke mana pun.

### Profil Aksesibilitas

`/id/profile` · Tampilan demo, pilihan tidak disimpan

<img src="docs/images/profil.png" alt="Profil pengguna dengan pilihan kebutuhan aksesibilitas" width="300">

- Identitas, kebutuhan aksesibilitas, pengaturan tampilan, dan keselamatan.
- Saat ini perubahan belum disimpan dan belum mengubah tampilan atau rute.

### Dasbor Pengelola Gedung

`/id/admin` · Berfungsi

<img src="docs/images/dasbor-pengelola.png" alt="Dasbor dengan ringkasan permintaan, zona tersering, dan waktu respons satpam" width="800">

- Ringkasan permintaan, median waktu diterima dan selesai, serta fasilitas bermasalah.
- Zona yang paling sering meminta bantuan, dan waktu respons tiap satpam.
- Tabel permintaan terbaru dan status fasilitas.
- Tombol **Tambah data contoh** dan **Kosongkan data** untuk demo.

*Angka pada gambar berasal dari data contoh.*

### Registri Zona & Titik

`/id/admin/zones` · Hanya bisa dilihat

<img src="docs/images/registri-zona.png" alt="Tabel zona per lantai" width="800">

- Daftar semua zona per lantai, plat QR/NFC, dan pemetaan titik akses Wi-Fi.

### Bahasa Inggris

`/en` · Berfungsi

<img src="docs/images/bahasa-inggris.png" alt="Beranda dalam bahasa Inggris" width="300">

- Semua halaman tersedia dalam Bahasa Indonesia dan Inggris. Pilih bahasa di bagian atas.

### Aplikasi ponsel dan mode luring

`/id/offline` · Dasar

<img src="docs/images/luring.png" alt="Halaman yang tampil saat tidak ada koneksi" width="300">

- Avia bisa dipasang di layar utama ponsel sebagai aplikasi web (PWA), pada versi produksi.
- Tanpa internet, muncul halaman luring sederhana yang saat ini hanya berisi nama aplikasi.

### Aksesibilitas

Bisa dipakai dengan keyboard, ada tautan lewati ke konten, ukuran tombol minimal 44 px, dan kontras warna diuji otomatis.

## Menjalankan di komputer

Perlu Node.js 22 atau lebih baru, dan Python 3.12. Jalankan dua terminal.

**Terminal 1: server pembaca teks** (model OCR diunduh saat pertama kali dijalankan)

```powershell
cd server
python -m venv .venv
.venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --port 8000
```

**Terminal 2: aplikasi web**

```powershell
npm install
npm run dev
```

Buka `http://localhost:3000`.

Kamera langsung hanya berjalan di `localhost` atau HTTPS. Untuk mencoba dari ponsel di jaringan yang sama, gunakan `npm run dev -- --experimental-https`.

Bila PowerShell menolak menjalankan `npm`, pakai `npm.cmd`, atau jalankan sekali: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

### Mencoba demo bantuan

Di `/id/login` cukup klik nama, tanpa kata sandi.

1. Masuk sebagai **Dina Pratiwi** (mahasiswa), lalu kirim permintaan dari "Minta Bantuan".
2. Keluar, lalu masuk sebagai **Budi Santoso** (satpam). Permintaan tadi muncul di antrean.

Akun **Hendra Wijaya** membuka tampilan pengelola gedung.

## Pengaturan

| Variabel | Dipakai oleh | Kegunaan |
|---|---|---|
| `SIGN_API_URL` | aplikasi web | Alamat server pembaca (bawaan `http://127.0.0.1:8000`) |
| `SIGN_API_KEY` | web dan server | Kunci bersama; isi bila server bisa diakses dari internet |
| `ROOMS_FILE` | server | Daftar ruang, bila `data/zones.json` tidak ada di dekat server |
| `BACARUANG_YOLO_WEIGHTS` | server | Model panah cadangan (belum ada yang dilatih) |
| `AVIA_REQUESTS_FILE` | aplikasi web | Lokasi berkas permintaan bantuan |

Bila aplikasi web di-deploy (misalnya ke Vercel), server Python harus di-host terpisah dan `SIGN_API_URL` diisi.

## Pengujian

```powershell
npm run lint
npm run test                      # unit test, termasuk kontras warna dan rute
npx playwright install chromium   # sekali saja
npm run build
npm run test:e2e                  # aksesibilitas dan alur di browser

cd server
pip install -r requirements-dev.txt
pytest
```

Uji browser memakai port 3100. Bila port itu dipakai aplikasi lain: `$env:E2E_PORT=3150`.

Untuk mengukur akurasi baca pada foto asli, siapkan folder berisi foto dan `labels.csv` (kolom `file,destination,direction`), lalu jalankan `python evaluate.py eval-photos` dari folder `server`. Isi `direction` dengan `left`, `right`, `up`, `down`, `up-left`, `up-right`, `down-left`, atau `down-right`; kosongkan bila ruang itu tidak ada di papan.

## Batasan yang perlu diketahui

**Baca Arah**

- Baru diuji dengan papan buatan komputer. Akurasi pada foto asli belum diukur.
- Perlu beberapa detik menahan kamera sebelum hasil diucapkan.
- Semua teks yang jelas ikut dibaca, termasuk poster, paling banyak 8 baris.
- Satu panah di atas daftar ruang tidak dipasangkan, karena pemasangan dilakukan per baris.
- Segitiga polos dan panah ganda tidak dikenali sebagai panah.
- Pada baris dengan panah di kedua ujung, panah yang tidak terbaca bisa membuat panah lainnya yang dipilih.
- Bila perangkat tidak punya suara Indonesia, hasil hanya ditampilkan dan diteruskan ke pembaca layar.

**Peta & Rute**

- Jalur di [data/routes.json](data/routes.json) diperkirakan dari denah dan **belum dicek di gedung**. Periksa koridor, letak pintu, sambungan tangga dari Lantai Dasar, dan apakah ramp motor bisa dilalui kursi roda.
- Jarak dan waktu tempuh tidak ditampilkan karena denah tidak memiliki skala.

**Data demo**

- Akun tidak memakai kata sandi, dan permintaan bantuan disimpan di berkas. Di Vercel, data itu tidak dibagi antar instance server.
- SOS dan permintaan bantuan hanya muncul di antrean; tidak ada notifikasi yang dikirim ke ponsel satpam.
- Halaman Lapor Kendala dan Profil menampilkan pesan seolah tersimpan atau diterapkan, padahal belum.

## Struktur proyek

```
server/          server pembaca teks dan panah (Python)
src/app/         halaman Next.js (/id dan /en)
src/components/  komponen antarmuka
src/lib/         logika: rute, suara, permintaan bantuan
data/            ruang, akun demo, jalur rute
messages/        teks Indonesia dan Inggris
tests/           uji browser
docs/            rancangan dan catatan
```

README awal proyek ini (dalam bahasa Inggris, termasuk token desain dan standar aksesibilitas) ada di [docs/original-readme.md](docs/original-readme.md).
