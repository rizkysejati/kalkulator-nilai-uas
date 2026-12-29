/* Isi komponen nilai dari foto atau PDF silabus lewat /api/silabus. Hasil ditinjau dulu sebelum dipakai. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, fmt = NU.fmt, store = NU.store, S = store.state;
  var MAX_PDF = 3 * 1024 * 1024, busy = false, pending = null;

  var ERR = {
    'belum-diatur': 'Fitur AI belum diaktifkan di server. Isi GEMINI_API_KEY di pengaturan Vercel, lalu deploy ulang.',
    'terlalu-sering': 'Terlalu sering. Tunggu beberapa menit lalu coba lagi.',
    'kuota': 'Kuota gratis AI hari ini habis. Coba lagi besok.',
    'kunci': 'Kunci Gemini di server tidak valid. Periksa GEMINI_API_KEY di Vercel.',
    'model': 'Model AI tidak tersedia. Atur GEMINI_MODEL di Vercel dengan nama model yang aktif.',
    'besar': 'Berkasnya terlalu besar. Foto saja bagian tabel penilaian.',
    'berkas': 'Jenis berkas tidak didukung. Pakai foto (JPG, PNG, WebP) atau PDF.',
    'kosong': 'Bobot penilaian tidak ditemukan. Coba foto bagian tabel penilaiannya saja, dengan tulisan yang jelas.'
  };

  function msg(text, isErr) {
    var el = $('syl-msg');
    el.textContent = text || '';
    el.className = 'note' + (isErr ? ' warn' : '');
    el.hidden = !text;
  }
  function course() {
    for (var i = 0; i < S.courses.length; i++) if (S.courses[i].id === S.activeId) return S.courses[i];
    return S.courses[0];
  }

  function readB64(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(String(r.result).split(',')[1] || ''); };
      r.onerror = no;
      r.readAsDataURL(blob);
    });
  }

  /* Foto dikecilkan dulu (maks 1600 px) supaya muat batas unggah dan cepat dikirim */
  function shrinkImage(file) {
    return createImageBitmap(file, { imageOrientation: 'from-image' }).then(function (bmp) {
      var k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      var cv = document.createElement('canvas');
      cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
      return { mime: 'image/jpeg', data: cv.toDataURL('image/jpeg', 0.82).split(',')[1] };
    });
  }

  function prepare(file) {
    if (file.type === 'application/pdf') {
      if (file.size > MAX_PDF) return Promise.reject(new Error('besar'));
      return readB64(file).then(function (d) { return { mime: 'application/pdf', data: d }; });
    }
    if (/^image\//.test(file.type)) return shrinkImage(file);
    return Promise.reject(new Error('berkas'));
  }

  function close() { pending = null; var b = $('syl-box'); b.hidden = true; b.textContent = ''; }

  function showResult(res) {
    pending = res;
    var total = res.components.reduce(function (a, c) { return a + c.weight; }, 0);
    var ok = Math.abs(total - 100) < 0.05;
    var box = $('syl-box');
    box.textContent = '';
    box.appendChild(h('div', { class: 'head', style: 'margin-bottom:8px' }, [h('h3', { class: 'dlg-h3', text: 'Hasil baca silabus' + (res.course ? ': ' + res.course : '') })]));
    var list = h('ul', { class: 'syl-list' });
    res.components.forEach(function (c) {
      list.appendChild(h('li', {}, [h('span', { text: c.name }), h('b', { text: fmt(c.weight, c.weight % 1 ? 1 : 0) + '%' })]));
    });
    box.appendChild(list);
    box.appendChild(h('p', { class: 'note' + (ok ? '' : ' warn'), text: ok ? 'Total bobot 100%.' : 'Total bobot ' + fmt(total, total % 1 ? 1 : 0) + '%, bukan 100%. Periksa fotonya, atau pakai lalu sesuaikan manual.' }));
    box.appendChild(h('p', { class: 'hint', text: 'AI bisa salah membaca. Cocokkan dengan silabusmu sebelum dipakai. Nilai yang sudah kamu isi tetap dipertahankan untuk komponen yang namanya sama.' }));
    box.appendChild(h('div', { class: 'actions' }, [
      h('button', { type: 'button', class: 'btn', text: 'Pakai komponen ini', onclick: apply }),
      h('button', { type: 'button', class: 'btn ghost', text: 'Batal', onclick: close })
    ]));
    box.hidden = false;
  }

  function apply() {
    if (!pending) return;
    var c = course(), old = {};
    c.rows.forEach(function (r) { old[r.name.trim().toLowerCase()] = r; });
    c.rows = pending.components.map(function (x) {
      var o = old[x.name.toLowerCase()];
      var r = store.makeRow(x.name, x.weight, o ? o.s : null);
      if (o) { r.min = o.min; r.att = { on: o.att.on, present: o.att.present, total: o.att.total }; }
      return r;
    });
    if (!c.name.trim() && pending.course) c.name = pending.course;
    close();
    NU.viewKalkulator.build();
    msg('Komponen nilai diperbarui dari silabus. Isi nilai yang sudah keluar, lalu cek hasilnya.');
  }

  function onFile(file) {
    if (!file || busy) return;
    busy = true; msg(''); close();
    var btn = $('syl-btn'), label = btn.textContent;
    btn.disabled = true; btn.textContent = 'Membaca silabus…';
    prepare(file).then(function (p) {
      return fetch('/api/silabus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p) });
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j || {} }; });
    }).then(function (x) {
      if (x.j && Array.isArray(x.j.components) && x.j.components.length) { showResult(x.j); return; }
      if (x.status === 404 || x.status === 405) msg('Fitur AI hanya aktif di versi online (Vercel), tidak di file lokal.', true);
      else if (x.status === 413) msg(ERR.besar, true);
      else msg(ERR[x.j && x.j.error] || 'Gagal membaca silabus. Coba lagi nanti.', true);
    }).catch(function (e) {
      msg(ERR[e && e.message] || 'Tidak bisa memproses berkas ini. Coba foto atau PDF lain.', true);
    }).then(function () { busy = false; btn.disabled = false; btn.textContent = label; $('syl-file').value = ''; });
  }

  function init() {
    $('syl-btn').addEventListener('click', function () { $('syl-file').click(); });
    $('syl-file').addEventListener('change', function () { onFile(this.files && this.files[0]); });
  }

  NU.viewSilabus = { init: init };
})();
