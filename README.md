# RedDot

Simulasi dan pembanding perjalanan bergaya F1. HTML, CSS, dan JavaScript tanpa proses build.

## Menjalankan

    npm start      # http://localhost:8000
    npm test       # tes logika (Node 18+)

GPS di HP membutuhkan HTTPS (mis. GitHub Pages atau Cloudflare Pages).

## Struktur

| Folder         | Isi                                             |
| -------------- | ----------------------------------------------- |
| `js/core`      | Logika murni: jarak, penalti, format, peringkat |
| `js/data`      | Penyimpanan lokal dan layanan eksternal         |
| `js/recording` | Sumber posisi: GPS dan simulator                |
| `js/ui`        | Peta, DOM, dan perpindahan layar                |
| `js/views`     | Satu file per layar                             |

Ambang penalti dan radius titik ada di `js/config.js`.

## Cloud (opsional)

Setelah masuk dengan Google, data disinkronkan ke Firestore: rute dibagikan ke semua pengguna
yang login, hasil perjalanan pribadi. Konfigurasi ada di `js/config.js`, aturan akses di
`firestore.rules` (tempel di Firebase Console, tab Rules).

## Layanan

OpenFreeMap (peta), Photon (pencarian), OSRM FOSSGIS (garis jalan). Semuanya tanpa API key,
tanpa jaminan ketersediaan, dan untuk pemakaian wajar.