/* Tampilan "Mata kuliah": dashboard ringkas semua target. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, fmt = NU.fmt, clamp = NU.clamp;
  var C = NU.calc, store = NU.store, S = store.state;

  function card(co) {
    var tm = C.minOf(S.scale, co.target);
    var e = C.evaluate(co.rows, tm, S.rounding);
    var maxL = e.mode === 'bad' || e.mode === 'blocked' ? null : C.letterOf(S.scale, e.max, S.rounding);
    var hl = C.headline(e, co.target, maxL);
    var frac = tm > 0 ? clamp(e.known / tm, 0, 1) * 100 : 0;
    return h('button', {
      type: 'button', class: 'mk-card', 'aria-label': 'Buka kalkulator ' + (co.name || 'tanpa nama'),
      onclick: function () { store.setActive(co.id); NU.app.show('kalkulator'); }
    }, [
      h('div', { class: 'mk-head' }, [
        h('b', { text: co.name || 'Tanpa nama' }),
        h('span', { class: 'chip', text: (co.sks || '?') + ' SKS' })
      ]),
      h('span', { class: 'pill soft', text: 'Target ' + co.target + ' · ≥ ' + NU.fmtAuto(tm) }),
      h('div', { class: 'big sm tone-' + hl.tone, text: hl.big }),
      h('div', { class: 'sub', text: hl.note }),
      h('div', { class: 'scen-bar' }, [h('span', { style: 'width:' + frac + '%' })]),
      h('div', { class: 'sub small', text: 'Nilai sementara ' + fmt(e.known) + ' dari ' + NU.fmtAuto(tm) })
    ]);
  }

  function needsAttention(co) {
    var e = C.evaluate(co.rows, C.minOf(S.scale, co.target), S.rounding);
    if (e.mode === 'bad' || e.mode === 'blocked' || e.mode === 'impossible') return true;
    if (e.mode === 'final') return !e.passed;
    return e.mode === 'ok' && e.needed > 85;
  }

  function render() {
    var box = $('mk-grid');
    box.textContent = '';
    var res = C.ips(S.courses, S.scale, S.rounding);
    $('mk-ips').textContent = res.ipsTarget === null ? '–' : fmt(res.ipsTarget, 2);
    $('mk-count').textContent = S.courses.length;
    $('mk-sks').textContent = NU.fmtAuto(res.totalSks);
    $('mk-risk').textContent = S.courses.filter(needsAttention).length;

    S.courses.forEach(function (co) { box.appendChild(card(co)); });
    box.appendChild(h('button', {
      type: 'button', class: 'mk-card mk-add',
      onclick: function () { store.addCourse(); NU.app.show('kalkulator'); }
    }, [h('b', { text: '+ Tambah mata kuliah' }), h('span', { class: 'sub', text: 'Mulai dari template bobot standar' })]));
  }

  function init() {
    NU.twoStep($('reset'), 'Yakin? Klik lagi', function () {
      store.reset();
      NU.app.refresh(true);
    });
  }

  NU.viewMatkul = { init: init, render: render };
})();
