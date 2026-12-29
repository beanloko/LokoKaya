# LokoKaya

Pengurus bajet bulanan dengan rekod perbelanjaan, komitmen berulang, pendapatan, penapisan status bayaran, cadangan keutamaan, eksport CSV dan OCR resit.

## Cara jalankan

Klon atau muat turun repositori ini. Aset OCR dan PDF yang diperlukan disertakan dalam `vendor/` supaya GitHub Pages boleh menggunakannya terus. Untuk menjana semula aset daripada pakej asal, pasang Node.js 20+ dan jalankan di folder projek:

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

Repositori ini mengandungi kod awam sahaja. Paparan rekod memerlukan Google Login dan pengesahan akses daripada peraturan Firestore di pelayan. Hanya akaun Google pemilik yang disahkan dibenarkan. Jangan letakkan data, e-mel pemilik atau fail resit dalam kod GitHub.

## Storan Google Drive (kemas kini)

Sebelum deploy, aktifkan Google Drive API pada projek Google Cloud Firebase yang sama. Gunakan Google Auth Platform untuk menyemak skop `https://www.googleapis.com/auth/drive.file` serta akaun ujian/pemilik jika aplikasi OAuth masih dalam mod Testing. Jangan minta skop akses kepada keseluruhan Google Drive. Pastikan domain GitHub Pages masih dibenarkan dalam Firebase Authentication.

Selepas log masuk, pengguna memberi kebenaran Google Drive. Aplikasi memeriksa akaun Drive dengan akaun Firebase pemilik, kemudian membuat folder peribadi `LokoKaya`. Fail `rekod-lokokaya.json` mengandungi rekod semua bulan, pendapatan, komitmen, status bayaran, tarikh dan nombor rujukan. Fail resit baharu disimpan di `LokoKaya/Resit/YYYY-MM/`. Tiada perkongsian fail awam dibuat.

Jika fail rekod Drive belum ada, data lama yang boleh dibaca daripada Firestore (atau import rekod pelayar lama jika berkenaan) dipindahkan. Firestore tidak ditulis ganti atau dipadam oleh versi ini. Fail resit lama yang masih tersedia dalam IndexedDB pelayar asal disalin ke Drive; fail asal yang tidak tersedia memerlukan peranti asal. Sandaran JSON tidak merangkumi fail resit asal. Jangan padam atau ubah secara manual fail rekod Drive semasa aplikasi dibuka.

Aplikasi memerlukan internet. Token Drive hanya berada dalam memori sesi dan mungkin tamat; sambung semula dengan akaun Google yang sama untuk menyimpan perubahan tertunda. Aplikasi membaca semula kandungan JSON sebelum dan selepas menulis untuk mengesan konflik perubahan kandungan, tetapi Google Drive bukan pangkalan data transaksi. Elakkan mengedit dari dua peranti pada masa yang sama. Eksport sandaran jika ada kegagalan penyegerakan sebelum menutup aplikasi. Had set rekod ialah 20 MB; resit hingga 12 MB. Simpanan automatik berjalan semasa aplikasi terbuka dan talian tersedia. Tiada bil Firebase berbayar ditambahkan.

OCR berjalan dalam pelayar dengan Tesseract.js dan PDF.js. Fail WASM, model Latin/Inggeris, worker dan lesen disertakan dalam `vendor/`; pemprosesan medan menyokong label Bahasa Melayu dan Inggeris. Gambar perlu jelas dan PDF yang dilindungi kata laluan mungkin tidak dapat dibaca. Semak segala bacaan resit sebelum mengesahkan penyimpanan. Cadangan bayaran ialah alat perancangan, bukan arahan pembayaran; jika ansuran tidak mampu dibayar, berbincang dengan penerima atau bank.

## Struktur

- `index.html`, `style.css`: antara muka dan skrin log masuk
- `auth.js`: Google Login, pengesahan pemilik dan migrasi Firestore/penyegerakan Drive
- `drive.js`: API Google Drive, folder, rekod dan fail resit
- `app.js`: rekod, pendapatan, penapis dan pengurusan resit
- `core.js`, `finance.js`: pengiraan
- `data.js`: pemula data kosong
- `receipt.js`, `scripts/setup-vendor.mjs`: pengecaman resit setempat dan pemasangan aset vendor

## Ujian setempat

Jalankan `node tests/drive.test.mjs` untuk ujian Drive menggunakan API olok-olok; pengesahan OAuth sebenar dan Drive API mesti diuji sebelum deploy.

Ujian pelayar OCR: buka `tests/ocr-browser.html` pada pelayan HTTP yang sama. Ujian menggunakan resit rekaan sahaja dan tidak mengakses Google Drive atau Firebase.

## Laporan bayaran dan baki tertunggak

- Pilih bulan, klik **Laporan bayaran** untuk melihat peruntukan, bayaran, baki sebenar, serta tunggakan dibawa masuk/keluar. Klik **Cetak / Simpan PDF** dan pilih destinasi Simpan sebagai PDF dalam dialog cetak pelayar.
- Apabila bulan berikut dicipta, baki belum lunas dibawa dengan pautan kepada rekod asal. Komitmen wajib bulan baharu merupakan bil berasingan. Bayaran dan resit asal tidak disalin.
- Pembayaran atau pembetulan bulan terdahulu mengira semula baki bulan berikutnya; rekod dengan bayaran, resit atau catatan sejarah kekal. Bulan lama menunjukkan baki penutup bulan tersebut, bukan baki hari ini.
- Jika rekod lama pernah disalin secara manual atau menggunakan fungsi salin terdahulu, aplikasi tidak meneka sama ada rekod tersebut bil baharu atau hutang yang sama. Semak rekod lama sebelum menyatukan mana-mana pendua.
- Ujian kiraan: `node --test tests/carry.test.cjs tests/drive.test.mjs`. Halaman `tests/ledger-browser.html` menggunakan data rekaan untuk menguji laporan dan mod cetak tanpa mengakses Google Drive.
