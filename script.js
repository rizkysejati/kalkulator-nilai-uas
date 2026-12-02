(function () {
  var nextId = 1;
  var state = {
    target: 'A',
    scale: [['A', 85], ['A-', 80], ['B+', 75], ['B', 70], ['B-', 65], ['C+', 60], ['C', 55], ['D', 40]],
    rows: [
      { id: nextId++, name: 'Tugas', w: 20, s: 85 },
      { id: nextId++, name: 'Kehadiran', w: 10, s: 100 },
      { id: nextId++, name: 'UTS', w: 30, s: 78 },
      { id: nextId++, name: 'UAS', w: 40, s: null }
    ]
  };

  function $(id) { return document.getElementById(id); }
  function fmt(n, d) {
    if (d === undefined) d = 1;
    return n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function parse(v) {
    if (v === '' || v === null || v === undefined) return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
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

  // Hitungan murni: tidak menyentuh DOM.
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
    if (roundedTotal !== 100) issues.unshift('Total bobot ' + fmt(roundedTotal, roundedTotal % 1 ? 1 : 0) + '%, harus tepat 100%.');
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
      ni.setAttribute('aria-label', 'Nama komponen'); ni.placeholder = 'Nama komponen'; ni.autocomplete = 'off';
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
      si.id = 's-' + r.id; si.value = r.s === null ? '' : r.s; si.placeholder = 'belum ada';
      si.setAttribute('aria-label', 'Nilai ' + r.name);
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

  function update() {
    var targetMin = minOf(state.target);
    var c = calc(state.rows.map(function (r) { return { name: r.name, w: r.w, s: r.s }; }), targetMin);

    // kartu hero
    var filledW = 0;
    state.rows.forEach(function (r) { if (r.s !== null && r.w) filledW += r.w; });
    $('known').textContent = fmt(c.known);
    $('known-sub').textContent = 'Poin dari komponen yang sudah terisi (bobot terisi ' + fmt(filledW, filledW % 1 ? 1 : 0) + '%)';

    // chip bobot
    var chip = $('wchip');
    var ok = c.totalW === 100;
    chip.textContent = 'Total bobot ' + fmt(c.totalW, c.totalW % 1 ? 1 : 0) + '%' + (ok ? '' : ' · sisa ' + fmt(100 - c.totalW, (100 - c.totalW) % 1 ? 1 : 0) + '%');
    chip.className = 'chip' + (ok ? '' : ' bad');

    // pesan masalah
    var issue = $('issue');
    if (c.issues.length) { issue.hidden = false; issue.textContent = c.issues[0]; } else { issue.hidden = true; issue.textContent = ''; }

    // kartu hasil
    var big = $('res-big'), sub = $('res-sub'), pill = $('res-pill');
    var names = c.unknownNames.join(' + ');
    pill.textContent = 'Target ' + state.target + ' · ≥ ' + fmt(targetMin, targetMin % 1 ? 1 : 0);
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

    // ring
    var R = 56, C = 2 * Math.PI * R;
    var frac = targetMin > 0 ? Math.max(0, Math.min(1, c.known / targetMin)) : 0;
    var fg = $('ring-fg');
    fg.style.strokeDasharray = C.toFixed(2);
    fg.style.strokeDashoffset = (C * (1 - frac)).toFixed(2);
    $('ring-n').textContent = fmt(c.known);
    $('ring-of').textContent = 'dari ' + fmt(targetMin, targetMin % 1 ? 1 : 0);
    var gap = targetMin - c.known;
    $('ring-text').textContent = gap > 0
      ? 'Kamu sudah mengumpulkan ' + fmt(frac * 100, 0) + '% dari poin yang dibutuhkan untuk ' + state.target + '. Kurang ' + fmt(gap) + ' poin.'
      : 'Poin dari komponen yang terisi sudah melewati batas ' + state.target + '.';
  }

  $('add').addEventListener('click', function () {
    state.rows.push({ id: nextId++, name: 'Komponen baru', w: 0, s: null });
    renderRows(); update();
    var last = document.getElementById('name-' + (nextId - 1));
    if (last) { last.focus(); last.select(); }
  });

  renderTargets(); renderScale(); renderRows(); update();
})();
