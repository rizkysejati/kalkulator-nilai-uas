/* Data aplikasi dan penyimpanan (localStorage). Mendukung banyak mata kuliah. */
(function () {
  'use strict';
  var NU = window.NU;
  var isNum = NU.isNum, clamp = NU.clamp;

  var KEY = 'kalkulator-nilai-uas:v2';
  var OLD_KEY = 'kalkulator-nilai-uas:data'; /* format versi 1.x, dibaca sekali untuk migrasi */

  var DEFAULT_SCALE = [['A', 85, 4], ['A-', 80, 3.7], ['B+', 75, 3.3], ['B', 70, 3], ['B-', 65, 2.7], ['C+', 60, 2.3], ['C', 55, 2], ['D', 40, 1]];

  var PRESETS = [
    { name: 'Standar', rows: [['Tugas', 20], ['Kehadiran', 10], ['UTS', 30], ['UAS', 40]] },
    { name: 'Tanpa kehadiran', rows: [['Tugas', 30], ['UTS', 30], ['UAS', 40]] },
    { name: 'Kuis + proyek', rows: [['Tugas', 15], ['Kuis', 15], ['Proyek', 20], ['UTS', 20], ['UAS', 30]] },
    { name: 'Praktikum', rows: [['Praktikum', 30], ['Tugas', 15], ['Kehadiran', 5], ['UTS', 20], ['UAS', 30]] }
  ];

  var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  var nextId = 1;
  function id() { return nextId++; }

  function makeRow(name, w, s, extra) {
    var r = { id: id(), name: name, w: w, s: s, min: null, att: { on: false, present: null, total: null } };
    if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
    return r;
  }
  function makeCourse(o) {
    return { id: id(), name: o.name, sks: o.sks, target: o.target, rows: o.rows, sim: isNum(o.sim) ? o.sim : 75, uasDate: DATE_RE.test(o.uasDate || '') ? o.uasDate : '' };
  }

  function exampleCourses() {
    return [
      makeCourse({ name: 'Basis Data', sks: 3, target: 'A', rows: [
        makeRow('Tugas', 20, 85), makeRow('Kehadiran', 10, null, { att: { on: true, present: 13, total: 14 } }),
        makeRow('UTS', 30, 78), makeRow('UAS', 40, null)
      ] }),
      makeCourse({ name: 'Jaringan Komputer', sks: 3, target: 'B+', rows: [
        makeRow('Praktikum', 30, 88), makeRow('Tugas', 10, 80), makeRow('UTS', 25, 70), makeRow('UAS', 35, null, { min: 40 })
      ] }),
      makeCourse({ name: 'Kewirausahaan', sks: 2, target: 'A-', rows: [
        makeRow('Tugas', 30, 90), makeRow('UTS', 30, 82), makeRow('UAS', 40, null)
      ] }),
      makeCourse({ name: 'Matematika Diskrit', sks: 3, target: 'B', rows: [
        makeRow('Tugas', 20, 75), makeRow('Kehadiran', 10, null, { att: { on: true, present: 10, total: 14 } }),
        makeRow('UTS', 30, 60), makeRow('UAS', 40, null)
      ] })
    ];
  }

  function cloneScale(sc) { return sc.map(function (g) { return [g[0], g[1], g[2]]; }); }
  function defaultPoints(letter) {
    for (var i = 0; i < DEFAULT_SCALE.length; i++) if (DEFAULT_SCALE[i][0] === letter) return DEFAULT_SCALE[i][2];
    return 0;
  }

  /* Data dipegang per semester. S.courses dan S.activeId selalu menunjuk ke semester yang aktif,
     jadi modul tampilan tidak perlu tahu soal semester. */
  var S = {};
  function makeSem(name, courses, activeId) {
    return { id: id(), name: name, courses: courses, activeId: activeId || courses[0].id };
  }
  function curSem() {
    for (var i = 0; i < S.semesters.length; i++) if (S.semesters[i].id === S.semId) return S.semesters[i];
    return S.semesters[0];
  }
  function loadSem() {
    var sem = curSem();
    S.semId = sem.id; S.courses = sem.courses; S.activeId = sem.activeId;
  }
  function syncSem() { var sem = curSem(); sem.courses = S.courses; sem.activeId = S.activeId; }
  function setAll(o) {
    S.semesters = o.semesters; S.semId = o.semId; S.scale = o.scale; S.rounding = o.rounding;
    loadSem();
  }
  function defaultData() {
    var cs = exampleCourses(), sem = makeSem('Semester 1', cs, cs[0].id);
    return { semesters: [sem], semId: sem.id, scale: cloneScale(DEFAULT_SCALE), rounding: 'none' };
  }

  /* ---------- baca dan bersihkan data tersimpan ---------- */
  function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
  function num(v) { return isNum(v) ? v : null; }

  function cleanRow(r) {
    r = r || {};
    var a = r.att || {};
    var row = makeRow(str(r.name, 60), num(r.w), num(r.s));
    row.min = num(r.min);
    row.att = { on: !!a.on, present: num(a.present), total: num(a.total) };
    return row;
  }
  function cleanScale(sc) {
    if (!Array.isArray(sc) || sc.length !== DEFAULT_SCALE.length) return null;
    var out = [];
    for (var i = 0; i < sc.length; i++) {
      var g = sc[i];
      if (!Array.isArray(g) || typeof g[0] !== 'string' || !isNum(g[1])) return null;
      out.push([g[0], g[1], isNum(g[2]) ? g[2] : defaultPoints(g[0])]);
    }
    return out;
  }
  function cleanCourse(c, scale) {
    if (!c || !Array.isArray(c.rows)) return null;
    var hasT = scale.some(function (g) { return g[0] === c.target; });
    return makeCourse({
      name: str(c.name, 80), sks: isNum(c.sks) ? clamp(c.sks, 0, 30) : null, uasDate: c.uasDate,
      target: hasT ? c.target : scale[0][0], sim: isNum(c.sim) ? clamp(c.sim, 0, 100) : 75,
      rows: c.rows.slice(0, 30).map(cleanRow)
    });
  }
  function cleanCourses(list, scale, activeIdx) {
    var courses = list.slice(0, 40).map(function (c) { return cleanCourse(c, scale); }).filter(Boolean);
    if (!courses.length) return null;
    var idx = isNum(activeIdx) ? clamp(Math.floor(activeIdx), 0, courses.length - 1) : 0;
    return { courses: courses, activeId: courses[idx].id };
  }
  function parseData(d) {
    if (!d || typeof d !== 'object') return null;
    var scale = cleanScale(d.scale);
    if (!scale) return null;
    var sems = [], semIdx = 0;
    if (Array.isArray(d.semesters)) {                       /* versi 4.x */
      d.semesters.slice(0, 20).forEach(function (s, i) {
        var p = s && Array.isArray(s.courses) ? cleanCourses(s.courses, scale, s.active) : null;
        if (p) sems.push(makeSem(str(s.name, 40) || 'Semester ' + (i + 1), p.courses, p.activeId));
      });
      if (isNum(d.sem)) semIdx = clamp(Math.floor(d.sem), 0, Math.max(0, sems.length - 1));
    } else {
      var list;
      if (Array.isArray(d.courses)) list = d.courses;      /* versi 2.x dan 3.x: satu semester */
      else if (Array.isArray(d.rows)) list = [{ name: d.course, sks: 3, target: d.target, sim: d.sim, rows: d.rows }]; /* 1.x */
      else return null;
      var p1 = cleanCourses(list, scale, d.active);
      if (p1) sems.push(makeSem('Semester 1', p1.courses, p1.activeId));
    }
    if (!sems.length) return null;
    return { semesters: sems, semId: sems[semIdx].id, scale: scale, rounding: d.rounding === 'nearest' ? 'nearest' : 'none' };
  }

  function readKey(k) {
    try {
      var raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  /* Bentuk data yang disimpan (tanpa id sementara). Dipakai localStorage dan cloud. */
  function serCourse(c) {
    return {
      name: c.name, sks: c.sks, target: c.target, sim: c.sim, uasDate: c.uasDate,
      rows: c.rows.map(function (r) { return { name: r.name, w: r.w, s: r.s, min: r.min, att: r.att }; })
    };
  }
  function serialize(o) {
    var semIdx = 0;
    var sems = o.semesters.map(function (sm, i) {
      var cs = sm.courses, aid = sm.activeId, ai = 0;
      cs.forEach(function (c, k) { if (c.id === aid) ai = k; });
      if (sm.id === o.semId) semIdx = i;
      return { name: sm.name, active: ai, courses: cs.map(serCourse) };
    });
    return { v: 3, rounding: o.rounding, scale: o.scale, sem: semIdx, semesters: sems };
  }
  var PRISTINE = NU.canon(serialize(defaultData()));

  var store = NU.store = {
    state: S,
    presets: PRESETS,
    saveOk: true,
    makeRow: makeRow,

    active: function () {
      for (var i = 0; i < S.courses.length; i++) if (S.courses[i].id === S.activeId) return S.courses[i];
      return S.courses[0];
    },
    setActive: function (cid) { S.activeId = cid; store.save(); },

    addCourse: function () {
      var rows = PRESETS[0].rows.map(function (x) { return makeRow(x[0], x[1], null); });
      var c = makeCourse({ name: 'Mata kuliah ' + (S.courses.length + 1), sks: 3, target: S.scale[0][0], rows: rows });
      S.courses.push(c);
      S.activeId = c.id;
      store.save();
      return c;
    },
    removeCourse: function (cid) {
      if (S.courses.length < 2) return;
      var idx = 0;
      S.courses.forEach(function (c, i) { if (c.id === cid) idx = i; });
      S.courses.splice(idx, 1);
      if (S.activeId === cid) S.activeId = S.courses[Math.min(idx, S.courses.length - 1)].id;
      store.save();
    },
    reset: function () { setAll(defaultData()); store.save(); },

    /* ---- semester ---- */
    semesters: function () { syncSem(); return S.semesters; },
    setSem: function (sid) {
      syncSem();
      S.semId = sid; loadSem();
      store.save();
    },
    addSem: function (name) {
      syncSem();
      var rows = PRESETS[0].rows.map(function (x) { return makeRow(x[0], x[1], null); });
      var c = makeCourse({ name: 'Mata kuliah 1', sks: 3, target: S.scale[0][0], rows: rows });
      var sem = makeSem(str(name, 40) || 'Semester ' + (S.semesters.length + 1), [c], c.id);
      S.semesters.push(sem);
      S.semId = sem.id; loadSem();
      store.save();
      return sem;
    },
    renameSem: function (sid, name) {
      S.semesters.forEach(function (s) { if (s.id === sid) s.name = str(name, 40); });
      store.save();
    },
    removeSem: function (sid) {
      if (S.semesters.length < 2) return;
      syncSem();
      var idx = 0;
      S.semesters.forEach(function (s, i) { if (s.id === sid) idx = i; });
      S.semesters.splice(idx, 1);
      if (S.semId === sid) { S.semId = S.semesters[Math.min(idx, S.semesters.length - 1)].id; loadSem(); }
      store.save();
    },

    exportData: function () { syncSem(); return serialize(S); },
    importData: function (d) {
      var p = parseData(d);
      if (!p) return false;
      setAll(p);
      store.save();
      return true;
    },
    isPristine: function () { syncSem(); return NU.canon(serialize(S)) === PRISTINE; },
    afterSave: null,

    save: function () {
      syncSem();
      var data = serialize(S);
      try { localStorage.setItem(KEY, JSON.stringify(data)); store.saveOk = true; }
      catch (e) { store.saveOk = false; }
      var note = document.getElementById('save-note');
      if (note) {
        note.textContent = store.saveOk
          ? 'Tersimpan otomatis di perangkat ini.'
          : 'Penyimpanan otomatis tidak tersedia di browser ini, data hilang saat halaman ditutup.';
      }
      if (store.afterSave) store.afterSave();
    }
  };

  setAll(parseData(readKey(KEY)) || parseData(readKey(OLD_KEY)) || defaultData());
})();
