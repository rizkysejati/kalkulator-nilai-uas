/* Ekspor ringkasan IPS sebagai gambar PNG (digambar langsung di canvas, tanpa library). */
(function () {
  'use strict';
  var NU = window.NU, fmt = NU.fmt, C = NU.calc, S = NU.store.state;

  var FONT = '"Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  var INK = '#121A14', MUTED = '#667168', LINE = '#E2E7DE', LIME = '#B6EC72', ON_LIME = '#12301B', BG = '#E5E9DF';

  function roundRect(ctx, x, y, w, hgt, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + hgt, r);
    ctx.arcTo(x + w, y + hgt, x, y + hgt, r);
    ctx.arcTo(x, y + hgt, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function say(msg, isError) {
    var el = document.getElementById('export-msg');
    el.hidden = false;
    el.textContent = msg;
    el.className = 'note' + (isError ? ' warn' : '');
  }

  NU.exportPng = function () {
    var res = C.ips(S.courses, S.scale, S.rounding);
    if (!res.items.length) { say('Belum ada mata kuliah yang bisa dihitung. Isi SKS dan perbaiki bobot dulu.', true); return; }

    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(function () {
      var W = 1080, PAD = 48, n = res.items.length, ROW = 64;
      var tableTop = 372, tableH = 72 + n * ROW + 16;
      var H = tableTop + tableH + 96;
      var scale = 2;
      var cv = document.createElement('canvas');
      cv.width = W * scale; cv.height = H * scale;
      var ctx = cv.getContext('2d');
      ctx.scale(scale, scale);

      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = INK; ctx.font = '800 34px ' + FONT; ctx.textBaseline = 'alphabetic';
      ctx.fillText('Prediksi IPS', PAD, 80);
      ctx.fillStyle = MUTED; ctx.font = '500 18px ' + FONT;
      ctx.fillText('Jika semua target nilai tercapai', PAD, 110);

      // kartu lime
      roundRect(ctx, PAD, 136, W - PAD * 2, 204, 36); ctx.fillStyle = LIME; ctx.fill();
      ctx.fillStyle = ON_LIME; ctx.font = '800 104px ' + FONT;
      ctx.fillText(fmt(res.ipsTarget, 2), PAD + 40, 268);
      ctx.font = '500 18px ' + FONT; ctx.globalAlpha = 0.75;
      ctx.fillText('IPS target · ' + NU.fmtAuto(res.totalSks) + ' SKS', PAD + 44, 320);
      ctx.globalAlpha = 1;
      var tx = 640;
      [['IPS maksimal', res.ipsMax], ['IPS minimal', res.ipsMin]].forEach(function (t, i) {
        var x = tx + i * 200;
        roundRect(ctx, x, 176, 180, 124, 24); ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fill();
        ctx.fillStyle = ON_LIME; ctx.font = '700 40px ' + FONT; ctx.fillText(fmt(t[1], 2), x + 22, 238);
        ctx.font = '500 16px ' + FONT; ctx.globalAlpha = 0.75; ctx.fillText(t[0], x + 22, 270); ctx.globalAlpha = 1;
      });

      // tabel
      roundRect(ctx, PAD, tableTop, W - PAD * 2, tableH, 36); ctx.fillStyle = '#FFFFFF'; ctx.fill();
      var cols = { name: PAD + 40, sks: 640, target: 760, pts: 870, range: W - PAD - 40 };
      ctx.fillStyle = MUTED; ctx.font = '700 14px ' + FONT;
      ctx.textAlign = 'left'; ctx.fillText('MATA KULIAH', cols.name, tableTop + 48);
      ctx.textAlign = 'right';
      ctx.fillText('SKS', cols.sks, tableTop + 48); ctx.fillText('TARGET', cols.target, tableTop + 48);
      ctx.fillText('POIN', cols.pts, tableTop + 48); ctx.fillText('RENTANG', cols.range, tableTop + 48);

      res.items.forEach(function (it, i) {
        var y = tableTop + 72 + i * ROW;
        ctx.strokeStyle = LINE; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(PAD + 40, y); ctx.lineTo(W - PAD - 40, y); ctx.stroke();
        var cy = y + 40;
        ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.font = '600 20px ' + FONT;
        ctx.fillText(fit(ctx, it.course.name || 'Tanpa nama', cols.sks - cols.name - 90), cols.name, cy);
        ctx.textAlign = 'right'; ctx.font = '500 20px ' + FONT;
        ctx.fillText(NU.fmtAuto(it.sks), cols.sks, cy);
        ctx.font = '800 20px ' + FONT; ctx.fillText(it.target, cols.target, cy);
        ctx.font = '500 20px ' + FONT; ctx.fillText(fmt(it.pts, 1), cols.pts, cy);
        ctx.fillStyle = MUTED;
        ctx.fillText(it.minLetter === it.maxLetter ? it.maxLetter : it.minLetter + ' – ' + it.maxLetter, cols.range, cy);
      });

      ctx.textAlign = 'left'; ctx.fillStyle = MUTED; ctx.font = '500 16px ' + FONT;
      var date = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      ctx.fillText('Kalkulator Nilai UAS · ' + date + ' · Estimasi, bukan nilai resmi', PAD, H - 40);
      ctx.textAlign = 'right'; ctx.fillStyle = INK; ctx.font = '700 16px ' + FONT;
      ctx.fillText('github.com/rizkysejati · @iky.ikyy_', W - PAD, H - 40);
      ctx.textAlign = 'left';

      cv.toBlob(function (blob) {
        if (!blob) { say('Gagal membuat gambar di browser ini.', true); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = 'prediksi-ips.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        say('Gambar tersimpan sebagai prediksi-ips.png.', false);
      }, 'image/png');
    });
  };
})();
