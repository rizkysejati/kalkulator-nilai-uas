/* Bagian bersama untuk fungsi AI. Nama berawalan "_" tidak dijadikan endpoint oleh Vercel. */
'use strict';

/* Dicoba berurutan; model yang tidak ditemukan dilewati. Bisa dipaksa lewat GEMINI_MODEL. */
const MODELS = (process.env.GEMINI_MODEL ? [process.env.GEMINI_MODEL] : [])
  .concat(['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash']);

/* Pembatas sederhana per IP dan per fungsi (hidup selama instance server hidup) */
const buckets = new Map();
function limited(name, ip, max, windowMs) {
  const k = name + '|' + ip, now = Date.now();
  const list = (buckets.get(k) || []).filter((t) => now - t < windowMs);
  if (list.length >= max) { buckets.set(k, list); return true; }
  list.push(now); buckets.set(k, list);
  if (buckets.size > 1000) buckets.clear();
  return false;
}
function ipOf(req) { return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x'; }

const num = (v, d) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 100) / 100 : d);
const txt = (v, n) => (typeof v === 'string' ? v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, n) : '');

function cleanData(body) {
  if (!body || !Array.isArray(body.items)) return null;
  const items = body.items.slice(0, 20).map((it) => ({
    name: txt(it && it.name, 60) || 'Tanpa nama',
    sks: num(it && it.sks, 0),
    target: txt(it && it.target, 3),
    known: num(it && it.known, null),
    needed: num(it && it.needed, null),
    status: txt(it && it.status, 40),
    todo: txt(it && it.todo, 80)
  }));
  if (!items.length) return null;
  const ips = body.ips || {};
  return {
    items,
    focus: txt(body.focus, 60),
    ips: { target: num(ips.target, null), max: num(ips.max, null), min: num(ips.min, null) },
    prio: (Array.isArray(body.prio) ? body.prio : []).slice(0, 3).map((p) => ({
      name: txt(p && p.name, 60), from: txt(p && p.from, 3), to: txt(p && p.to, 3), gain: num(p && p.gain, 0), need: txt(p && p.need, 80)
    }))
  };
}

function dataBlock(d) {
  const lines = d.items.map((it, i) =>
    `${i + 1}. ${it.name} | ${it.sks} SKS | target ${it.target} | nilai sementara ${it.known === null ? '-' : it.known}` +
    ` | ${it.todo ? 'belum keluar: ' + it.todo + ' | ' : ''}UAS dibutuhkan ${it.needed === null ? '-' : it.needed} (${it.status || '-'})`);
  const prio = d.prio.map((p) => `- ${p.name}: ${p.from} ke ${p.to} (+${p.gain} IPS), ${p.need}`).join('\n') || '- (tidak ada)';
  return [
    'Data mata kuliah (nilai skala 0-100):',
    lines.join('\n'),
    d.focus ? `Mata kuliah yang sedang dibuka pengguna: ${d.focus}` : '',
    `IPS jika semua target tercapai: ${d.ips.target === null ? '-' : d.ips.target} (maksimal ${d.ips.max === null ? '-' : d.ips.max}, minimal ${d.ips.min === null ? '-' : d.ips.min})`,
    'Prioritas kenaikan huruf terbesar:',
    prio
  ].filter(Boolean).join('\n');
}

/* contents: [{role:'user'|'model', parts:[{text}]}]. Mengembalikan {text} atau {error,status}. */
async function ask(key, opts) {
  let lastErr = 'model';
  for (const model of MODELS) {
    const payload = {
      contents: opts.contents,
      generationConfig: { temperature: opts.temperature == null ? 0.6 : opts.temperature, maxOutputTokens: opts.maxTokens || 700 }
    };
    if (opts.json) payload.generationConfig.responseMimeType = 'application/json';
    if (opts.system) payload.systemInstruction = { parts: [{ text: opts.system }] };
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(payload)
    });
    if (r.status === 404) { lastErr = 'model'; continue; }
    if (r.status === 429) return { error: 'kuota', status: 429 };
    if (r.status === 400 || r.status === 403) {
      const j = await r.json().catch(() => ({}));
      const m = String((j.error && j.error.message) || '').toLowerCase();
      if (m.indexOf('api key') !== -1) return { error: 'kunci', status: 502 };
      lastErr = 'model'; continue;
    }
    if (!r.ok) return { error: 'gagal', status: 502 };
    const j = await r.json();
    const parts = j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
    const text = parts ? parts.map((p) => p.text || '').join('').trim() : '';
    if (!text) return { error: 'kosong', status: 502 };
    return { text };
  }
  return { error: lastErr, status: 502 };
}

function readBody(req) {
  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = null; } }
  return b;
}

module.exports = { ask, limited, ipOf, cleanData, dataBlock, readBody, txt };
