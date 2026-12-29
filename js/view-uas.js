/* Hitung mundur UAS: banner pengingat, daftar urutan belajar, dan ekspor kalender (.ics). */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, fmt = NU.fmt, C = NU.calc, store = NU.store, S = store.state;

  function parseDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function daysLeft(s) {
    var d = parseDate(s);
    return d ? Math.round((d - today()) / 86400000) : null;
  }
  function pretty(s) {
    var d = parseDate(s);
    return d ? d.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  }
  function chipText(n) { return n === 0 ? 'Hari ini' : n > 0 ? 'H-' + n : 'Lewat ' + (-n) + ' hari'; }

  /* Butuh nilai UAS berapa untuk target (dipakai di daftar dan banner) */
  function need(c) {
    var ev = C.evaluate(c.rows, C.minOf(S.scale, c.target), S.rounding);
    if (ev.mode === 'ok') return { n: C.ceil1(ev.needed), label: C.statusOf(ev.needed).label, hard: ev.needed > 85, text: 'butuh UAS ' + fmt(C.ceil1(ev.needed)) };
    if (ev.mode === 'safe') return { n: 0, label: 'Sudah pasti', hard: false, text: 'target sudah pasti tercapai' };
    if (ev.mode === 'final') return { n: 0, label: 'Selesai', hard: false, text: ev.passed ? 'target tercapai' : 'target belum tercapai' };
    if (ev.mode === 'blocked') return { n: 120, label: 'Terhalang', hard: true, text: 'terhalang syarat minimal' };
    if (ev.mode === 'impossible') return { n: 120, label: 'Mustahil', hard: true, text: 'target tidak mungkin dicapai' };
    return { n: 0, label: '', hard: false, text: 'data belum lengkap' };
  }

  /* Ujian yang belum lewat di semester aktif, urut: terdekat dan tersulit lebih dulu */
  function upcoming() {
    var list = [];
    S.courses.forEach(function (c) {
      var d = daysLeft(c.uasDate);
      if (d === null || d < 0) return;
      var nd = need(c);
      list.push({ c: c, days: d, nd: nd, score: (nd.n + 20) / (d + 1) });
    });
    list.sort(function (a, b) { return b.score - a.score; });
    return list;
  }

  /* ---------- banner ---------- */
  function renderBanner() {
    var box = $('remind');
    var best = null;
    store.semesters().forEach(function (sem) {
      sem.courses.forEach(function (c) {
        var d = daysLeft(c.uasDate);
        if (d !== null && d >= 0 && d <= 14 && (!best || d < best.d)) best = { c: c, d: d, sem: sem };
      });
    });
    if (!best) { box.hidden = true; return; }
    var nd = best.sem.id === S.semId ? ' · ' + need(best.c).text : '';
    box.textContent = 'UAS ' + (best.c.name || 'Tanpa nama') + ' ' + chipText(best.d) + ' (' + pretty(best.c.uasDate) + ')' + nd;
    box.className = 'remind' + (best.d <= 3 ? ' urgent' : '');
    box.hidden = false;
  }

  /* ---------- kalender (.ics) ---------- */
  function icsEscape(t) { return String(t).replace(/[\\;,]/g, function (m) { return '\\' + m; }).replace(/\r?\n/g, '\\n'); }
  function compact(s) { return s.replace(/-/g, ''); }
  function nextDay(s) {
    var d = parseDate(s); d.setDate(d.getDate() + 1);
    return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  }
  function alarm(trigger, text) {
    return ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsEscape(text), 'TRIGGER:' + trigger, 'END:VALARM'];
  }
  function icsFor(list) {
    var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    var out = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kalkulator Nilai UAS//ID', 'CALSCALE:GREGORIAN'];
    list.forEach(function (c, i) {
      var name = c.name || 'Tanpa nama';
      out.push('BEGIN:VEVENT', 'UID:uas-' + stamp + '-' + i + '@kalkulator-nilai-uas',
        'DTSTAMP:' + stamp, 'DTSTART;VALUE=DATE:' + compact(c.uasDate), 'DTEND;VALUE=DATE:' + nextDay(c.uasDate),
        'SUMMARY:' + icsEscape('UAS ' + name));
      out = out.concat(alarm('-P6DT15H', 'UAS ' + name + ' 7 hari lagi'), alarm('-P2DT15H', 'UAS ' + name + ' 3 hari lagi'), alarm('-PT15H', 'UAS ' + name + ' besok'));
      out.push('END:VEVENT');
    });
    out.push('END:VCALENDAR');
    return out.join('\r\n') + '\r\n';
  }
  function download(name, text) {
    var url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
    var a = h('a', { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  function slug(t) { return String(t || 'uas').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'uas'; }

  /* ---------- daftar di halaman Mata kuliah ---------- */
  function render() {
    var box = $('uas-list'), list = upcoming(), all = $('uas-ics-all');
    box.textContent = '';
    list.forEach(function (x, i) {
      box.appendChild(h('li', { class: 'uas-item' + (x.days <= 3 ? ' urgent' : '') }, [
        h('span', { class: 'uas-chip', text: chipText(x.days) }),
        h('div', { class: 'uas-main' }, [
          h('div', { class: 'uas-t' }, [h('b', { text: (i + 1) + '. ' + (x.c.name || 'Tanpa nama') }), x.nd.hard ? h('span', { class: 'flag', text: 'perlu persiapan lebih' }) : null]),
          h('div', { class: 'sub', text: pretty(x.c.uasDate) + ' · ' + x.nd.text })
        ]),
        h('button', { type: 'button', class: 'btn ghost', text: 'Kalender', 'aria-label': 'Simpan UAS ' + x.c.name + ' ke kalender', onclick: function () { download('uas-' + slug(x.c.name) + '.ics', icsFor([x.c])); } })
      ]));
    });
    all.hidden = list.length < 2;
    var noDate = S.courses.filter(function (c) { return !c.uasDate; }).length;
    var past = S.courses.filter(function (c) { var d = daysLeft(c.uasDate); return d !== null && d < 0; }).length;
    $('uas-hint').textContent = !list.length
      ? 'Belum ada UAS yang akan datang di semester ini. Isi kolom "Tanggal UAS" di halaman Kalkulator.'
      : (noDate ? noDate + ' mata kuliah belum punya tanggal UAS. ' : '') + (past ? past + ' UAS sudah lewat. ' : '') + 'Tombol Kalender mengunduh file pengingat (H-7, H-3, dan H-1) yang bisa dibuka di Google Kalender atau kalender HP.';
  }

  function init() {
    $('uas-ics-all').addEventListener('click', function () {
      var cs = upcoming().map(function (x) { return x.c; });
      if (cs.length) download('uas-semua.ics', icsFor(cs));
    });
  }

  NU.viewUas = { init: init, render: render, renderBanner: renderBanner, _t: { daysLeft: daysLeft, icsFor: icsFor } };
})();
