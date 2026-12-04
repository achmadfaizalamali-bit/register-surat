// BACKEND REGISTER SURAT KELUAR — tempel di Google Apps Script (Extensions > Apps Script) pada Google Sheet Anda.
// Deploy > New deployment > Web app > Execute as: Me > Who has access: Anyone.
const H = {
  Users: ['username', 'nama', 'role', 'bidang', 'kode_surat', 'pass', 'pertanyaan', 'jawaban'],
  Surat: ['id', 'tgl', 'kode_surat', 'urut', 'tahun', 'nomor', 'tujuan', 'perihal', 'bidang', 'pembuat', 'dibuat'],
  Config: ['k', 'v'],
  Feedback: ['id', 'waktu', 'username', 'nama', 'bidang', 'jenis', 'pesan', 'status']
};
function sh(n) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(n);
  if (!s) {
    s = ss.insertSheet(n);
    s.getRange(1, 1, s.getMaxRows(), H[n].length).setNumberFormat('@'); // semua teks: cegah "1.1" jadi angka/tanggal
    s.appendRow(H[n]);
  }
  return s;
}
function get(n) {
  const v = sh(n).getDataRange().getValues(); v.shift();
  return v.filter(r => r[0] !== '').map(r => { const o = {}; H[n].forEach((k, i) => o[k] = String(r[i])); return o; });
}
function put(n, a) {
  const s = sh(n), h = H[n];
  s.clearContents();
  if (s.getMaxRows() < a.length + 1) s.insertRowsAfter(s.getMaxRows(), a.length + 1 - s.getMaxRows()); // jangan mentok 1000 baris
  s.getRange(1, 1, a.length + 1, h.length).setNumberFormat('@');
  s.getRange(1, 1, 1, h.length).setValues([h]);
  if (a.length) s.getRange(2, 1, a.length, h.length).setValues(a.map(o => h.map(k => o[k] == null ? '' : String(o[k]))));
}
function sha(t) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t).map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
function cfg() { const c = get('Config').find(x => x.k == 'kode_dinas'); return c ? c.v : 'DINAS'; }
function pub(u) { return { username: u.username, nama: u.nama, role: u.role, bidang: u.bidang, kode_surat: u.kode_surat, adaPertanyaan: !!u.pertanyaan }; }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

// Pembatas percobaan gagal: 5x salah => terkunci 10 menit (per username)
function guard(name) {
  const c = CacheService.getScriptCache(), k = 'f:' + String(name).slice(0, 60);
  if (Number(c.get(k) || 0) >= 5) throw Error('Terlalu banyak percobaan gagal. Coba lagi 10 menit lagi.');
  return { fail() { c.put(k, String(Number(c.get(k) || 0) + 1), 600); }, ok() { c.remove(k); } };
}
const HEX = /^[0-9a-f]{64}$/;

function doGet() { return out({ ok: 'Register Surat Keluar API aktif' }); }
function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return out(handle(JSON.parse(e.postData.contents))); }
  catch (x) { return out({ error: x.message }); }
  finally { lock.releaseLock(); }
}

// Nomor urut: normal = max+1. Jika tanggal surat sudah terlewat (lebih lama dari surat terakhir), pakai nomor sisipan x.1, x.2, ...
function cmpU(a, b) { const x = a.split('.').map(Number), y = b.split('.').map(Number); return (x[0] - y[0]) || ((x[1] || 0) - (y[1] || 0)); }
// `list` sudah difilter per tahun, jadi nomor kembali ke 001 setiap ganti tahun.
function pad3(n) { return ('00' + n).slice(-3); }
function nextNo(list, tgl) {
  const mains = list.filter(x => x.urut.indexOf('.') < 0);
  const maxMain = mains.reduce((m, x) => Math.max(m, parseInt(x.urut, 10)), 0);
  const lastTgl = mains.reduce((m, x) => x.tgl > m ? x.tgl : m, '');
  if (!mains.length || tgl >= lastTgl) return pad3(maxMain + 1);
  const base = mains.filter(x => x.tgl <= tgl).reduce((m, x) => Math.max(m, parseInt(x.urut, 10)), 0);
  const maxSub = list.filter(x => x.urut.indexOf('.') > 0 && parseInt(x.urut.split('.')[0], 10) == base)
    .reduce((m, x) => Math.max(m, parseInt(x.urut.split('.')[1], 10)), 0);
  return pad3(base) + '.' + (maxSub + 1);
}

