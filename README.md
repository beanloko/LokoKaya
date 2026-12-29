# LokoKaya

Pengurus bajet bulanan dengan rekod perbelanjaan, komitmen berulang, pendapatan, penapisan status bayaran, cadangan keutamaan, eksport CSV dan OCR resit.

## Cara jalankan

Klon atau muat turun repositori ini. Pasang Node.js 20+ dan Python 3. Jalankan di folder projek:

```sh
npm install
npm run setup
```

Langkah ini menyediakan aset OCR/PDF daripada pakej versi tetap. Selepas itu, jalankan:

```sh
python -m http.server 8765 --bind 127.0.0.1
```

Buka http://127.0.0.1:8765/. Untuk Windows, boleh gunakan `py -3`; untuk macOS/Linux, `python3` jika perlu. Jalankan melalui HTTP, bukan membuka index.html sebagai fail terus, supaya OCR/PDF berfungsi.

## Privasi dan data

Versi awam ini bermula dengan senarai kosong. Isi rekod sendiri atau pulihkan sandaran JSON melalui aplikasi. Tandakan perbelanjaan sebagai komitmen wajib berulang untuk dibawa ke bulan baharu. Data dan resit disimpan pada pelayar peranti pengguna; jangan muat naik sandaran atau resit peribadi ke repositori ini. Sandaran JSON tidak merangkumi fail resit asal.

OCR berjalan dalam pelayar dengan Tesseract.js dan PDF.js. Semak segala bacaan resit sebelum mengesahkan penyimpanan. Cadangan bayaran ialah alat perancangan, bukan arahan pembayaran; jika ansuran tidak mampu dibayar, berbincang dengan penerima atau bank.

## Struktur

- `index.html`, `style.css`: antara muka
- `app.js`: rekod, pendapatan, penapis dan pengurusan resit
- `core.js`, `finance.js`: pengiraan
- `data.js`: pemula data kosong
- `receipt.js`, `scripts/setup-vendor.mjs`: pengecaman resit setempat dan pemasangan aset vendor
