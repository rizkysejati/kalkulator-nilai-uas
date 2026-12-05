/* Fungsi bantu umum. Semua modul berbagi satu namespace: window.NU */
(function () {
  'use strict';
  var NU = window.NU = window.NU || {};

  NU.$ = function (id) { return document.getElementById(id); };
  NU.isNum = function (n) { return typeof n === 'number' && isFinite(n); };
  NU.clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };

  NU.fmt = function (n, d) {
    if (d === undefined) d = 1;
    return n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  };
  NU.fmtAuto = function (n) { return NU.fmt(n, n % 1 ? 1 : 0); };
  NU.signed = function (n, d) {
    var p = Math.pow(10, d === undefined ? 2 : d);
    var r = Math.round(n * p) / p;
    return (r >= 0 ? '+' : '−') + NU.fmt(Math.abs(r), d === undefined ? 2 : d);
  };

  /* "85,5" atau "85.5" menjadi 85.5, kosong menjadi null */
  NU.parse = function (v) {
    if (v === '' || v === null || v === undefined) return null;
    var n = parseFloat(String(v).replace(',', '.'));
    return isNaN(n) ? null : n;
  };

  /* Pembuat elemen DOM: h('div', {class:'x', text:'halo', onclick: fn}, [anak, 'teks']) */
  NU.h = function (tag, props, kids) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k === 'for') el.htmlFor = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k.indexOf('-') !== -1) el.setAttribute(k, v);
      else if (k in el) el[k] = v;
      else el.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) {
      if (c) el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return el;
  };

  /* Input angka dengan callback saat diubah */
  NU.numInput = function (id, value, label, onChange, extra) {
    var props = {
      class: 'num-in', type: 'number', id: id, min: '0', step: 'any', inputMode: 'decimal',
      value: value === null || value === undefined ? '' : value, 'aria-label': label,
      oninput: function () { onChange(NU.parse(this.value), this); }
    };
    if (extra) Object.keys(extra).forEach(function (k) { props[k] = extra[k]; });
    return NU.h('input', props);
  };

  /* JSON dengan urutan kunci tetap, untuk membandingkan data (jsonb di database tidak menjaga urutan kunci) */
  NU.canon = function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') {
      return '{' + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(v[k]); }).join(',') + '}';
    }
    return JSON.stringify(v === undefined ? null : v);
  };

  /* Tombol dua langkah: klik pertama meminta konfirmasi, klik kedua menjalankan */
  NU.twoStep = function (btn, confirmText, action) {
    var armed = false, timer = null, original = btn.textContent;
    function disarm() { armed = false; clearTimeout(timer); btn.textContent = original; }
    btn.addEventListener('click', function () {
      if (btn.disabled) return;
      if (!armed) {
        armed = true; original = btn.textContent; btn.textContent = confirmText;
        timer = setTimeout(disarm, 3000);
        return;
      }
      disarm();
      action();
    });
  };
})();
