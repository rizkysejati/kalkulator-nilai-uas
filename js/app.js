/* Navigasi antar tampilan, tema, dan inisialisasi. Dimuat paling akhir. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$;
  var THEME_KEY = 'kalkulator-nilai-uas:theme';
  var VIEWS = ['kalkulator', 'matkul', 'ips'];
  var current = 'kalkulator';

  function show(route, scrollToScen) {
    var view = route === 'skenario' ? 'kalkulator' : route;
    if (VIEWS.indexOf(view) === -1) { view = 'kalkulator'; route = 'kalkulator'; }
    current = view;
    VIEWS.forEach(function (v) { $('view-' + v).hidden = v !== view; });
    document.querySelectorAll('.nav a').forEach(function (a) {
      if (a.getAttribute('data-route') === route) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (view === 'kalkulator') NU.viewKalkulator.build();
    else if (view === 'matkul') NU.viewMatkul.render();
    else NU.viewIps.render();

    var wanted = '#' + route;
    if (location.hash !== wanted) history.replaceState(null, '', wanted);
    if (route === 'skenario' || scrollToScen) {
      var el = $('skenario');
      if (el) el.scrollIntoView({ block: 'start' });
    } else {
      window.scrollTo(0, 0);
    }
    NU.store.save();
  }

  /* refresh(true) membangun ulang tampilan aktif, refresh() hanya menghitung ulang */
  function refresh(full) {
    if (current === 'kalkulator') { if (full) NU.viewKalkulator.build(); else NU.viewKalkulator.update(); }
    else if (current === 'matkul') NU.viewMatkul.render();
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
    $('theme').textContent = effectiveTheme() === 'dark' ? 'Mode terang' : 'Mode gelap';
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
    var v = r === 'skenario' ? 'kalkulator' : r;
    if (v === current && r !== 'skenario') {
      document.querySelectorAll('.nav a').forEach(function (a) {
        if (a.getAttribute('data-route') === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
      });
      return;
    }
    show(r);
  });
  /* Link bagikan: ?s=<id> membuka tampilan baca-saja */
  var shareId = new URLSearchParams(location.search).get('s');
  var shareMode = !!shareId && /^[a-z0-9]{8,32}$/.test(shareId);
  NU.cloud.init(shareMode);
  if (shareMode && NU.cloud.enabled()) NU.viewShare.open(shareId);
  else show(location.hash.replace('#', '') || 'kalkulator');
})();
