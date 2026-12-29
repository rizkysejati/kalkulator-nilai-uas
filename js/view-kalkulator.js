/* Tampilan "Kalkulator": satu mata kuliah aktif, komponen nilai, skenario, simulasi. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, fmt = NU.fmt, fmtAuto = NU.fmtAuto, parse = NU.parse, clamp = NU.clamp;
  var C = NU.calc, store = NU.store, S = store.state;

  function course() { return store.active(); }
  function targetMin() { return C.minOf(S.scale, course().target); }
  function letter(score) { return C.letterOf(S.scale, score, S.rounding); }
  function evalAt(tm) { return C.evaluate(course().rows, tm, S.rounding); }

  /* ---------- bagian yang dibangun ulang saat mata kuliah berganti ---------- */
  function buildCourseBar() {
    var box = $('course-bar');
    box.textContent = '';
    S.courses.forEach(function (c) {
      box.appendChild(h('button', {
        type: 'button', text: c.name || 'Tanpa nama', 'aria-pressed': String(c.id === S.activeId),
        onclick: function () { store.setActive(c.id); NU.app.refresh(true); }
      }));
    });
    box.appendChild(h('button', {
      type: 'button', class: 'add-chip', text: '+ Mata kuliah',
      onclick: function () { store.addCourse(); NU.app.refresh(true); }
    }));
  }

  function buildTargets() {
    var box = $('targets');
    box.textContent = '';
    S.scale.forEach(function (g) {
      box.appendChild(h('button', {
        type: 'button', text: g[0], 'aria-pressed': String(g[0] === course().target),
        onclick: function () { course().target = g[0]; buildTargets(); update(); }
      }));
    });
  }

  function buildPresets() {
    var box = $('presets');
    box.textContent = '';
    store.presets.forEach(function (p) {
      box.appendChild(h('button', {
        type: 'button', text: p.name, title: p.rows.map(function (r) { return r[0] + ' ' + r[1]; }).join(' · '),
        onclick: function () { applyPreset(p); }
      }));
    });
  }

  function applyPreset(p) {
    var c = course(), old = {};
    c.rows.forEach(function (r) { old[r.name.trim().toLowerCase()] = r; });
    c.rows = p.rows.map(function (x) {
      var o = old[x[0].toLowerCase()];
      var r = store.makeRow(x[0], x[1], o ? o.s : null);
      if (o) { r.min = o.min; r.att = { on: o.att.on, present: o.att.present, total: o.att.total }; }
      return r;
    });
    buildRows();
    update();
  }

  function buildScale() {
    var box = $('scale');
    box.textContent = '';
    S.scale.forEach(function (g, i) {
      box.appendChild(h('div', { class: 'scale-row' }, [
        h('span', { class: 'scale-l', text: g[0] }),
        NU.numInput('scale-min-' + i, g[1], 'Batas nilai minimal ' + g[0], function (n) {
          if (n !== null) { g[1] = n; update(); }
        }, { max: '100' }),
        NU.numInput('scale-pts-' + i, g[2], 'Poin IPS ' + g[0], function (n) {
          if (n !== null) { g[2] = n; update(); }
        }, { max: '4' })
      ]));
    });
  }

  function buildRows() {
    var box = $('rows');
    box.textContent = '';
    course().rows.forEach(function (r) { box.appendChild(rowEl(r)); });
  }

  function rowEl(r) {
    var nameIn = h('input', {
      class: 'text-in', type: 'text', id: 'name-' + r.id, value: r.name, 'aria-label': 'Nama komponen',
      placeholder: 'Nama komponen', autocomplete: 'off', maxLength: 60,
      oninput: function () { r.name = nameIn.value; update(); }
    });
    var wIn = NU.numInput('w-' + r.id, r.w, 'Bobot persen', function (n) { r.w = n; update(); }, { max: '100' });
    var sIn = NU.numInput('s-' + r.id, r.s, 'Nilai', function (n) {
      r.s = n;
      sIn.setAttribute('aria-invalid', String(n !== null && (n < 0 || n > 100)));
      update();
    }, { max: '100' });

    function syncScore() {
      if (r.att.on) {
        var sc = C.rowScore(r);
        sIn.readOnly = true;
        sIn.value = sc === null ? '' : String(Math.round(sc * 10) / 10);
        sIn.placeholder = 'isi hadir';
        sIn.setAttribute('aria-label', 'Nilai dari kehadiran');
      } else {
        sIn.readOnly = false;
        sIn.value = r.s === null ? '' : r.s;
        sIn.placeholder = 'belum';
        sIn.setAttribute('aria-label', 'Nilai');
      }
    }

    var optBtn = h('button', {
      type: 'button', class: 'icon-btn', text: '⋯', 'aria-label': 'Opsi komponen: syarat minimal dan kehadiran', 'aria-expanded': 'false'
    });
    function markOpt() { optBtn.classList.toggle('on', r.min !== null || r.att.on); }

    var minIn = NU.numInput('min-' + r.id, r.min, 'Syarat nilai minimal', function (n) { r.min = n; markOpt(); update(); }, { max: '100' });
    var presIn = NU.numInput('att-p-' + r.id, r.att.present, 'Jumlah pertemuan yang dihadiri', function (n) {
      r.att.present = n; syncScore(); update();
    });
    var totIn = NU.numInput('att-t-' + r.id, r.att.total, 'Jumlah seluruh pertemuan', function (n) {
      r.att.total = n; syncScore(); update();
    });
    var attBox = h('div', { class: 'att-box', hidden: !r.att.on }, [
      h('label', { for: presIn.id, text: 'Hadir' }), presIn, h('label', { for: totIn.id, text: 'dari' }), totIn, h('span', { text: 'pertemuan' })
    ]);
    var attOn = h('input', {
      type: 'checkbox', id: 'att-' + r.id, checked: r.att.on,
      onchange: function () { r.att.on = attOn.checked; attBox.hidden = !r.att.on; syncScore(); markOpt(); update(); }
    });

    var panel = h('div', { class: 'row-opt', hidden: true }, [
      h('div', { class: 'opt-field' }, [
        h('label', { for: minIn.id, text: 'Syarat nilai minimal' }), minIn,
        h('span', { class: 'sub', text: 'Tidak lulus kalau di bawah ini, walau nilai akhir cukup. Kosongkan jika tidak ada.' })
      ]),
      h('div', { class: 'opt-field' }, [
        h('label', { class: 'check', for: attOn.id }, [attOn, ' Hitung dari kehadiran']),
        attBox
      ])
    ]);
    optBtn.addEventListener('click', function () {
      panel.hidden = !panel.hidden;
      optBtn.setAttribute('aria-expanded', String(!panel.hidden));
    });

    var del = h('button', {
      type: 'button', class: 'icon-btn', text: '×', 'aria-label': 'Hapus komponen',
      onclick: function () {
        var c = course();
        c.rows = c.rows.filter(function (x) { return x.id !== r.id; });
        buildRows(); update();
      }
    });

    syncScore(); markOpt();
    return h('div', { class: 'row-wrap' }, [
      h('div', { class: 'row' }, [
        h('div', { class: 'name-cell' }, [nameIn]), h('div', { class: 'w-cell' }, [wIn]), h('div', { class: 's-cell' }, [sIn]),
        h('div', { class: 'opt-cell' }, [optBtn]), h('div', { class: 'del-cell' }, [del])
      ]),
      panel
    ]);
  }

  /* ---------- bagian yang dihitung ulang tiap perubahan ---------- */
  function renderScenarios() {
    var box = $('scen'), msg = $('scen-msg'), cap = $('scen-cap');
    box.textContent = '';
    var base = evalAt(0);
    if (base.mode === 'bad' || base.mode === 'blocked') {
      cap.textContent = '';
      msg.hidden = false;
      msg.textContent = (base.mode === 'bad' ? base.issues[0] : 'Syarat minimal tidak terpenuhi: ' + base.violations[0] + '.') + ' Perbaiki dulu supaya skenario bisa dihitung.';
      return;
    }
    msg.hidden = true;
    cap.textContent = base.mode === 'final'
      ? 'Semua komponen sudah terisi. Tabel ini menunjukkan target mana yang sudah tercapai.'
      : 'Nilai minimal ' + base.unknownNames.join(' + ') + ' yang kamu butuhkan untuk tiap target.';

    C.sortedScale(S.scale).forEach(function (g) {
      var e = evalAt(g[1]), needText, width, st;
      if (e.mode === 'final') {
        needText = '–'; width = e.passed ? 100 : 0;
        st = e.passed ? { label: 'Tercapai', cls: 'ok' } : { label: 'Belum tercapai', cls: 'hard' };
      } else if (e.mode === 'safe') {
        needText = '0'; width = 0; st = C.statusOf(e.needed);
      } else if (e.mode === 'impossible') {
        needText = '> 100'; width = 100; st = C.statusOf(e.needed);
      } else {
        needText = fmt(C.ceil1(e.needed)); width = clamp(e.needed, 0, 100); st = C.statusOf(e.needed);
      }
      var btn = h('button', {
        type: 'button', class: 'scen-row', 'aria-pressed': String(g[0] === course().target),
        'aria-label': 'Jadikan ' + g[0] + ' sebagai target. Butuh ' + needText + '. ' + st.label,
        onclick: function () { course().target = g[0]; buildTargets(); update(); }
      }, [
        h('span', { class: 'scen-letter', text: g[0] }),
        h('div', { class: 'scen-bar' }, [h('span', { style: 'width:' + width + '%' })]),
        h('div', { class: 'scen-need', text: needText }),
        h('span', { class: 'scen-status ' + st.cls, text: st.label })
      ]);
      box.appendChild(btn);
    });
  }

  function renderSim(e, tm) {
    var c = course(), slider = $('sim'), fit = $('sim-fit'), warn = $('sim-warn');
    var usable = e.mode === 'ok' || e.mode === 'safe' || e.mode === 'impossible';
    slider.disabled = !usable; fit.disabled = !usable;
    slider.value = c.sim;
    $('sim-val').textContent = fmt(c.sim, 0);
    warn.hidden = true;

    if (!usable) {
      $('sim-label').textContent = e.mode === 'final' ? 'Semua komponen sudah terisi' : e.mode === 'blocked' ? 'Syarat minimal belum terpenuhi' : 'Perbaiki data dulu';
      var done = e.mode === 'final';
      $('sim-final').textContent = done ? fmt(e.known, 2) : '–';
      $('sim-letter').textContent = done ? letter(e.known) : '–';
      $('sim-gap').textContent = done ? NU.signed(e.known - tm) : '–';
      return;
    }
    var final = e.known + c.sim * e.unknownW / 100;
    var below = e.unknownMin > 0 && c.sim < e.unknownMin;
    $('sim-label').textContent = 'Kalau nilai ' + e.unknownNames.join(' + ') + ' kamu';
    $('sim-final').textContent = fmt(final, 2);
    $('sim-letter').textContent = below ? 'E' : letter(final);
    $('sim-gap').textContent = NU.signed(final - tm);
    if (below) {
      warn.hidden = false;
      warn.textContent = 'Nilai ini di bawah syarat minimal ' + fmtAuto(e.unknownMin) + ', jadi tidak lulus syarat.';
    }
  }

  function update() {
    var c = course(), tm = targetMin();
    var e = C.evaluate(c.rows, tm, S.rounding);
    var maxLetter = e.mode === 'bad' || e.mode === 'blocked' ? null : letter(e.max);

    // hero
    var filledW = 0;
    c.rows.forEach(function (r) { if (C.rowScore(r) !== null && r.w) filledW += r.w; });
    $('known').textContent = fmt(e.known);
    $('known-sub').textContent = 'Poin dari komponen yang sudah terisi (bobot terisi ' + fmtAuto(filledW) + '%)';

    var chip = $('wchip'), diff = 100 - e.totalW, ok = e.totalW === 100;
    chip.textContent = 'Total bobot ' + fmtAuto(e.totalW) + '%' + (ok ? '' : diff > 0 ? ' · sisa ' + fmtAuto(diff) + '%' : ' · lebih ' + fmtAuto(-diff) + '%');
    chip.className = 'chip' + (ok ? '' : ' bad');

    var issue = $('issue'), problem = e.issues[0] || (e.violations[0] ? 'Syarat minimal tidak terpenuhi: ' + e.violations[0] + '.' : '');
    issue.hidden = !problem;
    issue.textContent = problem;

    // kartu hasil
    var hl = C.headline(e, c.target, maxLetter);
    $('res-big').textContent = hl.big;
    $('res-sub').textContent = hl.note;
    $('res-pill').textContent = 'Target ' + c.target + ' · ≥ ' + fmtAuto(tm);
    var good = e.mode !== 'bad';
    $('t-max').textContent = good ? fmt(e.max) + ' (' + (e.mode === 'blocked' ? 'E' : letter(e.max)) + ')' : '–';
    $('t-min').textContent = good ? fmt(e.min) + ' (' + (e.mode === 'blocked' || e.unknownMin > 0 ? 'E' : letter(e.min)) + ')' : '–';

    // cincin progres
    var R = 56, CIRC = 2 * Math.PI * R;
    var frac = tm > 0 ? clamp(e.known / tm, 0, 1) : 0, fg = $('ring-fg'), gap = tm - e.known;
    fg.style.strokeDasharray = CIRC.toFixed(2);
    fg.style.strokeDashoffset = (CIRC * (1 - frac)).toFixed(2);
    $('ring-n').textContent = fmt(e.known);
    $('ring-of').textContent = 'dari ' + fmtAuto(tm);
    $('ring-text').textContent = gap > 0
      ? 'Kamu sudah mengumpulkan ' + fmt(frac * 100, 0) + '% dari poin yang dibutuhkan untuk ' + c.target + '. Kurang ' + fmt(gap) + ' poin.'
      : 'Poin dari komponen yang terisi sudah melewati batas ' + c.target + '.';

    buildCourseBar();
    renderScenarios();
    renderSim(e, tm);
    store.save();
  }

  function build() {
    var c = course();
    $('course').value = c.name;
    $('sks').value = c.sks === null ? '' : c.sks;
    $('uas-date').value = c.uasDate || '';
    $('rounding').value = S.rounding;
    $('del-course').disabled = S.courses.length < 2;
    buildTargets(); buildScale(); buildRows();
    update();
  }

  function init() {
    buildPresets();
    $('course').addEventListener('input', function () { course().name = this.value; update(); });
    $('sks').addEventListener('input', function () { course().sks = parse(this.value); update(); });
    $('uas-date').addEventListener('change', function () {
      course().uasDate = /^\d{4}-\d{2}-\d{2}$/.test(this.value) ? this.value : '';
      store.save();
      if (NU.viewUas) NU.viewUas.renderBanner();
    });
    $('rounding').addEventListener('change', function () { S.rounding = this.value === 'nearest' ? 'nearest' : 'none'; update(); });
    $('add').addEventListener('click', function () {
      var r = store.makeRow('Komponen baru', 0, null);
      course().rows.push(r);
      buildRows(); update();
      var inp = $('name-' + r.id);
      if (inp) { inp.focus(); inp.select(); }
    });
    $('sim').addEventListener('input', function () { course().sim = clamp(parseInt(this.value, 10) || 0, 0, 100); update(); });
    $('sim-fit').addEventListener('click', function () {
      var e = evalAt(targetMin());
      if (e.mode === 'safe') course().sim = 0;
      else if (e.mode === 'impossible') course().sim = 100;
      else if (e.mode === 'ok') course().sim = clamp(Math.ceil(e.needed - 1e-9), 0, 100);
      update();
    });
    NU.twoStep($('del-course'), 'Yakin? Klik lagi', function () {
      store.removeCourse(course().id);
      NU.app.refresh(true);
    });
  }

  NU.viewKalkulator = { init: init, build: build, update: update };
})();
