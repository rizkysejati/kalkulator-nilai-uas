/* Semester: pilihan di atas daftar mata kuliah, pengelola di Pengaturan, dan IPK + grafik di halaman IPS. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, fmt = NU.fmt, C = NU.calc, store = NU.store, S = store.state;
  var SVGNS = 'http://www.w3.org/2000/svg';

  function stats() {
    return store.semesters().map(function (sem) {
      var r = C.ips(sem.courses, S.scale, S.rounding);
      return { sem: sem, ips: r.ipsTarget, max: r.ipsMax, min: r.ipsMin, sks: r.totalSks };
    });
  }

  function goSem(id) { store.setSem(id); NU.app.refresh(true); }

  /* ---------- pilihan semester di bar mata kuliah ---------- */
  function renderSelect() {
    var sel = $('sem-select');
    sel.textContent = '';
    store.semesters().forEach(function (s) {
      sel.appendChild(h('option', { value: String(s.id), text: s.name || 'Semester' }));
    });
    sel.value = String(S.semId);
    sel.hidden = S.semesters.length < 2;
  }

  /* ---------- pengelola di Pengaturan ---------- */
  function renderManager() {
    var box = $('sem-list');
    var list = store.semesters();
    if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; /* jangan ganggu saat mengetik */
    box.textContent = '';
    list.forEach(function (s) {
      var del = h('button', { type: 'button', class: 'btn ghost', text: 'Hapus' });
      if (list.length < 2) del.disabled = true;
      else NU.twoStep(del, 'Yakin?', function () { store.removeSem(s.id); NU.app.refresh(true); });
      box.appendChild(h('div', { class: 'sem-row' + (s.id === S.semId ? ' on' : '') }, [
        h('input', {
          class: 'text-in', type: 'text', value: s.name, maxlength: '40', 'aria-label': 'Nama semester',
          oninput: function () { store.renameSem(s.id, this.value); renderSelect(); },
          onchange: function () { NU.app.refresh(); }
        }),
        h('button', { type: 'button', class: 'btn ghost', text: s.id === S.semId ? 'Dipakai' : 'Buka', disabled: s.id === S.semId, onclick: function () { goSem(s.id); } }),
        del
      ]));
    });
  }

  /* ---------- IPK, tabel, dan grafik ---------- */
  function el(name, attrs, text) {
    var n = document.createElementNS(SVGNS, name);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function chart(rows) {
    var box = $('ipk-chart');
    box.textContent = '';
    var data = rows.filter(function (r) { return r.ips !== null; });
    if (!data.length) { box.hidden = true; return; }
    box.hidden = false;
    var W = Math.max(280, data.length * 64 + 56), H = 210, L = 34, T = 18, B = 40, R = 8;
    var pw = W - L - R, ph = H - T - B;
    var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, width: W, height: H, class: 'chart-svg', 'aria-hidden': 'true' });
    [0, 1, 2, 3, 4].forEach(function (v) {
      var y = T + ph - (v / 4) * ph;
      svg.appendChild(el('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'ch-grid' }));
      svg.appendChild(el('text', { x: L - 8, y: y + 4, class: 'ch-axis', 'text-anchor': 'end' }, String(v)));
    });
    var slot = pw / data.length, bw = Math.min(34, slot * 0.55);
    data.forEach(function (r, i) {
      var cx = L + slot * i + slot / 2, bh = Math.max(2, (r.ips / 4) * ph), y = T + ph - bh;
      var g = el('g', { class: 'ch-bar' + (r.sem.id === S.semId ? ' on' : '') });
      g.appendChild(el('title', {}, (r.sem.name || 'Semester') + ': IPS ' + fmt(r.ips, 2) + ' (' + NU.fmtAuto(r.sks) + ' SKS)'));
      g.appendChild(el('path', { d: 'M' + (cx - bw / 2) + ' ' + (T + ph) + 'V' + (y + 4) + 'Q' + (cx - bw / 2) + ' ' + y + ' ' + (cx - bw / 2 + 4) + ' ' + y + 'H' + (cx + bw / 2 - 4) + 'Q' + (cx + bw / 2) + ' ' + y + ' ' + (cx + bw / 2) + ' ' + (y + 4) + 'V' + (T + ph) + 'Z' }));
      g.appendChild(el('text', { x: cx, y: y - 6, class: 'ch-val', 'text-anchor': 'middle' }, fmt(r.ips, 2)));
      var name = (r.sem.name || 'Semester'); if (name.length > 10) name = name.slice(0, 9) + '…';
      g.appendChild(el('text', { x: cx, y: H - 16, class: 'ch-cat', 'text-anchor': 'middle' }, name));
      svg.appendChild(g);
    });
    svg.appendChild(el('line', { x1: L, x2: W - R, y1: T + ph, y2: T + ph, class: 'ch-base' }));
    box.appendChild(svg);
  }

  function renderIpk() {
    var rows = stats();
    var k = C.ipk(rows.map(function (r) { return { sks: r.sks, ips: r.ips }; }));
    $('ipk-big').textContent = k.ipk === null ? '–' : fmt(k.ipk, 2);
    var counted = rows.filter(function (r) { return r.ips !== null; }).length;
    $('ipk-note').textContent = k.ipk === null ? 'Belum ada mata kuliah yang bisa dihitung.' : 'Dari ' + counted + ' semester, dibobot SKS.';
    $('ipk-sem').textContent = String(rows.length);
    $('ipk-sks').textContent = NU.fmtAuto(k.sks);
    var best = null;
    rows.forEach(function (r) { if (r.ips !== null && (best === null || r.ips > best)) best = r.ips; });
    $('ipk-best').textContent = best === null ? '–' : fmt(best, 2);

    chart(rows);
    var body = $('ipk-table');
    body.textContent = '';
    rows.forEach(function (r) {
      var tr = h('tr', { class: 'click' + (r.sem.id === S.semId ? ' on' : ''), tabindex: '0', onclick: function () { goSem(r.sem.id); } }, [
        h('td', {}, [r.sem.name || 'Semester', r.sem.id === S.semId ? h('span', { class: 'flag ok', text: 'dibuka' }) : null]),
        h('td', { class: 'r', text: NU.fmtAuto(r.sks) }),
        h('td', { class: 'r strong', text: r.ips === null ? '–' : fmt(r.ips, 2) }),
        h('td', { class: 'r', text: r.ips === null ? '–' : fmt(r.min, 2) + ' – ' + fmt(r.max, 2) })
      ]);
      tr.addEventListener('keydown', function (e) { if (e.key === 'Enter') goSem(r.sem.id); });
      body.appendChild(tr);
    });
  }

  function render() { renderSelect(); renderManager(); renderIpk(); }

  function init() {
    $('sem-select').addEventListener('change', function () { goSem(parseInt(this.value, 10)); });
    $('sem-add').addEventListener('click', function () {
      store.addSem();
      NU.app.refresh(true);
      NU.app.show('kalkulator');
    });
  }

  NU.viewSemester = { init: init, render: render };
})();
