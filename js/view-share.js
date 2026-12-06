/* Tampilan baca-saja untuk link bagikan (?s=<id>). Hanya memakai textContent, jadi aman dari isi link. */
(function () {
  'use strict';
  var NU = window.NU, $ = NU.$, h = NU.h, isNum = NU.isNum, fmt = NU.fmt;

  function num(n, d) { return isNum(n) ? fmt(n, d) : '–'; }
  function str(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }

  function render(d) {
    $('sv-ips').textContent = num(d.ips && d.ips.target, 2);
    $('sv-max').textContent = num(d.ips && d.ips.max, 2);
    $('sv-min').textContent = num(d.ips && d.ips.min, 2);
    $('sv-sks').textContent = isNum(d.totalSks) ? NU.fmtAuto(d.totalSks) : '0';

    var when = d.date ? new Date(d.date) : null;
    $('sv-note').textContent = when && !isNaN(when.getTime())
      ? 'Diperbarui ' + when.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
      : '';

    var body = $('sv-table');
    body.textContent = '';
    d.items.slice(0, 40).forEach(function (it) {
      var range = it.minL === it.maxL ? str(it.maxL, 3) : str(it.minL, 3) + ' – ' + str(it.maxL, 3);
      body.appendChild(h('tr', {}, [
        h('td', { text: str(it.name, 80) || 'Tanpa nama' }),
        h('td', { class: 'r', text: isNum(it.sks) ? NU.fmtAuto(it.sks) : '–' }),
        h('td', { class: 'r strong', text: str(it.target, 3) }),
        h('td', { class: 'r', text: num(it.pts, 1) }),
        h('td', { class: 'r', text: range })
      ]));
    });
    $('share-state').textContent = 'Rentang adalah huruf terendah sampai tertinggi yang masih mungkin diraih.';
  }

  function open(id) {
    var sb = NU.cloud.client();
    ['kalkulator', 'skenario', 'matkul', 'ips', 'pengaturan'].forEach(function (v) { $('view-' + v).hidden = true; });
    $('course-card').hidden = true;
    document.body.classList.add('no-nav');
    $('view-share').hidden = false;
    document.querySelector('.nav').hidden = true;
    $('akun-btn').hidden = true;
    $('save-note').hidden = true;
    $('sv-own').setAttribute('href', location.href.split(/[?#]/)[0]);

    sb.rpc('get_share', { p_id: id }).then(function (res) {
      var d = res && res.data;
      if (!res || res.error || !d || !Array.isArray(d.items)) {
        $('share-state').textContent = 'Link tidak ditemukan atau sudah dicabut oleh pemiliknya.';
        return;
      }
      render(d);
    }).catch(function () {
      $('share-state').textContent = 'Tidak bisa memuat link ini. Cek koneksi internetmu.';
    });
  }

  NU.viewShare = { open: open };
})();
