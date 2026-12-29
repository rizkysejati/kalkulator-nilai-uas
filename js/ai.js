/* Halaman AI: saran cepat (/api/saran) dan obrolan (/api/chat). Balasan ditampilkan lewat textContent saja. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, C = NU.calc, S = NU.store.state;
  var CHAT_KEY = 'kalkulator-nilai-uas:chat';
  var ADVICE_GAP = 20000, CHAT_GAP = 2500;
  var advBusy = false, advLast = 0, chatBusy = false, chatLast = 0;
  var chat = [];

  var ERR = {
    'belum-diatur': 'Fitur AI belum diaktifkan di server. Isi GEMINI_API_KEY di pengaturan Vercel, lalu deploy ulang.',
    'terlalu-sering': 'Terlalu sering. Tunggu beberapa menit lalu coba lagi.',
    'kuota': 'Kuota gratis AI hari ini habis. Coba lagi besok.',
    'kunci': 'Kunci Gemini di server tidak valid. Periksa GEMINI_API_KEY di Vercel.',
    'model': 'Model AI tidak tersedia. Atur GEMINI_MODEL di Vercel dengan nama model yang aktif.',
    'data': 'Belum ada mata kuliah yang bisa dihitung. Isi SKS dan bobot dulu.',
    'pesan': 'Pesan tidak bisa dikirim. Coba tulis ulang.'
  };

  function note(id, text, isErr) {
    var el = $(id);
    el.textContent = text || '';
    el.className = 'note' + (isErr ? ' warn' : '');
    el.hidden = !text;
  }

  /* ---------- data yang dikirim ---------- */
  function activeCourse() {
    for (var i = 0; i < S.courses.length; i++) if (S.courses[i].id === S.activeId) return S.courses[i];
    return S.courses[0] || null;
  }
  function payload() {
    var res = C.ips(S.courses, S.scale, S.rounding);
    var prio = C.priority(S.courses, S.scale, S.rounding);
    var act = activeCourse();
    return {
      focus: act && act.name || '',
      items: res.items.map(function (it) {
        var e = it.ev;
        return {
          name: it.course.name || 'Tanpa nama', sks: it.sks, target: it.target,
          known: typeof e.known === 'number' ? e.known : null,
          needed: e.mode === 'ok' ? C.ceil1(e.needed) : null,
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

  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, j: j || {} }; }); });
  }
  function failText(x) {
    if (x.status === 404 || x.status === 405) return 'Fitur AI hanya aktif di versi online (Vercel), tidak di file lokal.';
    return ERR[x.j.error] || 'Gagal menghubungi AI. Coba lagi nanti.';
  }

  /* Teks biasa -> paragraf dan daftar */
  function fill(box, text) {
    var list = null;
    box.textContent = '';
    String(text).split('\n').forEach(function (line) {
      line = line.replace(/\*\*/g, '').trim();
      if (!line) { list = null; return; }
      var m = /^[-*•]\s+(.*)$/.exec(line);
      if (m) {
        if (!list) { list = h('ul', { class: 'ai-list' }); box.appendChild(list); }
        list.appendChild(h('li', { text: m[1] }));
      } else {
        list = null;
        box.appendChild(h('p', { text: line }));
      }
    });
  }

  /* ---------- saran cepat ---------- */
  function advice() {
    if (advBusy) return;
    var wait = ADVICE_GAP - (Date.now() - advLast);
    if (wait > 0) { note('ai-msg', 'Tunggu ' + Math.ceil(wait / 1000) + ' detik lagi sebelum meminta saran baru.', true); return; }
    var data = payload();
    if (!data.items.length) { note('ai-msg', ERR.data, true); return; }
    advBusy = true; advLast = Date.now();
    var btn = $('ai-btn');
    btn.disabled = true; btn.textContent = 'Menyusun saran…';
    note('ai-msg', '');
    post('/api/saran', data).then(function (x) {
      if (typeof x.j.text === 'string') {
        fill($('ai-out'), x.j.text); $('ai-out').hidden = false;
        note('ai-msg', 'Saran dibuat oleh AI berdasarkan angkamu. Anggap sebagai masukan, bukan kepastian.');
        return;
      }
      note('ai-msg', failText(x), true);
      advLast = x.status === 429 ? Date.now() : 0;
    }).catch(function () { advLast = 0; note('ai-msg', 'Tidak bisa terhubung. Cek koneksi internetmu.', true); })
      .then(function () { advBusy = false; btn.disabled = false; btn.textContent = 'Minta saran AI'; });
  }

  /* ---------- obrolan ---------- */
  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(CHAT_KEY));
      if (Array.isArray(d)) chat = d.filter(function (m) { return m && (m.role === 'user' || m.role === 'ai') && typeof m.text === 'string'; }).slice(-30);
    } catch (e) { chat = []; }
  }
  function save() { try { localStorage.setItem(CHAT_KEY, JSON.stringify(chat.slice(-30))); } catch (e) { /* abaikan */ } }

  var CHIPS = [
    'Mata kuliah mana yang harus kudahulukan?',
    'Realistis nggak semua target ini tercapai?',
    'Buatkan jadwal belajar 3 hari',
    'Aku mulai malas belajar, semangatin dong'
  ];

  function bubble(m) {
    var b = h('div', { class: 'msg ' + (m.role === 'user' ? 'me' : 'ai') });
    if (m.role === 'user') b.textContent = m.text; else fill(b, m.text);
    return b;
  }

  function render() {
    var n = C.ips(S.courses, S.scale, S.rounding).items.length, act = activeCourse();
    $('chat-ctx').textContent = n
      ? 'AI melihat ' + n + ' mata kuliah yang sudah bisa dihitung' + (act && act.name ? ', fokus ke ' + act.name : '') + '.'
      : 'Belum ada mata kuliah yang bisa dihitung. AI tetap bisa diajak ngobrol soal belajar.';
    var log = $('chat-log');
    log.textContent = '';
    if (!chat.length) log.appendChild(h('p', { class: 'chat-empty', text: 'Belum ada obrolan. Pilih contoh di bawah atau tulis pertanyaanmu sendiri.' }));
    chat.forEach(function (m) { log.appendChild(bubble(m)); });
    var chips = $('chat-chips');
    chips.textContent = '';
    chips.hidden = chat.length > 0;
    if (!chat.length) CHIPS.forEach(function (t) {
      chips.appendChild(h('button', { type: 'button', class: 'ai-chip', text: t, onclick: function () { send(t); } }));
    });
    $('chat-clear').hidden = !chat.length;
    log.scrollTop = log.scrollHeight;
  }

  function send(text) {
    text = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text || chatBusy) return;
    var wait = CHAT_GAP - (Date.now() - chatLast);
    if (wait > 0) { note('chat-msg', 'Pelan-pelan, tunggu sebentar.', true); return; }
    chatBusy = true; chatLast = Date.now();
    note('chat-msg', '');
    chat.push({ role: 'user', text: text.slice(0, 500) });
    save(); $('chat-in').value = ''; grow();
    render();
    var log = $('chat-log'), typing = h('div', { class: 'msg ai typing', text: 'AI sedang mengetik…' });
    log.appendChild(typing); log.scrollTop = log.scrollHeight;
    $('chat-send').disabled = true;

    post('/api/chat', { messages: chat.slice(-12), data: payload() }).then(function (x) {
      if (typeof x.j.text === 'string') { chat.push({ role: 'ai', text: x.j.text.slice(0, 2000) }); save(); render(); return; }
      typing.remove();
      note('chat-msg', failText(x), true);
      if (x.status === 429) chatLast = Date.now(); else chatLast = 0;
    }).catch(function () { typing.remove(); chatLast = 0; note('chat-msg', 'Tidak bisa terhubung. Cek koneksi internetmu.', true); })
      .then(function () { chatBusy = false; $('chat-send').disabled = false; });
  }

  function grow() {
    var t = $('chat-in');
    t.style.height = 'auto';
    t.style.height = Math.min(t.scrollHeight, 120) + 'px';
  }

  /* Tombol "Tanya AI" di Kalkulator: pindah ke halaman AI dengan pertanyaan terisi (belum terkirim) */
  function askAbout() {
    var act = activeCourse(), name = act && act.name ? act.name : 'mata kuliah ini';
    NU.app.show('ai');
    var t = $('chat-in');
    t.value = 'Bantu aku menyusun strategi belajar untuk ' + name + '. Apa yang sebaiknya kudahulukan?';
    grow(); t.focus();
  }

  function init() {
    load();
    $('ai-btn').addEventListener('click', advice);
    $('chat-form').addEventListener('submit', function (e) { e.preventDefault(); send($('chat-in').value); });
    $('chat-in').addEventListener('input', grow);
    $('chat-in').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send($('chat-in').value); }
    });
    NU.twoStep($('chat-clear'), 'Yakin? Klik lagi', function () { chat = []; save(); note('chat-msg', ''); render(); });
    $('ask-ai').addEventListener('click', askAbout);
  }

  NU.ai = { init: init, render: render };
})();
