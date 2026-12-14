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
| Peta & Rute | `/id/map` | Berfungsi; jalur masih perkiraan |
| Minta Bantuan | `/id/help` | Berfungsi |
| SOS Darurat | `/id/sos` | Berfungsi; tanpa notifikasi ke ponsel |
| Permintaan saya | `/id/requests` | Berfungsi |
| Antrean Satpam | `/id/guard` | Berfungsi |
| Titik QR/NFC | `/id/p/<kode>` | Berfungsi |
| Simulasi lokasi Wi-Fi | `/id/map` | Simulasi |
| Status Fasilitas | `/id/facilities` | Data contoh tetap |
| Dasbor Pengelola | `/id/admin` | Berfungsi |
| Registri Zona & Titik | `/id/admin/zones` | Hanya bisa dilihat |
| Lapor Kendala | `/id/report` | Tampilan demo, laporan tidak disimpan |
| Profil Aksesibilitas | `/id/profile` | Tampilan demo, pilihan tidak disimpan |

### Peta & Rute

- Pilih **Dari** dan **Ke**, lalu dapatkan petunjuk belok kiri dan kanan, termasuk perpindahan lantai.
- Secara bawaan **tanpa tangga**: hanya lewat lift dan ramp. Lift yang rusak dihindari.
- Rute digambar di denah dengan tanda **A** (awal) dan **B** (tujuan).
- Petunjuk bisa dibacakan dengan tombol **Bacakan**.
- Ruangan bisa diketuk langsung di denah: **Mulai dari sini** atau **Ke sini**.
- Ada pencarian ruangan, pilihan lantai, dan tombol perbesar.

### Minta Bantuan

- Jenis bantuan: dorong kursi roda, naik atau turun tangga, pendampingan, medis ringan, dan lainnya.
- Lokasi terisi otomatis dari titik QR atau simulasi Wi-Fi, dan bisa diganti sendiri.
- Permintaan diarahkan ke satpam di lantai yang sama dengan beban paling sedikit.
- Status bisa dipantau: terkirim, diterima, dalam perjalanan, tiba, selesai. Permintaan bisa dibatalkan.
- Bisa dipakai tanpa masuk akun.

### SOS Darurat

- Tahan tombol 1,5 detik agar tidak terkirim tanpa sengaja. Bisa lewat keyboard.
- Muncul paling atas di antrean semua satpam, walaupun lokasi belum diketahui.

### Antrean Satpam

- Menampilkan pemohon, kebutuhan aksesibilitas, lokasi beserta tingkat keyakinannya, catatan, dan sudah berapa lama permintaan dikirim.
- Satpam menekan **Terima**, **Menuju lokasi**, **Sudah tiba**, lalu **Selesaikan**.
- Tombol **Lihat rute ke lokasi** membuka peta.
- Halaman diperbarui otomatis setiap 5 detik.

### Lokasi

- **Titik QR/NFC**: memindai plat di gedung membuka halaman yang sudah tahu posisinya, tanpa perlu memasang aplikasi.
- **Simulasi Wi-Fi**: memilih Wi-Fi ruangan untuk meniru penentuan lokasi. Browser tidak bisa membaca Wi-Fi yang sebenarnya.

### Untuk pengelola gedung

- Ringkasan jumlah permintaan, waktu respons satpam, dan zona yang paling sering meminta bantuan.
- Tombol untuk menambah data contoh atau mengosongkan data.
- Daftar ruangan, titik QR/NFC, dan titik akses.
- Status lift, ramp, toilet aksesibel, dan pintu otomatis.

### Umum

- Bahasa Indonesia dan Inggris.
- Bisa dipasang di ponsel sebagai aplikasi web (PWA), dengan halaman khusus saat luring.
- Bisa dipakai dengan keyboard, ada tautan lewati ke konten, ukuran tombol minimal 44 px, dan kontras warna diuji otomatis.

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
