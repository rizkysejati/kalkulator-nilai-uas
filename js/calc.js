/* Hitungan murni: tidak menyentuh DOM, jadi bisa diuji di Node. */
(function (root) {
  'use strict';
  var NU = root.NU = root.NU || {};

  function isNum(n) { return typeof n === 'number' && isFinite(n); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function r1(n) { return Math.round(n * 10) / 10; }
  function f1(n) { return r1(n).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function fa(n) { return (Math.round(n * 100) / 100).toLocaleString('id-ID'); }
  function ceil1(n) { return Math.ceil(n * 10 - 1e-9) / 10; }

  /* scale: [[huruf, batasMinimal, poin], ...] */
  function sortedScale(scale) {
    return scale.slice().sort(function (a, b) { return b[1] - a[1]; });
  }
  function minOf(scale, letter) {
    for (var i = 0; i < scale.length; i++) if (scale[i][0] === letter) return scale[i][1];
    return 0;
  }
  function pointsOf(scale, letter) {
    for (var i = 0; i < scale.length; i++) if (scale[i][0] === letter) return scale[i][2];
    return 0;
  }
  function letterOf(scale, score, rounding) {
    var s = rounding === 'nearest' ? Math.round(score + 1e-9) : score;
    var sc = sortedScale(scale);
    for (var i = 0; i < sc.length; i++) if (s + 1e-9 >= sc[i][1]) return sc[i][0];
    return 'E';
  }

  /* Nilai efektif sebuah komponen. Mode kehadiran: hadir / pertemuan x 100. */
  function rowScore(r) {
    if (r.att && r.att.on) {
      var t = r.att.total, p = r.att.present;
      if (isNum(t) && t > 0 && isNum(p)) return clamp(p / t * 100, 0, 100);
      return null;
    }
    return isNum(r.s) ? r.s : null;
  }

  /*
   * Evaluasi satu mata kuliah terhadap target.
   * mode: bad (data salah) | blocked (syarat minimal gagal) | final (semua nilai terisi)
   *       | safe | ok | impossible
   */
  function evaluate(rows, targetMin, rounding) {
    var thr = targetMin - (rounding === 'nearest' ? 0.5 : 0);
    var totalW = 0, known = 0, unknownW = 0, unknownMin = 0;
    var issues = [], violations = [], unknownNames = [];

    rows.forEach(function (r) {
      var w = isNum(r.w) ? r.w : 0;
      var s = rowScore(r);
      var name = r.name || 'Tanpa nama';
      if (w < 0) issues.push('Bobot "' + name + '" tidak boleh negatif.');
      totalW += w;
      if (r.att && r.att.on && isNum(r.att.present) && isNum(r.att.total) && r.att.present > r.att.total) {
        issues.push('Kehadiran "' + name + '": jumlah hadir melebihi jumlah pertemuan.');
      }
      if (s === null) {
        unknownW += w;
        if (w > 0) {
          unknownNames.push(name);
          if (isNum(r.min) && r.min > unknownMin) unknownMin = r.min;
        }
      } else {
        if (s < 0 || s > 100) issues.push('Nilai "' + name + '" harus antara 0 dan 100.');
        known += s * w / 100;
        if (isNum(r.min) && s < r.min) {
          violations.push(name + ' (' + f1(s) + ') di bawah syarat minimal ' + fa(r.min));
        }
      }
    });

    var rt = Math.round(totalW * 100) / 100;
    if (rt !== 100) issues.unshift('Total bobot ' + fa(rt) + '%, harus tepat 100%.');

    var out = {
      totalW: rt, known: known, unknownW: unknownW, unknownNames: unknownNames, unknownMin: unknownMin,
      issues: issues, violations: violations, thr: thr,
      max: known + unknownW, min: known, mode: 'ok', needed: null, passed: null
    };
    if (issues.length) { out.mode = 'bad'; return out; }
    if (violations.length) { out.mode = 'blocked'; return out; }
    if (unknownW <= 0) { out.mode = 'final'; out.passed = known + 1e-9 >= thr; return out; }

    var raw = (thr - known) / (unknownW / 100);
    out.rawNeeded = raw;
    out.needed = Math.max(raw, unknownMin);
    out.minBinds = unknownMin > raw;
    if (out.needed <= 0) out.mode = 'safe';
    else if (out.needed > 100 + 1e-9) out.mode = 'impossible';
    return out;
  }

  function statusOf(needed) {
    if (needed <= 0) return { label: 'Sudah pasti', cls: 'ok' };
    if (needed <= 70) return { label: 'Aman', cls: 'ok' };
    if (needed <= 85) return { label: 'Perlu usaha', cls: 'mid' };
    if (needed <= 100) return { label: 'Sangat sulit', cls: 'hard' };
    return { label: 'Mustahil', cls: 'hard' };
  }

  /* Teks ringkas hasil evaluasi, dipakai kartu hasil dan dashboard */
  function headline(e, target, maxLetter) {
    var names = e.unknownNames.join(' + ');
    switch (e.mode) {
      case 'bad':
        return { big: '–', note: e.issues[0], tone: 'hard' };
      case 'blocked':
        return { big: 'Terhalang', note: 'Syarat minimal tidak terpenuhi: ' + e.violations[0] + '.', tone: 'hard' };
      case 'final':
        return { big: f1(e.known), note: 'Semua komponen sudah terisi, target ' + target + (e.passed ? ' tercapai.' : ' belum tercapai.'), tone: e.passed ? 'ok' : 'hard' };
      case 'safe':
        return { big: 'Aman', note: 'Target ' + target + ' tercapai walau ' + names + ' bernilai 0.', tone: 'ok' };
      case 'impossible':
        return { big: 'Tidak mungkin', note: 'Walau ' + names + ' bernilai 100, nilai akhir tertinggi hanya ' + f1(e.max) + (maxLetter ? ' (' + maxLetter + ')' : '') + '.', tone: 'hard' };
      default:
        return {
          big: f1(ceil1(e.needed)),
          note: 'Nilai minimal di ' + names + ' untuk mendapat ' + target + (e.minBinds ? '. Angka ini ditentukan syarat minimal komponen.' : '.'),
          tone: statusOf(e.needed).cls
        };
    }
  }

  /* Prediksi IPS dari semua mata kuliah */
  function ips(courses, scale, rounding) {
    var items = [], excluded = [], totalSks = 0;
    courses.forEach(function (co) {
      var sks = isNum(co.sks) && co.sks > 0 ? co.sks : 0;
      var ev = evaluate(co.rows, minOf(scale, co.target), rounding);
      if (!sks || ev.mode === 'bad') {
        excluded.push({ course: co, reason: !sks ? 'SKS belum diisi' : ev.issues[0] });
        return;
      }
      var maxL, minL;
      if (ev.mode === 'blocked') { maxL = 'E'; minL = 'E'; }
      else {
        maxL = letterOf(scale, ev.max, rounding);
        minL = ev.unknownMin > 0 ? 'E' : letterOf(scale, ev.min, rounding);
      }
      items.push({
        course: co, sks: sks, ev: ev, target: co.target, pts: pointsOf(scale, co.target),
        maxLetter: maxL, maxPts: pointsOf(scale, maxL), minLetter: minL, minPts: pointsOf(scale, minL)
      });
      totalSks += sks;
    });
    function avg(key) {
      if (!totalSks) return null;
      var s = 0;
      items.forEach(function (i) { s += i.sks * i[key]; });
      return s / totalSks;
    }
    return { items: items, excluded: excluded, totalSks: totalSks, ipsTarget: avg('pts'), ipsMax: avg('maxPts'), ipsMin: avg('minPts') };
  }

  /* Mata kuliah mana yang paling menambah IPS kalau targetnya naik satu huruf */
  function priority(courses, scale, rounding) {
    var res = ips(courses, scale, rounding);
    var sorted = sortedScale(scale);
    var list = [];
    res.items.forEach(function (it) {
      var idx = -1;
      for (var i = 0; i < sorted.length; i++) if (sorted[i][0] === it.target) idx = i;
      if (idx <= 0) return;
      var next = sorted[idx - 1];
      var ev = evaluate(it.course.rows, next[1], rounding);
      var gain = res.totalSks ? it.sks * (next[2] - it.pts) / res.totalSks : 0;
      var done = ev.mode === 'final' && ev.passed;
      var feasible = ev.mode === 'ok' || ev.mode === 'safe' || done;
      list.push({ course: it.course, from: it.target, to: next[0], gain: gain, ev: ev, feasible: feasible, done: done });
    });
    list.sort(function (a, b) {
      if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
      if (b.gain !== a.gain) return b.gain - a.gain;
      return (a.ev.needed || 0) - (b.ev.needed || 0);
    });
    return list;
  }

  /* IPK dari daftar semester [{sks, ips}], dibobot SKS. Semester tanpa data dilewati. */
  function ipk(list) {
    var pts = 0, sks = 0;
    list.forEach(function (x) {
      if (isNum(x.ips) && isNum(x.sks) && x.sks > 0) { pts += x.ips * x.sks; sks += x.sks; }
    });
    return { ipk: sks ? pts / sks : null, sks: sks };
  }

  NU.calc = {
    evaluate: evaluate, letterOf: letterOf, pointsOf: pointsOf, minOf: minOf, sortedScale: sortedScale,
    rowScore: rowScore, statusOf: statusOf, headline: headline, ips: ips, ipk: ipk, priority: priority, ceil1: ceil1, f1: f1
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = NU.calc;
})(typeof window !== 'undefined' ? window : globalThis);
