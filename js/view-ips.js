/* Tampilan "IPS": prediksi IPS, rincian, prioritas, dan ekspor. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, fmt = NU.fmt;
  var C = NU.calc, S = NU.store.state;

  function td(text, cls) { return h('td', { class: cls || '', text: text }); }

  function renderTable(res) {
    var body = $('ips-table');
    body.textContent = '';
    res.items.forEach(function (it) {
      var name = it.course.name || 'Tanpa nama';
      var blocked = it.ev.mode === 'blocked';
      body.appendChild(h('tr', {}, [
        h('td', {}, [name, blocked ? h('span', { class: 'flag', text: 'syarat minimal belum terpenuhi' }) : null]),
        td(NU.fmtAuto(it.sks), 'r'),
        td(it.target, 'r strong'),
        td(fmt(it.pts, 1), 'r'),
        td(it.minLetter === it.maxLetter ? it.maxLetter : it.minLetter + ' – ' + it.maxLetter, 'r')
      ]));
    });
    res.excluded.forEach(function (x) {
      body.appendChild(h('tr', { class: 'muted-row' }, [
        td(x.course.name || 'Tanpa nama'), td('–', 'r'), td('–', 'r'), td('–', 'r'), td('belum dihitung', 'r')
      ]));
    });
  }

  function neededText(p) {
    var e = p.ev, names = e.unknownNames.join(' + ');
    if (p.done) return 'sudah tercapai dengan nilai sekarang';
    if (e.mode === 'safe') return 'sudah pasti tercapai';
    if (e.mode === 'ok') return 'butuh ' + names + ' ' + fmt(C.ceil1(e.needed)) + ' (' + C.statusOf(e.needed).label + ')';
    if (e.mode === 'blocked') return 'terhalang syarat minimal';
    if (e.mode === 'final') return 'tidak bisa dicapai, semua nilai sudah terisi';
    return 'tidak mungkin dicapai';
  }

  function renderPriority() {
    var list = C.priority(S.courses, S.scale, S.rounding);
    var box = $('prio');
    box.textContent = '';
    if (!list.length) {
      box.appendChild(h('li', { class: 'sub', text: 'Semua target sudah huruf tertinggi, atau data belum lengkap.' }));
      return;
    }
    list.forEach(function (p, i) {
      box.appendChild(h('li', { class: 'prio-item' + (p.feasible ? '' : ' off') }, [
        h('span', { class: 'prio-n', text: String(i + 1) }),
        h('div', {}, [
          h('div', { class: 'prio-t' }, [h('b', { text: p.course.name || 'Tanpa nama' }), h('span', { text: p.from + ' → ' + p.to })]),
          h('div', { class: 'sub', text: NU.signed(p.gain, 2) + ' IPS · ' + neededText(p) })
        ])
      ]));
    });
  }

  function render() {
    var res = C.ips(S.courses, S.scale, S.rounding);
    $('ips-big').textContent = res.ipsTarget === null ? '–' : fmt(res.ipsTarget, 2);
    $('ips-max').textContent = res.ipsMax === null ? '–' : fmt(res.ipsMax, 2);
    $('ips-min').textContent = res.ipsMin === null ? '–' : fmt(res.ipsMin, 2);
    $('ips-sks').textContent = NU.fmtAuto(res.totalSks);
    $('ips-note').textContent = res.excluded.length
      ? 'Belum dihitung: ' + res.excluded.map(function (x) { return (x.course.name || 'Tanpa nama') + ' (' + x.reason + ')'; }).join(', ') + '.'
      : 'Dihitung dari target tiap mata kuliah dan SKS-nya.';
    renderTable(res);
    renderPriority();
  }

  function init() {
    $('btn-png').addEventListener('click', function () { NU.exportPng(); });
    $('btn-print').addEventListener('click', function () { window.print(); });
  }

  NU.viewIps = { init: init, render: render };
})();
