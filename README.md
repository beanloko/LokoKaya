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

Repositori ini mengandungi kod awam sahaja. Paparan rekod memerlukan Google Login dan pengesahan akses daripada peraturan Firestore di pelayan. Hanya akaun Google pemilik yang disahkan dibenarkan. Jangan letakkan data, e-mel pemilik atau fail resit dalam kod GitHub.

Rekod perbelanjaan dan metadata bayaran disimpan ke Firestore; fail resit asal kekal dalam storan pelayar pada peranti tersebut. Gunakan pelayar/peranti peribadi. Sandaran JSON tidak merangkumi fail resit asal. Eksport sandaran secara berkala; selepas mengemas kini rekod, tunggu status simpanan Firebase. Jika anda sudah mempunyai sandaran LokoKaya asal, log masuk dan pilih Pulihkan sandaran. Ini menggantikan rekod akaun semasa.

Penyegerakan memerlukan internet. Jika peranti lain mengubah rekod semasa sesi berjalan, aplikasi tidak menulis ganti secara senyap: eksport sandaran, muat semula dan semak perubahan. Had setiap set rekod ialah sekitar 850 KB. Pelan Firebase Spark digunakan tanpa mengaktifkan bil berbayar.

OCR berjalan dalam pelayar dengan Tesseract.js dan PDF.js. Semak segala bacaan resit sebelum mengesahkan penyimpanan. Cadangan bayaran ialah alat perancangan, bukan arahan pembayaran; jika ansuran tidak mampu dibayar, berbincang dengan penerima atau bank.

## Struktur

- `index.html`, `style.css`: antara muka dan skrin log masuk
- `auth.js`: Google Login, pengesahan pemilik dan penyegerakan Firestore
- `app.js`: rekod, pendapatan, penapis dan pengurusan resit
- `core.js`, `finance.js`: pengiraan
- `data.js`: pemula data kosong
- `receipt.js`, `scripts/setup-vendor.mjs`: pengecaman resit setempat dan pemasangan aset vendor
