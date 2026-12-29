/* Saran belajar AI: mengirim ringkasan angka ke /api/saran (fungsi server Vercel), menampilkan hasilnya. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, C = NU.calc, S = NU.store.state;
  var COOLDOWN = 20000, busy = false, last = 0;

  var ERR = {
    'belum-diatur': 'Fitur AI belum diaktifkan di server. Isi GEMINI_API_KEY di pengaturan Vercel, lalu deploy ulang.',
    'terlalu-sering': 'Terlalu sering meminta saran. Coba lagi beberapa menit lagi.',
    'kuota': 'Kuota gratis AI hari ini habis. Coba lagi besok.',
    'kunci': 'Kunci Gemini di server tidak valid. Periksa GEMINI_API_KEY di Vercel.',
    'model': 'Model AI tidak tersedia. Atur GEMINI_MODEL di Vercel dengan nama model yang aktif.',
    'data': 'Belum ada mata kuliah yang bisa dihitung. Isi SKS dan bobot dulu.'
  };

  function say(text, isErr) {
    var el = $('ai-msg');
    el.textContent = text || '';
    el.className = 'note' + (isErr ? ' warn' : '');
    el.hidden = !text;
  }

  function payload() {
    var res = C.ips(S.courses, S.scale, S.rounding);
    var prio = C.priority(S.courses, S.scale, S.rounding);
    return {
      items: res.items.map(function (it) {
        var e = it.ev, need = e.mode === 'ok' ? C.ceil1(e.needed) : null;
        return {
          name: it.course.name || 'Tanpa nama', sks: it.sks, target: it.target,
          known: typeof e.known === 'number' ? e.known : null,
          needed: need,
          status: e.mode === 'ok' ? C.statusOf(e.needed).label
            : e.mode === 'safe' ? 'sudah pasti'
            : e.mode === 'blocked' ? 'terhalang syarat minimal'
            : e.mode === 'final' ? 'semua nilai terisi' : 'tidak mungkin',
          todo: (e.unknownNames || []).join(', ')
        };
      }),
      ips: { target: res.ipsTarget, max: res.ipsMax, min: res.ipsMin },
      prio: prio.slice(0, 3).map(function (p) {
        return { name: p.course.name || 'Tanpa nama', from: p.from, to: p.to, gain: p.gain,
          need: p.feasible && p.ev.mode === 'ok' ? 'butuh UAS ' + C.ceil1(p.ev.needed) : (p.feasible ? '' : 'sulit dicapai') };
      })
    };
  }

  /* Teks biasa -> paragraf dan daftar. Hanya textContent, jadi aman dari isi balasan. */
  function render(text) {
    var out = $('ai-out'), list = null;
    out.textContent = '';
    text.split('\n').forEach(function (line) {
      line = line.replace(/\*\*/g, '').trim();
      if (!line) { list = null; return; }
      var m = /^[-*•]\s+(.*)$/.exec(line);
      if (m) {
        if (!list) { list = h('ul', { class: 'ai-list' }); out.appendChild(list); }
        list.appendChild(h('li', { text: m[1] }));
      } else {
        list = null;
        out.appendChild(h('p', { text: line }));
      }
    });
    out.hidden = false;
  }

  function ask() {
    if (busy) return;
    var wait = COOLDOWN - (Date.now() - last);
    if (wait > 0) { say('Tunggu ' + Math.ceil(wait / 1000) + ' detik lagi sebelum meminta saran baru.', true); return; }
    var data = payload();
    if (!data.items.length) { say(ERR.data, true); return; }

    busy = true; last = Date.now();
    var btn = $('ai-btn');
    btn.disabled = true; btn.textContent = 'Menyusun saran…';
    say('');
    fetch('/api/saran', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j }; });
      })
      .then(function (x) {
        if (x.j && typeof x.j.text === 'string') { render(x.j.text); say('Saran dibuat oleh AI berdasarkan angkamu. Anggap sebagai masukan, bukan kepastian.'); return; }
        if (x.status === 404 || x.status === 405) say('Fitur AI hanya aktif di versi online (Vercel), tidak di file lokal.', true);
        else say(ERR[x.j && x.j.error] || 'Gagal membuat saran. Coba lagi nanti.', true);
        last = x.status === 429 ? Date.now() : 0;
      })
      .catch(function () { last = 0; say('Tidak bisa terhubung. Cek koneksi internetmu.', true); })
      .then(function () { busy = false; btn.disabled = false; btn.textContent = 'Minta saran AI'; });
  }

  function init() { $('ai-btn').addEventListener('click', ask); }
  NU.ai = { init: init };
})();
