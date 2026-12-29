/* Navigasi antar tampilan, tema, dan inisialisasi. Dimuat paling akhir. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$;
  var THEME_KEY = 'kalkulator-nilai-uas:theme';
  var VIEWS = ['kalkulator', 'skenario', 'matkul', 'ips', 'ai', 'pengaturan'];
  var CALC_VIEWS = ['kalkulator', 'skenario', 'pengaturan'];  /* dirender oleh view-kalkulator */
  var BAR_VIEWS = ['kalkulator', 'skenario'];                 /* menampilkan pilihan mata kuliah */
  var current = 'kalkulator';

  function markNav(route) {
    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.getAttribute('data-route') === route) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function show(route) {
    if (VIEWS.indexOf(route) === -1) route = 'kalkulator';
    current = route;
    VIEWS.forEach(function (v) { $('view-' + v).hidden = v !== route; });
    $('course-card').hidden = BAR_VIEWS.indexOf(route) === -1;
    markNav(route);
    NU.viewSemester.render();
    NU.viewUas.renderBanner();
    if (CALC_VIEWS.indexOf(route) !== -1) NU.viewKalkulator.build();
    else if (route === 'matkul') { NU.viewMatkul.render(); NU.viewUas.render(); }
    else if (route === 'ai') NU.ai.render();
    else NU.viewIps.render();

    var wanted = '#' + route;
    if (location.hash !== wanted) history.replaceState(null, '', wanted);
    window.scrollTo(0, 0);
    NU.store.save();
  }

  /* refresh(true) membangun ulang tampilan aktif, refresh() hanya menghitung ulang */
  function refresh(full) {
    NU.viewSemester.render();
    NU.viewUas.renderBanner();
    if (CALC_VIEWS.indexOf(current) !== -1) { if (full) NU.viewKalkulator.build(); else NU.viewKalkulator.update(); }
    else if (current === 'matkul') { NU.viewMatkul.render(); NU.viewUas.render(); }
    else if (current === 'ai') NU.ai.render();
    else NU.viewIps.render();
  }

  NU.app = { show: show, refresh: refresh };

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
    var dark = effectiveTheme() === 'dark';
    $('theme').dataset.mode = dark ? 'dark' : 'light';
    $('theme').querySelector('.lbl').textContent = dark ? 'Mode terang' : 'Mode gelap';
  }
  $('theme').addEventListener('click', function () {
    var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) { /* abaikan */ }
    renderThemeButton();
  });
  try {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', renderThemeButton);
  } catch (e) { /* browser lama */ }

  /* ---------- mulai ---------- */
  NU.viewKalkulator.init();
  NU.viewMatkul.init();
  NU.viewIps.init();
  NU.ai.init();
  NU.viewSemester.init();
  NU.viewUas.init();
  NU.viewSilabus.init();
  renderThemeButton();

  /* Klik menu langsung berpindah tanpa menunggu event hash */
  document.querySelectorAll('.nav a').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      show(a.getAttribute('data-route'));
    });
  });

  window.addEventListener('hashchange', function () {
    var r = location.hash.replace('#', '') || 'kalkulator';
    if (r !== current) show(r);
  });
  /* Link bagikan: ?s=<id> membuka tampilan baca-saja */
  var shareId = new URLSearchParams(location.search).get('s');
  var shareMode = !!shareId && /^[a-z0-9]{8,32}$/.test(shareId);
  NU.cloud.init(shareMode);
  if (shareMode && NU.cloud.enabled()) NU.viewShare.open(shareId);
  else show(location.hash.replace('#', '') || 'kalkulator');

  /* Tombol "Buka akun" di Pengaturan hanya muncul kalau cloud aktif */
  if (NU.cloud.enabled() && !shareMode) {
    $('akun-open-card').hidden = false;
    $('akun-open').addEventListener('click', function () { $('akun-btn').click(); });
  }
})();
