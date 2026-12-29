/*
 * Akun dan sinkronisasi cloud (Supabase). Opsional: tanpa isi di js/config.js,
 * modul ini diam dan aplikasi berjalan lokal seperti biasa.
 *
 * Alur sinkronisasi saat masuk:
 *   cloud kosong                       -> kirim data perangkat
 *   data sama                          -> selesai
 *   perangkat masih contoh / tak berubah sejak sinkron terakhir -> ambil data cloud
 *   cloud tak berubah sejak sinkron terakhir                   -> kirim data perangkat
 *   selebihnya (dua-duanya berubah)    -> tanya pengguna
 */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, C = NU.calc, store = NU.store, S = store.state;
  var cfg = NU.config || {};
  var SYNC_KEY = 'kalkulator-nilai-uas:sync';
  var PUSH_DELAY = 1500;

  var sb = null, user = null, paused = false, importing = false, timer = null, lastJson = null;

  /* ---------- penyimpanan status sinkron terakhir ---------- */
  function readSync() {
    try { var d = JSON.parse(localStorage.getItem(SYNC_KEY)); return d && d.uid === (user && user.id) ? d : null; }
    catch (e) { return null; }
  }
  function writeSync(json) {
    lastJson = json;
    try { localStorage.setItem(SYNC_KEY, JSON.stringify({ uid: user.id, json: json })); } catch (e) { /* abaikan */ }
  }

  /* ---------- tampilan ---------- */
  function setStatus(text, isErr) {
    var a = $('akun-status'), n = $('cloud-note');
    a.textContent = text;
    a.className = 'sub' + (isErr ? ' warn' : '');
    n.textContent = text ? 'Cloud: ' + text : '';
    n.hidden = !user || !text;
  }
  function msg(id, text, isErr) {
    var el = $(id);
    el.textContent = text || '';
    el.className = 'note' + (isErr ? ' warn' : '');
  }
  function renderAkun() {
    $('akun-btn').textContent = user ? 'Akun' : 'Masuk';
    $('akun-guest').hidden = !!user;
    $('akun-user').hidden = !user;
    $('akun-email').textContent = user ? (user.email || '') : '';
  }
  function friendly(err) {
    var m = String((err && err.message) || '').toLowerCase();
    if (m.indexOf('invalid login') !== -1) return 'Email atau kata sandi salah.';
    if (m.indexOf('already registered') !== -1) return 'Email ini sudah terdaftar. Silakan masuk.';
    if (m.indexOf('at least') !== -1 || m.indexOf('weak') !== -1) return 'Kata sandi minimal 6 karakter.';
    if (m.indexOf('not confirmed') !== -1) return 'Email belum dikonfirmasi. Cek kotak masukmu.';
    if (m.indexOf('valid email') !== -1 || m.indexOf('invalid email') !== -1) return 'Format email tidak valid.';
    if (m.indexOf('rate limit') !== -1) return 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.';
    return 'Gagal. Coba lagi.';
  }

  /* ---------- sinkronisasi ---------- */
  /* Terjemahkan galat Supabase ke petunjuk yang bisa ditindaklanjuti */
  function explain(err) {
    var code = String((err && err.code) || ''), m = String((err && err.message) || '');
    var l = m.toLowerCase();
    if (code === '42P01' || code === 'PGRST205' || l.indexOf('does not exist') !== -1 || l.indexOf('schema cache') !== -1)
      return 'Tabel belum dibuat di Supabase. Jalankan supabase.sql di SQL Editor.';
    if (code === '42501' || l.indexOf('permission denied') !== -1 || l.indexOf('row-level security') !== -1 || l.indexOf('row level security') !== -1)
      return 'Izin akses belum diberikan. Jalankan ulang supabase.sql (bagian izin akses).';
    if (l.indexOf('invalid api key') !== -1 || l.indexOf('apikey') !== -1)
      return 'Kunci API di js/config.js tidak valid. Pakai kunci publishable/anon, bukan secret.';
    if (l.indexOf('jwt') !== -1) return 'Sesi login habis. Keluar lalu masuk lagi.';
    if (l.indexOf('failed to fetch') !== -1 || l.indexOf('networkerror') !== -1 || l.indexOf('network') !== -1)
      return 'Tidak bisa terhubung ke Supabase. Cek koneksi dan Project URL di js/config.js.';
    return m ? 'Galat Supabase: ' + m : 'Terjadi galat tak dikenal.';
  }
  function fail(err) {
    setStatus('Gagal menyinkronkan. ' + explain(err) + ' Data tetap aman di perangkat ini.', true);
  }

  function push() {
    if (!user) return Promise.resolve();
    clearTimeout(timer);
    var data = store.exportData(), json = NU.canon(data);
    setStatus('Menyimpan…');
    return sb.from('user_data')
      .upsert({ user_id: user.id, data: data, updated_at: new Date().toISOString() })
      .then(function (res) {
        if (res.error) throw res.error;
        writeSync(json);
        setStatus('Tersinkron');
      }).catch(fail);
  }

  function schedulePush() {
    if (!user || paused || importing) return;
    if (NU.canon(store.exportData()) === lastJson) return; /* tidak ada perubahan data (mis. hanya pindah menu) */
    clearTimeout(timer);
    setStatus('Perubahan belum disimpan…');
    timer = setTimeout(push, PUSH_DELAY);
  }

  function takeRemote(remote) {
    importing = true;
    var ok = store.importData(remote);
    importing = false;
    if (!ok) { setStatus('Data di cloud tidak bisa dibaca.', true); return; }
    writeSync(NU.canon(remote));
    setStatus('Tersinkron');
    if (NU.app) NU.app.refresh(true);
  }

  function closeConflict() { $('akun-conflict').hidden = true; paused = false; }

  function askConflict(remote) {
    paused = true;
    function count(d) {
      if (Array.isArray(d.semesters)) return d.semesters.reduce(function (n, x) { return n + (Array.isArray(x.courses) ? x.courses.length : 0); }, 0);
      return Array.isArray(d.courses) ? d.courses.length : 0;
    }
    var cloudN = count(remote), localN = count(store.exportData());
    $('conflict-text').textContent = 'Data di cloud (' + cloudN + ' mata kuliah) berbeda dengan data di perangkat ini (' +
      localN + ' mata kuliah). Pilih yang dipakai. Yang tidak dipilih akan tertimpa.';
    $('akun-conflict').hidden = false;
    setStatus('Perlu keputusan: data berbeda', true);
    $('use-cloud').onclick = function () { closeConflict(); takeRemote(remote); };
    $('use-local').onclick = function () { closeConflict(); push(); };
    var dlg = $('akun');
    if (!dlg.open) dlg.showModal();
  }

  function syncNow() {
    if (!user) return Promise.resolve();
    setStatus('Menyinkronkan…');
    return sb.from('user_data').select('data').eq('user_id', user.id).maybeSingle().then(function (res) {
      if (res.error) throw res.error;
      if (!res.data) return push();
      var remote = res.data.data, rj = NU.canon(remote), local = NU.canon(store.exportData());
      if (rj === local) { writeSync(local); setStatus('Tersinkron'); return; }
      var last = readSync();
      if (store.isPristine() || (last && last.json === local)) return takeRemote(remote);
      if (last && last.json === rj) return push();
      askConflict(remote);
    }).catch(fail);
  }

  /* ---------- akun ---------- */
  function setUser(u) {
    var same = (u && u.id) === (user && user.id);
    user = u || null;
    renderAkun();
    store.afterSave = user ? schedulePush : null;
    if (!user) { clearTimeout(timer); lastJson = null; setStatus(''); return; }
    if (!same) syncNow();
  }

  function authDo(kind) {
    var email = $('akun-mail').value.trim(), password = $('akun-pass').value;
    if (!email || !password) { msg('akun-msg', 'Isi email dan kata sandi.', true); return; }
    msg('akun-msg', 'Memproses…');
    var p = kind === 'up' ? sb.auth.signUp({ email: email, password: password })
                          : sb.auth.signInWithPassword({ email: email, password: password });
    p.then(function (res) {
      if (res.error) { msg('akun-msg', friendly(res.error), true); return; }
      if (kind === 'up' && !(res.data && res.data.session)) {
        msg('akun-msg', 'Pendaftaran berhasil. Cek email untuk konfirmasi, lalu masuk.', false);
        return;
      }
      $('akun-pass').value = '';
      msg('akun-msg', '');
    }).catch(function () { msg('akun-msg', 'Tidak bisa terhubung. Cek koneksi internetmu.', true); });
  }

  /* ---------- link bagikan ---------- */
  function randomId() {
    var a = new Uint8Array(12);
    crypto.getRandomValues(a);
    return Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
  }
  function snapshot() {
    var res = C.ips(S.courses, S.scale, S.rounding);
    return {
      v: 1, date: new Date().toISOString(), totalSks: res.totalSks,
      ips: { target: res.ipsTarget, max: res.ipsMax, min: res.ipsMin },
      items: res.items.map(function (it) {
        return { name: it.course.name || 'Tanpa nama', sks: it.sks, target: it.target, pts: it.pts, minL: it.minLetter, maxL: it.maxLetter };
      })
    };
  }
  function makeShare() {
    var snap = snapshot();
    if (!snap.items.length) { msg('share-msg', 'Belum ada mata kuliah yang bisa dihitung. Isi SKS dan perbaiki bobot dulu.', true); return; }
    var id = randomId();
    msg('share-msg', 'Membuat link…');
    sb.from('shares').insert({ id: id, owner: user.id, data: snap }).then(function (res) {
      if (res.error) { msg('share-msg', 'Gagal membuat link. ' + explain(res.error), true); return; }
      $('share-url').value = location.href.split(/[?#]/)[0] + '?s=' + id;
      $('share-out').hidden = false;
      msg('share-msg', 'Link dibuat. Isinya ringkasan saat ini; buat link baru kalau datamu berubah.');
    }).catch(function () { msg('share-msg', 'Tidak bisa terhubung. Cek koneksi internetmu.', true); });
  }
  function copyShare() {
    var inp = $('share-url');
    inp.select();
    function done() { msg('share-msg', 'Link disalin.'); }
    function legacy() { try { document.execCommand('copy'); } catch (e) { /* abaikan */ } done(); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(inp.value).then(done, legacy);
    else legacy();
  }
  function revokeShares() {
    sb.from('shares').delete().eq('owner', user.id).then(function (res) {
      if (res.error) { msg('share-msg', 'Gagal mencabut link. ' + explain(res.error), true); return; }
      $('share-out').hidden = true;
      msg('share-msg', 'Semua link bagikan sudah dicabut.');
    }).catch(function () { msg('share-msg', 'Tidak bisa terhubung. Cek koneksi internetmu.', true); });
  }

  /* ---------- mulai ---------- */
  function init(shareMode) {
    if (!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase && window.supabase.createClient)) return;
    sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
    if (shareMode) return; /* tampilan link bagikan tidak butuh login */

    var dlg = $('akun');
    $('akun-btn').hidden = false;
    $('akun-btn').addEventListener('click', function () { if (!dlg.open) dlg.showModal(); });
    $('akun-close').addEventListener('click', function () { dlg.close(); });
    $('akun-form').addEventListener('submit', function (e) { e.preventDefault(); authDo('in'); });
    $('pw-toggle').addEventListener('click', function () {
      var inp = $('akun-pass'), show = inp.type === 'password', b = $('pw-toggle');
      inp.type = show ? 'text' : 'password';
      b.setAttribute('aria-pressed', show ? 'true' : 'false');
      b.setAttribute('aria-label', show ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi');
    });
    $('akun-up').addEventListener('click', function () { authDo('up'); });
    $('akun-out').addEventListener('click', function () { sb.auth.signOut(); dlg.close(); });
    $('sync-now').addEventListener('click', function () { closeConflict(); syncNow(); });
    $('share-make').addEventListener('click', makeShare);
    $('share-copy').addEventListener('click', copyShare);
    NU.twoStep($('share-revoke'), 'Yakin? Klik lagi', revokeShares);

    /* Jangan memanggil Supabase di dalam callback ini secara langsung (bisa macet), jadi ditunda */
    sb.auth.onAuthStateChange(function (event, session) {
      setTimeout(function () { setUser(session ? session.user : null); }, 0);
    });
  }

  NU.cloud = { init: init, enabled: function () { return !!sb; }, client: function () { return sb; } };
})();