function handle(q) {
  if (!get('Config').length) put('Config', [{ k: 'kode_dinas', v: 'DINAS' }]);
  sh('Surat');
  const users = get('Users');

  // --- pengaturan awal: hanya bila belum ada akun, wajib kode SETUP_KEY (Script Properties) ---
  if (q.action == 'status') return { setup: users.length == 0 };
  if (q.action == 'setup') {
    if (users.length) throw Error('Pengaturan awal sudah dilakukan');
    const key = PropertiesService.getScriptProperties().getProperty('SETUP_KEY');
    if (!key) throw Error('SETUP_KEY belum dibuat di Script Properties Apps Script');
    const gd = guard('setup');
    if (String(q.key) !== key) { gd.fail(); throw Error('Kode setup salah'); }
    const name = String(q.name || '').trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(name) || !HEX.test(String(q.pass))) throw Error('Username 3-30 karakter (huruf kecil/angka) dan sandi wajib diisi');
    const pt = String(q.pt || '').trim().slice(0, 200);
    if (pt.length < 5 || !HEX.test(String(q.ja))) throw Error('Pertanyaan dan jawaban pemulihan wajib diisi');
    put('Users', [{ username: name, nama: String(q.nama || 'Super Admin').slice(0, 60), role: 'super', bidang: 'Super Admin', kode_surat: '', pass: q.pass, pertanyaan: pt, jawaban: q.ja }]);
    gd.ok(); return { ok: 1 };
  }

  // --- lupa sandi (tanpa login) ---
  if (q.action == 'question') {
    const u = users.find(x => x.username == q.u);
    if (!u || !u.pertanyaan) throw Error('Akun tidak ditemukan atau belum memiliki pertanyaan pemulihan. Hubungi super admin.');
    return { pertanyaan: u.pertanyaan };
  }
  if (q.action == 'reset') {
    const gd = guard('r:' + q.u), u = users.find(x => x.username == q.u);
    if (!u || !u.jawaban || u.jawaban != q.a) { gd.fail(); throw Error('Jawaban salah'); }
    if (!HEX.test(String(q.np))) throw Error('Sandi baru tidak valid');
    gd.ok(); u.pass = q.np; put('Users', users); return { ok: 1 };
  }

  // --- semua aksi lain wajib login ---
  const gd = guard('l:' + q.u), me = users.find(x => x.username == q.u && x.pass == q.p);
  if (!me) { gd.fail(); throw Error('Username atau sandi salah'); }
  gd.ok();
  const sup = me.role == 'super';
  const need = () => { if (!sup) throw Error('Hanya super admin'); };

  switch (q.action) {
    case 'list':
      return { me: pub(me), surat: get('Surat'), users: sup ? users.map(pub) : [], kode_dinas: cfg(), fb: get('Feedback').filter(f => sup || f.username == me.username) };

    case 'add': {
      const s = q.s, all = get('Surat');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(s.tgl) || !s.perihal || !s.tujuan) throw Error('Data belum lengkap');
      const yr = s.tgl.slice(0, 4), kode = String(s.kode_surat || '').trim();
      if (!/^[A-Za-z0-9.\-]{1,30}$/.test(kode)) throw Error('Kode surat wajib diisi (huruf, angka, titik, atau tanda hubung)');
      const urut = nextNo(all.filter(x => x.tahun == yr), s.tgl);
      const nomor = [kode, urut, cfg(), yr].join('/');
      all.push({ id: Utilities.getUuid().slice(0, 8), tgl: s.tgl, kode_surat: kode, urut, tahun: yr, nomor, tujuan: s.tujuan, perihal: s.perihal, bidang: me.bidang, pembuat: me.username, dibuat: new Date().toISOString() });
      put('Surat', all); return { nomor };
    }
    case 'edit': {
      const all = get('Surat'), x = all.find(r => r.id == q.id);
      if (!x || !(sup || x.pembuat == me.username)) throw Error('Tidak boleh mengubah data ini');
      const s = q.s, kode = String(s.kode_surat || x.kode_surat).trim();
      if (!/^[A-Za-z0-9.\-]{1,30}$/.test(kode)) throw Error('Kode surat wajib diisi (huruf, angka, titik, atau tanda hubung)');
      if (!String(s.tujuan || '').trim() || !String(s.perihal || '').trim()) throw Error('Data belum lengkap');
      const tgl = /^\d{4}-\d{2}-\d{2}$/.test(s.tgl) ? s.tgl : x.tgl, yr = tgl.slice(0, 4);
      const dinas = x.nomor.split('/').slice(2, -1).join('/') || cfg();
      // ganti tahun => nomor urut dihitung ulang pada tahun baru; selain itu nomor urut tetap
      const urut = yr == x.tahun ? x.urut : nextNo(all.filter(r => r.id != x.id && r.tahun == yr), tgl);
      x.tgl = tgl; x.tahun = yr; x.kode_surat = kode; x.urut = urut; x.tujuan = s.tujuan; x.perihal = s.perihal;
      x.nomor = [kode, urut, dinas, yr].join('/');
      put('Surat', all); return { nomor: x.nomor };
    }
    case 'del': {
      const all = get('Surat'), x = all.find(r => r.id == q.id);
      if (!x || !(sup || x.pembuat == me.username)) throw Error('Tidak boleh menghapus data ini');
      put('Surat', all.filter(r => r.id != q.id)); return { ok: 1 };
    }
    case 'profile': {
      if (q.np) me.pass = q.np;
      if (q.pt && q.ja) { me.pertanyaan = q.pt; me.jawaban = q.ja; }
      put('Users', users); return { ok: 1 };
    }
    case 'saveuser': {
      need();
      const u = q.u2, name = String(u.username || '').trim().toLowerCase();
      if (!name || !u.bidang) throw Error('Username dan bidang wajib diisi');
      const ex = users.find(x => x.username == name);
      const pt = String(u.pt || '').trim().slice(0, 200), ja = String(u.ja || '');
      if (ja && !HEX.test(ja)) throw Error('Jawaban pemulihan tidak valid');
      if (ex) { ex.nama = u.nama; ex.bidang = u.bidang; if (u.pass) ex.pass = u.pass; if (pt && ja) { ex.pertanyaan = pt; ex.jawaban = ja; } }
      else {
        if (!u.pass) throw Error('Sandi wajib untuk akun baru');
        if (pt.length < 5 || !ja) throw Error('Pertanyaan dan jawaban pemulihan wajib diisi untuk akun baru');
        users.push({ username: name, nama: u.nama, role: 'bidang', bidang: u.bidang, kode_surat: '', pass: u.pass, pertanyaan: pt, jawaban: ja });
      }
      put('Users', users); return { ok: 1 };
    }
    case 'deluser': {
      need();
      const x = users.find(r => r.username == q.name);
      if (!x || x.role == 'super') throw Error('Akun tidak bisa dihapus');
      put('Users', users.filter(r => r.username != q.name)); return { ok: 1 };
    }
    case 'fbadd': {
      const pesan = String(q.pesan || '').trim().slice(0, 1000);
      if (pesan.length < 5) throw Error('Pesan terlalu pendek');
      const all = get('Feedback');
      all.push({ id: Utilities.getUuid().slice(0, 8), waktu: new Date().toISOString(), username: me.username, nama: me.nama, bidang: me.bidang, jenis: ['Saran', 'Kendala', 'Lainnya'].indexOf(q.jenis) < 0 ? 'Lainnya' : q.jenis, pesan, status: 'Baru' });
      put('Feedback', all); return { ok: 1 };
    }
    case 'fbstatus': {
      need();
      const all = get('Feedback'), f = all.find(x => x.id == q.id);
      if (!f) throw Error('Masukan tidak ditemukan');
      f.status = q.status == 'Selesai' ? 'Selesai' : 'Dibaca';
      put('Feedback', all); return { ok: 1 };
    }
    case 'fbdel': need(); put('Feedback', get('Feedback').filter(x => x.id != q.id)); return { ok: 1 };
    case 'setcfg': need(); put('Config', [{ k: 'kode_dinas', v: String(q.v).trim() }]); return { ok: 1 };
    case 'backup': need(); return { data: { versi: 1, waktu: new Date().toISOString(), Users: users, Surat: get('Surat'), Config: get('Config') } };
    case 'restore': {
      need();
      const d = q.data;
      if (!d || !Array.isArray(d.Users) || !Array.isArray(d.Surat) || !d.Users.some(x => x.role == 'super')) throw Error('File backup tidak valid');
      put('Users', d.Users); put('Surat', d.Surat); put('Config', d.Config && d.Config.length ? d.Config : [{ k: 'kode_dinas', v: 'DINAS' }]);
      return { ok: 1 };
    }
  }
  throw Error('Aksi tidak dikenal');
}
