(function () {
  'use strict';

  var STORAGE_KEY = 'kalkulator-nilai-uas:data';
  var THEME_KEY = 'kalkulator-nilai-uas:theme';

  var DEFAULT_SCALE = [['A', 85], ['A-', 80], ['B+', 75], ['B', 70], ['B-', 65], ['C+', 60], ['C', 55], ['D', 40]];

  var PRESETS = [
    { name: 'Standar', rows: [['Tugas', 20], ['Kehadiran', 10], ['UTS', 30], ['UAS', 40]] },
    { name: 'Tanpa kehadiran', rows: [['Tugas', 30], ['UTS', 30], ['UAS', 40]] },
    { name: 'Kuis + proyek', rows: [['Tugas', 15], ['Kuis', 15], ['Proyek', 20], ['UTS', 20], ['UAS', 30]] },
    { name: 'Praktikum', rows: [['Praktikum', 30], ['Tugas', 15], ['Kehadiran', 5], ['UTS', 20], ['UAS', 30]] }
  ];

  var nextId = 1;
  function makeRow(name, w, s) { return { id: nextId++, name: name, w: w, s: s }; }

  function defaultState() {
    return {
      course: 'Contoh Mata Kuliah',
      target: 'A',
      scale: DEFAULT_SCALE.map(function (g) { return [g[0], g[1]]; }),
      rows: [makeRow('Tugas', 20, 85), makeRow('Kehadiran', 10, 100), makeRow('UTS', 30, 78), makeRow('UAS', 40, null)],
      sim: 75
    };
  }

  /* ---------- util ---------- */
  function $(id) { return document.getElementById(id); }
  function isNum(n) { return typeof n === 'number' && isFinite(n); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function fmt(n, d) {
    if (d === undefined) d = 1;
    return n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function fmtAuto(n) { return fmt(n, n % 1 ? 1 : 0); }
  function parse(v) {
    if (v === '' || v === null || v === undefined) return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
  }

  /* ---------- penyimpanan (localStorage) ---------- */
  function storageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storageSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }

  function load() {
    var raw = storageGet(STORAGE_KEY);
    if (!raw) return null;
    try {
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.rows) || !Array.isArray(d.scale)) return null;
      var scale = d.scale
        .filter(function (g) { return Array.isArray(g) && typeof g[0] === 'string' && isNum(g[1]); })
        .map(function (g) { return [g[0], g[1]]; });
      if (scale.length !== DEFAULT_SCALE.length) return null;
      var rows = d.rows.slice(0, 30).map(function (r) {
        r = r || {};
        return makeRow(typeof r.name === 'string' ? r.name.slice(0, 60) : '', isNum(r.w) ? r.w : null, isNum(r.s) ? r.s : null);
      });
      var hasTarget = scale.some(function (g) { return g[0] === d.target; });
      return {
        course: typeof d.course === 'string' ? d.course.slice(0, 80) : '',
        target: hasTarget ? d.target : scale[0][0],
        scale: scale,
        rows: rows,
        sim: isNum(d.sim) ? clamp(d.sim, 0, 100) : 75
      };
    } catch (e) { return null; }
  }

  var state = load() || defaultState();

  function save() {
    var ok = storageSet(STORAGE_KEY, JSON.stringify({
      course: state.course, target: state.target, scale: state.scale, sim: state.sim,
      rows: state.rows.map(function (r) { return { name: r.name, w: r.w, s: r.s }; })
    }));
    $('save-note').textContent = ok
      ? 'Tersimpan otomatis di perangkat ini.'
      : 'Penyimpanan otomatis tidak tersedia di browser ini, data hilang saat halaman ditutup.';
  }

  /* ---------- hitungan murni (tanpa DOM) ---------- */
  function rowsData() {
    return state.rows.map(function (r) { return { name: r.name, w: r.w, s: r.s }; });
  }

  function minOf(letter) {
    for (var i = 0; i < state.scale.length; i++) if (state.scale[i][0] === letter) return state.scale[i][1];
    return 0;
  }

  function letterOf(score) {
    var s = state.scale.slice().sort(function (a, b) { return b[1] - a[1]; });
    for (var i = 0; i < s.length; i++) if (score + 1e-9 >= s[i][1]) return s[i][0];
    return 'E';
  }

  function calc(rows, targetMin) {
    var totalW = 0, known = 0, unknownW = 0, issues = [], unknownNames = [];
    rows.forEach(function (r) {
      var w = r.w === null ? 0 : r.w;
      if (w < 0) issues.push('Bobot "' + r.name + '" tidak boleh negatif.');
      totalW += w;
      if (r.s === null) {
        unknownW += w;
        if (w > 0) unknownNames.push(r.name || 'Tanpa nama');
      } else {
        if (r.s < 0 || r.s > 100) issues.push('Nilai "' + r.name + '" harus antara 0 dan 100.');
        known += r.s * w / 100;
      }
    });
    var roundedTotal = Math.round(totalW * 100) / 100;
    if (roundedTotal !== 100) issues.unshift('Total bobot ' + fmtAuto(roundedTotal) + '%, harus tepat 100%.');
    var out = { totalW: roundedTotal, known: known, unknownW: unknownW, unknownNames: unknownNames, issues: issues,
      max: known + unknownW, min: known, mode: 'ok', needed: null };
    if (issues.length) { out.mode = 'bad'; return out; }
    if (unknownW <= 0) { out.mode = 'final'; return out; }
    var needed = (targetMin - known) / (unknownW / 100);
    out.needed = needed;
    if (needed <= 0) out.mode = 'safe';
    else if (needed > 100 + 1e-9) out.mode = 'impossible';
    return out;
  }

  function statusOf(needed) {
    if (needed <= 0) return { label: 'Sudah pasti', cls: 'ok' };
    if (needed <= 70) return { label: 'Aman', cls: 'ok' };
    if (needed <= 85) return { label: 'Perlu usaha', cls: 'mid' };
    if (needed <= 100) return { label: 'Sangat sulit', cls: 'hard' };
    return { label: 'Mustahil', cls: 'hard' };
  }

  /* ---------- render ---------- */
  function renderPresets() {
    var box = $('presets');
    box.textContent = '';
    PRESETS.forEach(function (p) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = p.name;
      b.title = p.rows.map(function (r) { return r[0] + ' ' + r[1]; }).join(' · ');
      b.addEventListener('click', function () { applyPreset(p); });
      box.appendChild(b);
    });
  }

  function applyPreset(p) {
    var old = {};
    state.rows.forEach(function (r) {
      if (r.s !== null) old[r.name.trim().toLowerCase()] = r.s;
    });
    state.rows = p.rows.map(function (x) {
      var k = x[0].toLowerCase();
      return makeRow(x[0], x[1], Object.prototype.hasOwnProperty.call(old, k) ? old[k] : null);
    });
    renderRows();
    update();
  }

  function renderTargets() {
    var box = $('targets');
    box.textContent = '';
    state.scale.forEach(function (g) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = g[0];
      b.setAttribute('aria-pressed', String(g[0] === state.target));
      b.addEventListener('click', function () { state.target = g[0]; renderTargets(); update(); });
      box.appendChild(b);
    });
  }

  function renderScale() {
    var box = $('scale');
    box.textContent = '';
    state.scale.forEach(function (g, i) {
      var l = document.createElement('label');
      l.appendChild(document.createTextNode(g[0] + ' ≥'));
      var inp = document.createElement('input');
      inp.className = 'num-in';
      inp.type = 'number'; inp.min = '0'; inp.max = '100'; inp.step = 'any'; inp.inputMode = 'decimal';
      inp.id = 'scale-' + i;
      inp.value = g[1];
      inp.addEventListener('input', function () {
        var n = parse(inp.value);
        if (n !== null) { state.scale[i][1] = n; update(); }
      });
      l.appendChild(inp);
      box.appendChild(l);
    });
  }

  function renderRows() {
    var box = $('rows');
    box.textContent = '';
    state.rows.forEach(function (r) {
      var row = document.createElement('div');
      row.className = 'row';

      var nc = document.createElement('div'); nc.className = 'name-cell';
      var ni = document.createElement('input');
      ni.className = 'text-in'; ni.type = 'text'; ni.id = 'name-' + r.id; ni.value = r.name;
      ni.setAttribute('aria-label', 'Nama komponen'); ni.placeholder = 'Nama komponen'; ni.autocomplete = 'off'; ni.maxLength = 60;
      ni.addEventListener('input', function () { r.name = ni.value; update(); });
      nc.appendChild(ni);

      var wc = document.createElement('div'); wc.className = 'w-cell';
      var wi = document.createElement('input');
      wi.className = 'num-in'; wi.type = 'number'; wi.min = '0'; wi.max = '100'; wi.step = 'any'; wi.inputMode = 'decimal';
      wi.id = 'w-' + r.id; wi.value = r.w === null ? '' : r.w; wi.setAttribute('aria-label', 'Bobot persen ' + r.name);
      wi.addEventListener('input', function () { r.w = parse(wi.value); update(); });
      wc.appendChild(wi);

      var sc = document.createElement('div'); sc.className = 's-cell';
      var si = document.createElement('input');
      si.className = 'num-in'; si.type = 'number'; si.min = '0'; si.max = '100'; si.step = 'any'; si.inputMode = 'decimal';
      si.id = 's-' + r.id; si.value = r.s === null ? '' : r.s; si.placeholder = 'belum';
      si.setAttribute('aria-label', 'Nilai ' + r.name);
      si.setAttribute('aria-invalid', String(r.s !== null && (r.s < 0 || r.s > 100)));
      si.addEventListener('input', function () {
        r.s = parse(si.value);
        si.setAttribute('aria-invalid', String(r.s !== null && (r.s < 0 || r.s > 100)));
        update();
      });
      sc.appendChild(si);

      var dc = document.createElement('div'); dc.className = 'del-cell';
      var del = document.createElement('button');
      del.type = 'button'; del.className = 'icon-btn'; del.textContent = '×';
      del.setAttribute('aria-label', 'Hapus komponen ' + r.name);
      del.addEventListener('click', function () {
        state.rows = state.rows.filter(function (x) { return x.id !== r.id; });
        renderRows(); update();
      });
      dc.appendChild(del);

      row.appendChild(nc); row.appendChild(wc); row.appendChild(sc); row.appendChild(dc);
      box.appendChild(row);
    });
  }

  function renderScenarios() {
    var box = $('scen'), msg = $('scen-msg'), cap = $('scen-cap');
    box.textContent = '';
    var base = calc(rowsData(), 0);
    var names = base.unknownNames.join(' + ');

    if (base.mode === 'bad') {
      cap.textContent = '';
      msg.hidden = false;
      msg.textContent = base.issues[0] + ' Perbaiki dulu supaya skenario bisa dihitung.';
      return;
    }
    if (base.mode === 'final') {
      cap.textContent = 'Semua komponen sudah terisi. Tabel ini menunjukkan target mana yang sudah tercapai.';
    } else {
      cap.textContent = 'Nilai minimal ' + names + ' yang kamu butuhkan untuk tiap target.';
    }
    msg.hidden = true;

    var grades = state.scale.slice().sort(function (a, b) { return b[1] - a[1]; });
    grades.forEach(function (g) {
      var c = calc(rowsData(), g[1]);
      var needText, width, st;
      if (c.mode === 'final') {
        var hit = c.known + 1e-9 >= g[1];
        needText = '–'; width = hit ? 100 : 0;
        st = hit ? { label: 'Tercapai', cls: 'ok' } : { label: 'Belum tercapai', cls: 'hard' };
      } else if (c.mode === 'safe') {
        needText = '0'; width = 0; st = statusOf(c.needed);
      } else if (c.mode === 'impossible') {
        needText = '> 100'; width = 100; st = statusOf(c.needed);
      } else {
        var shown = Math.ceil(c.needed * 10 - 1e-9) / 10;
        needText = fmt(shown); width = clamp(c.needed, 0, 100); st = statusOf(c.needed);
      }

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'scen-row';
      btn.setAttribute('aria-pressed', String(g[0] === state.target));
      btn.setAttribute('aria-label', 'Jadikan ' + g[0] + ' sebagai target. Butuh ' + needText + '. ' + st.label);

      var letter = document.createElement('span'); letter.className = 'scen-letter'; letter.textContent = g[0];
      var bar = document.createElement('div'); bar.className = 'scen-bar';
      var fill = document.createElement('span'); fill.style.width = width + '%'; bar.appendChild(fill);
      var need = document.createElement('div'); need.className = 'scen-need'; need.textContent = needText;
      var status = document.createElement('span'); status.className = 'scen-status ' + st.cls; status.textContent = st.label;

      btn.appendChild(letter); btn.appendChild(bar); btn.appendChild(need); btn.appendChild(status);
      btn.addEventListener('click', function () { state.target = g[0]; renderTargets(); update(); });
      box.appendChild(btn);
    });
  }

  function renderSim(c, targetMin) {
    var slider = $('sim'), fit = $('sim-fit');
    var usable = c.mode !== 'bad' && c.mode !== 'final';
    slider.disabled = !usable;
    fit.disabled = !usable;
    slider.value = state.sim;
    $('sim-val').textContent = fmt(state.sim, 0);

    if (!usable) {
      $('sim-label').textContent = c.mode === 'bad' ? 'Perbaiki bobot dulu' : 'Semua komponen sudah terisi';
      var done = c.mode === 'final';
      $('sim-final').textContent = done ? fmt(c.known, 2) : '–';
      $('sim-letter').textContent = done ? letterOf(c.known) : '–';
      $('sim-gap').textContent = done ? signed(c.known - targetMin) : '–';
      return;
    }
    var final = c.known + state.sim * c.unknownW / 100;
    $('sim-label').textContent = 'Kalau nilai ' + c.unknownNames.join(' + ') + ' kamu';
    $('sim-final').textContent = fmt(final, 2);
    $('sim-letter').textContent = letterOf(final);
    $('sim-gap').textContent = signed(final - targetMin);
  }

  function signed(n) {
    var r = Math.round(n * 100) / 100;
    return (r >= 0 ? '+' : '−') + fmt(Math.abs(r), 2);
  }

  function update() {
    var targetMin = minOf(state.target);
    var c = calc(rowsData(), targetMin);

    // kartu hero
    var filledW = 0;
    state.rows.forEach(function (r) { if (r.s !== null && r.w) filledW += r.w; });
    $('known').textContent = fmt(c.known);
    $('known-sub').textContent = 'Poin dari komponen yang sudah terisi (bobot terisi ' + fmtAuto(filledW) + '%)';

    // chip bobot
    var chip = $('wchip');
    var ok = c.totalW === 100;
    var diff = 100 - c.totalW;
    chip.textContent = 'Total bobot ' + fmtAuto(c.totalW) + '%' +
      (ok ? '' : diff > 0 ? ' · sisa ' + fmtAuto(diff) + '%' : ' · lebih ' + fmtAuto(-diff) + '%');
    chip.className = 'chip' + (ok ? '' : ' bad');

    // pesan masalah
    var issue = $('issue');
    if (c.issues.length) { issue.hidden = false; issue.textContent = c.issues[0]; } else { issue.hidden = true; issue.textContent = ''; }

    // kartu hasil
    var big = $('res-big'), sub = $('res-sub'), pill = $('res-pill');
    var names = c.unknownNames.join(' + ');
    pill.textContent = 'Target ' + state.target + ' · ≥ ' + fmtAuto(targetMin);
    if (c.mode === 'bad') {
      big.textContent = '–'; sub.textContent = c.issues[0];
    } else if (c.mode === 'final') {
      big.textContent = fmt(c.known);
      sub.textContent = 'Semua komponen sudah terisi. Huruf mutu: ' + letterOf(c.known) + '.';
    } else if (c.mode === 'safe') {
      big.textContent = 'Aman';
      sub.textContent = 'Target ' + state.target + ' tercapai walau ' + names + ' bernilai 0.';
    } else if (c.mode === 'impossible') {
      big.textContent = 'Tidak mungkin';
      sub.textContent = 'Walau ' + names + ' bernilai 100, nilai akhir tertinggi hanya ' + fmt(c.max) + ' (' + letterOf(c.max) + ').';
    } else {
      var shown = Math.ceil(c.needed * 10 - 1e-9) / 10;
      big.textContent = fmt(shown);
      sub.textContent = 'Nilai yang harus kamu capai di ' + names + ' untuk mendapat ' + state.target + '.';
    }
    var good = c.mode !== 'bad';
    $('t-max').textContent = good ? fmt(c.max) + ' (' + letterOf(c.max) + ')' : '–';
    $('t-min').textContent = good ? fmt(c.min) + ' (' + letterOf(c.min) + ')' : '–';

    // cincin progres
    var R = 56, C = 2 * Math.PI * R;
    var frac = targetMin > 0 ? clamp(c.known / targetMin, 0, 1) : 0;
    var fg = $('ring-fg');
    fg.style.strokeDasharray = C.toFixed(2);
    fg.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
    $('ring-n').textContent = fmt(c.known);
    $('ring-of').textContent = 'dari ' + fmtAuto(targetMin);
    var gap = targetMin - c.known;
    $('ring-text').textContent = gap > 0
      ? 'Kamu sudah mengumpulkan ' + fmt(frac * 100, 0) + '% dari poin yang dibutuhkan untuk ' + state.target + '. Kurang ' + fmt(gap) + ' poin.'
      : 'Poin dari komponen yang terisi sudah melewati batas ' + state.target + '.';

    renderScenarios();
    renderSim(c, targetMin);
    save();
  }

  /* ---------- tema ---------- */
  var root = document.documentElement;
  function systemDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }
  function effectiveTheme() {
    var t = root.getAttribute('data-theme');
    return t === 'dark' || t === 'light' ? t : (systemDark() ? 'dark' : 'light');
  }
  function renderThemeButton() {
    $('theme').textContent = effectiveTheme() === 'dark' ? 'Mode terang' : 'Mode gelap';
  }
  $('theme').addEventListener('click', function () {
    var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    storageSet(THEME_KEY, next);
    renderThemeButton();
  });
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderThemeButton);
  } catch (e) { /* browser lama, abaikan */ }

  /* ---------- aksi ---------- */
  $('course').addEventListener('input', function () { state.course = this.value; save(); });

  $('add').addEventListener('click', function () {
    var r = makeRow('Komponen baru', 0, null);
    state.rows.push(r);
    renderRows(); update();
    var inp = $('name-' + r.id);
    if (inp) { inp.focus(); inp.select(); }
  });

  $('sim').addEventListener('input', function () {
    state.sim = clamp(parseInt(this.value, 10) || 0, 0, 100);
    update();
  });

  $('sim-fit').addEventListener('click', function () {
    var c = calc(rowsData(), minOf(state.target));
    if (c.mode === 'safe') state.sim = 0;
    else if (c.mode === 'impossible') state.sim = 100;
    else if (c.mode === 'ok') state.sim = clamp(Math.ceil(c.needed - 1e-9), 0, 100);
    update();
  });

  var resetArmed = false, resetTimer = null;
  function disarmReset() {
    resetArmed = false;
    clearTimeout(resetTimer);
    $('reset').textContent = 'Reset ke contoh';
  }
  $('reset').addEventListener('click', function () {
    if (!resetArmed) {
      resetArmed = true;
      this.textContent = 'Yakin? Klik lagi';
      resetTimer = setTimeout(disarmReset, 3000);
      return;
    }
    disarmReset();
    state = defaultState();
    fullRender();
  });

  /* ---------- mulai ---------- */
  function fullRender() {
    $('course').value = state.course;
    renderTargets();
    renderScale();
    renderRows();
    update();
  }

  renderPresets();
  renderThemeButton();
  fullRender();
})();
