# Bakso Run: isi yang dibaca game

| File | Isi | Status |
|---|---|---|
| `news-and-ads/running_text.json` | tulisan berjalan di menu utama | dibaca game |
| `news-and-ads/banners.json` + `news-and-ads/logos/` | iklan gambar dengan logo | belum dibaca game |
| `info/how-to-play.html` | halaman cara main | dibuka di browser |
| `info/terms.html` | halaman syarat dan ketentuan | dibuka di browser |
| `info/privacy-policy.html` | halaman kebijakan privasi, link untuk Play Console | dibuka di browser |

**Repo ini publik, semua orang bisa membacanya.** Jangan taruh password, kunci, data pribadi, atau nomor HP pengiklan yang tidak boleh umum.
Setelah game rilis, jangan ganti nama repo, folder, atau file, karena versi lama game tetap mencari alamat yang sama.

## Cara mengisi running_text.json
| Isian | Arti |
|---|---|
| `status` paling atas | `on` = running text tampil, `off` = seluruh running text mati |
| `status` di tiap news | `on` = news itu tampil, `off` = news itu saja yang mati |
| `type` | `info`, `event`, `tips`, `hello` (sapaan), `ad` (iklan) |
| `text_id` | tulisan Indonesia, wajib, maksimal 110 huruf, tanpa emoji |
| `text_en` | tulisan Inggris; kosong = memakai yang Indonesia |
| `from`, `to` | jadwal tampil, jam Jakarta (GMT+7), contoh `2027-01-07 18:00`; tanpa jam = seharian; kosong = tanpa batas |
| `link` | boleh kosong; harus diawali `https://` |

- Paling banyak 12 news tampil bersamaan.
- Salah tulis di satu news (tanggal, type, atau status) = hanya news itu yang tidak tampil.
- Salah tanda koma atau kurung = seluruh file tidak terbaca, dan game tetap memakai isi terakhir yang benar.
- Jangan menghapus file untuk mematikan; pakai `"status": "off"`.
