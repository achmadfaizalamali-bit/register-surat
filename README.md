# register-surat
untuk regitrasi surat BKPP
Salin kode baru lewat tombol Salin kode.gs (atau dari file Code.gs), tempel ke Apps Script, lalu Deploy → Manage deployments → Edit → New version → Deploy. Unggah juga index.html yang baru ke GitHub.
Kalau sheet Users Anda sudah berisi akun admin dengan sandi 123456 dari versi sebelumnya, sandi itu pernah ada di kode yang bisa dibaca publik. Segera ganti sandinya lewat Profil. Cara yang lebih bersih adalah menghapus sheet Users, lalu menjalankan Pengaturan awal dari awal. Dengan cara kedua, akun bidang yang sudah dibuat ikut hilang, tetapi data surat tetap aman

Cara membuat SETUP_KEY

Buka editor Apps Script proyek Anda (Extensions → Apps Script dari Google Sheet).
Klik ikon roda gigi Project Settings di menu kiri.
Gulir ke bagian Script Properties, lalu klik Edit script properties → Add script property.
Pada kolom Property ketik SETUP_KEY persis seperti itu (huruf besar semua). Pada kolom Value isi kode rahasia pilihan Anda, misalnya kunci-saya-2026.
Klik Save script properties.

Setelah itu tidak perlu deploy ulang. Kembali ke aplikasi, muat ulang halaman, lalu isi formulir Pengaturan awal:

Kode setup: isi dengan nilai yang tadi Anda simpan.
Username, nama, dan sandi: isi sesuai keinginan Anda. Sandi minimal 8 karakter.

username = admin
password = 123456
