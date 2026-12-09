/*
 * DOAL FOODS — original dish illustrations, drawn in code (no stock photos).
 * DOAL.art(dish) returns an SVG string. A dish photo uploaded by the owner replaces it.
 */
(function (global) {
  'use strict';
  // tiny seeded random so every dish always draws the same
  function rng(seed) { let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function grains(r, cx, cy, rx, ry, n, colors, w, h) {
    let o = '';
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d, rot = Math.round(r() * 180);
      o += '<ellipse cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" rx="' + w + '" ry="' + h + '" fill="' + colors[Math.floor(r() * colors.length)] + '" transform="rotate(' + rot + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
    }
    return o;
  }
  function blobs(r, cx, cy, rx, ry, n, colors, min, max) {
    let o = '';
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r());
      const x = cx + Math.cos(a) * rx * d, y = cy + Math.sin(a) * ry * d, s = min + r() * (max - min);
      o += '<rect x="' + (x - s / 2).toFixed(1) + '" y="' + (y - s / 2).toFixed(1) + '" width="' + s.toFixed(1) + '" height="' + (s * 0.85).toFixed(1) + '" rx="' + (s * 0.3).toFixed(1) + '" fill="' + colors[Math.floor(r() * colors.length)] + '" transform="rotate(' + Math.round(r() * 90) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')"/>';
    }
    return o;
  }
  function specks(r, cx, cy, rx, ry, n, colors, size) {
    let o = '';
    for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()); o += '<circle cx="' + (cx + Math.cos(a) * rx * d).toFixed(1) + '" cy="' + (cy + Math.sin(a) * ry * d).toFixed(1) + '" r="' + (size * (0.6 + r() * 0.8)).toFixed(1) + '" fill="' + colors[Math.floor(r() * colors.length)] + '"/>'; }
    return o;
  }
  function leaf(x, y, s, rot, c) { return '<path d="M0 0 C' + s * 0.4 + ' ' + -s * 0.35 + ' ' + s * 0.9 + ' ' + -s * 0.2 + ' ' + s + ' 0 C' + s * 0.9 + ' ' + s * 0.2 + ' ' + s * 0.4 + ' ' + s * 0.35 + ' 0 0Z" fill="' + c + '" transform="translate(' + x + ' ' + y + ') rotate(' + rot + ')"/>'; }

  const SAUCE = '#b5260f', OIL = '#d9480f';

  const FOOD = {
    jollof: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#c2410c"/>' + grains(r, 120, 80, 62, 40, 260, ['#e8590c', '#d9480f', '#f76707', '#c2410c', '#fd7e14'], 3.2, 1.3) + leaf(150, 62, 18, -30, '#2f9e44') + specks(r, 100, 95, 20, 10, 6, ['#fab005'], 2),
    fried: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#e9b949"/>' + grains(r, 120, 80, 62, 40, 240, ['#f2c94c', '#f6d365', '#e6b325', '#fff3bf'], 3.2, 1.3) + specks(r, 120, 80, 58, 36, 26, ['#2f9e44', '#40c057'], 2.4) + specks(r, 120, 80, 58, 36, 18, ['#f76707'], 2.2) + specks(r, 120, 80, 50, 30, 10, ['#ffa8a8'], 3.2),
    white: r => '<ellipse cx="105" cy="80" rx="52" ry="40" fill="#f1f3f5"/>' + grains(r, 105, 80, 48, 36, 200, ['#ffffff', '#f8f9fa', '#e9ecef', '#f3e9d2'], 3, 1.2) + '<ellipse cx="160" cy="78" rx="32" ry="26" fill="#2b2a12"/>' + specks(r, 160, 78, 28, 22, 22, ['#5c5c1f', '#a61e4d', OIL, '#3d3d14'], 2.6) + '<ellipse cx="160" cy="70" rx="14" ry="6" fill="' + OIL + '" opacity=".55"/>',
    beans: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#7a4a24"/>' + grains(r, 120, 80, 62, 40, 150, ['#8b5a2b', '#9c6644', '#6f4518', '#a47148'], 4.2, 2.6) + '<path d="M78 70 Q110 52 150 66 Q170 76 160 92" stroke="' + OIL + '" stroke-width="6" fill="none" opacity=".7" stroke-linecap="round"/>',
    porridge: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#e67700"/>' + blobs(r, 120, 80, 56, 36, 26, ['#fcc419', '#fab005', '#ffd43b', '#f59f00'], 9, 16) + specks(r, 120, 80, 58, 38, 22, [SAUCE, OIL], 2.4) + leaf(98, 64, 16, 20, '#2f9e44'),
    eforiro: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#1f5f2c"/>' + specks(r, 120, 80, 62, 40, 120, ['#2b8a3e', '#2f9e44', '#37b24d', '#1e6b2f'], 4) + specks(r, 120, 80, 58, 36, 30, [SAUCE, OIL], 2.6) + blobs(r, 120, 80, 40, 24, 7, ['#8c3a1a', '#a0522d'], 9, 13),
    egusi: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#d4a017"/>' + blobs(r, 120, 80, 58, 38, 40, ['#f1d27a', '#e9c46a', '#f4e1a1', '#d9b44a'], 6, 11) + specks(r, 120, 80, 58, 38, 30, ['#2b8a3e', '#40c057'], 3) + specks(r, 120, 80, 50, 30, 14, [SAUCE], 2.4),
    chicken: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="' + SAUCE + '"/>' + [[95, 68, -20], [140, 70, 25], [112, 96, 10], [152, 96, -35]].map(p => '<g transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + p[2] + ')"><ellipse cx="0" cy="0" rx="17" ry="12" fill="#9c3a10"/><ellipse cx="-3" cy="-3" rx="11" ry="6" fill="#c2541b" opacity=".8"/><rect x="14" y="-3" width="12" height="6" rx="3" fill="#f8f0e3"/><circle cx="27" cy="-3" r="3.5" fill="#f8f0e3"/><circle cx="27" cy="3" r="3.5" fill="#f8f0e3"/></g>').join('') + specks(r, 120, 80, 60, 38, 26, ['#e03131', '#2f9e44', '#fab005'], 2),
    beef: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="' + SAUCE + '"/>' + blobs(r, 120, 80, 54, 34, 16, ['#6b2b14', '#7f3518', '#5a2410', '#8c3a1a'], 13, 19) + specks(r, 120, 80, 60, 38, 28, ['#e03131', '#2f9e44', '#fab005'], 2),
    assorted: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#a61e1e"/>' + blobs(r, 120, 80, 54, 34, 9, ['#6b2b14', '#7f3518'], 13, 18) + blobs(r, 120, 80, 54, 34, 7, ['#f3e3c3', '#e8d5a9'], 10, 16) + blobs(r, 120, 80, 54, 34, 6, ['#d8b07a'], 9, 14) + specks(r, 120, 80, 60, 38, 20, [OIL, '#2f9e44'], 2.2),
    fish: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="' + SAUCE + '"/>' + [[100, 72, -12], [142, 90, 10]].map(p => '<g transform="translate(' + p[0] + ' ' + p[1] + ') rotate(' + p[2] + ')"><ellipse cx="0" cy="0" rx="28" ry="12" fill="#8a4b1f"/><path d="M26 0 L42 -11 L42 11Z" fill="#7a3f17"/><circle cx="-18" cy="-3" r="2.4" fill="#fff"/><circle cx="-18" cy="-3" r="1.1" fill="#222"/><path d="M-6 -9 Q2 0 -6 9 M4 -10 Q12 0 4 10" stroke="#b86b35" stroke-width="2" fill="none"/></g>').join('') + specks(r, 120, 80, 60, 38, 26, ['#e03131', '#2f9e44', '#fab005'], 2),
    goat: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="' + SAUCE + '"/>' + blobs(r, 120, 80, 54, 34, 14, ['#4a1f0e', '#5a2a12', '#6b3416'], 14, 21) + blobs(r, 120, 80, 50, 30, 5, ['#f1e3c8'], 7, 10) + specks(r, 120, 80, 60, 38, 26, ['#e03131', '#2f9e44', '#fab005'], 2),
    amala: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#d4a63a"/>' + '<path d="M120 40 C160 44 178 70 176 84 C150 74 140 110 120 118 Z" fill="#4c7a2a"/>' + specks(r, 150, 82, 18, 24, 26, ['#3f6b22', '#5c8a32', '#6e9a3a'], 2.8) + specks(r, 92, 92, 26, 18, 18, ['#e6b84a', '#c99a2e', SAUCE], 2.4) + '<ellipse cx="108" cy="72" rx="30" ry="22" fill="#5c4033"/><ellipse cx="100" cy="64" rx="14" ry="7" fill="#7a5a48" opacity=".7"/>',
    moinmoin: r => '<g transform="rotate(-8 120 80)">' + leaf(52, 80, 136, 0, '#2f7a2f') + '<path d="M60 80 L184 80" stroke="#7bbf6a" stroke-width="2"/><rect x="82" y="58" width="78" height="44" rx="18" fill="#e8590c"/><rect x="86" y="62" width="70" height="20" rx="10" fill="#f08c4a" opacity=".7"/>' + specks(r, 121, 82, 32, 14, 14, ['#ffd8a8', '#fff3bf', '#c92a2a'], 2.2) + '<ellipse cx="108" cy="80" rx="8" ry="6" fill="#fff9db"/><ellipse cx="108" cy="80" rx="3.5" ry="3" fill="#fcc419"/></g>',
    generic: r => '<ellipse cx="120" cy="80" rx="66" ry="44" fill="#d9480f"/>' + blobs(r, 120, 80, 56, 36, 20, ['#c2410c', '#e8590c', '#f08c4a', '#8c3a1a'], 9, 15) + specks(r, 120, 80, 58, 38, 22, ['#2f9e44', '#fab005'], 2.2)
  };
  const KEY = { jollof: 'jollof', fried: 'fried', ofada: 'white', beans: 'beans', porridge: 'porridge', eforiro: 'eforiro', egusi: 'egusi', pchicken: 'chicken', pbeef: 'beef', assorted: 'assorted', pfish: 'fish', pgoat: 'goat', amala: 'amala', moinmoin: 'moinmoin' };
  const BG = ['#fff4e6', '#ebfbee', '#fff9db', '#fff0f6', '#e7f5ff', '#f3f0ff'];

  function art(dish) {
    const k = dish.art && FOOD[dish.art] ? dish.art : (KEY[dish.id] || 'generic');
    const r = rng(dish.id + k), bg = BG[Math.abs(dish.id.length * 7 + k.length) % BG.length];
    const wood = k === 'moinmoin';
    return '<svg viewBox="0 0 240 160" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Illustration of ' + String(dish.name).replace(/[<>"&]/g, '') + '">' +
      '<rect width="240" height="160" fill="' + bg + '"/>' +
      '<g opacity=".35">' + specks(rng('bg' + dish.id), 120, 80, 130, 90, 26, ['#ffffff'], 3) + '</g>' +
      (wood ? '<rect x="28" y="34" width="184" height="96" rx="14" fill="#c8915b"/><path d="M36 54 H204 M36 80 H204 M36 106 H204" stroke="#b07a46" stroke-width="2"/>'
        : '<ellipse cx="124" cy="88" rx="86" ry="58" fill="#000" opacity=".08"/><ellipse cx="120" cy="80" rx="86" ry="58" fill="#ffffff"/><ellipse cx="120" cy="80" rx="74" ry="50" fill="#f1ede6"/>') +
      FOOD[k](r) + '</svg>';
  }

  /** Decorative header pattern (adire/ankara-inspired geometry, original). */
  function heroPattern() {
    let o = '<svg viewBox="0 0 1200 240" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><pattern id="adire" width="80" height="80" patternUnits="userSpaceOnUse">' +
      '<rect width="80" height="80" fill="#0f6b3a"/><circle cx="40" cy="40" r="22" fill="none" stroke="#1f8a4c" stroke-width="6"/><circle cx="40" cy="40" r="8" fill="#f59f00" opacity=".55"/>' +
      '<path d="M0 0 L12 12 M80 0 L68 12 M0 80 L12 68 M80 80 L68 68" stroke="#1f8a4c" stroke-width="5"/><circle cx="0" cy="40" r="4" fill="#ffd8a8" opacity=".5"/><circle cx="80" cy="40" r="4" fill="#ffd8a8" opacity=".5"/><circle cx="40" cy="0" r="4" fill="#ffd8a8" opacity=".5"/><circle cx="40" cy="80" r="4" fill="#ffd8a8" opacity=".5"/>' +
      '</pattern><linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#0b4f2b" stop-opacity=".97"/><stop offset=".55" stop-color="#0b4f2b" stop-opacity=".82"/><stop offset="1" stop-color="#0b4f2b" stop-opacity=".2"/></linearGradient></defs>' +
      '<rect width="1200" height="240" fill="url(#adire)"/><rect width="1200" height="240" fill="url(#fade)"/>';
    return o + '</svg>';
  }

  global.DOAL_ART = { art: art, heroPattern: heroPattern, kinds: Object.keys(FOOD) };
})(typeof window !== 'undefined' ? window : globalThis);
