// Graphiques de la commande /dev-stats, dessinés avec @napi-rs/canvas (aucune dépendance en plus).
const path = require('path');
const canvas = require('@napi-rs/canvas');

const FONTS = path.join(__dirname, '..', 'assets', 'fonts');
for (const [file, name] of [['circularstd-black.otf', 'circular-std'], ['notosans-black.ttf', 'noto-sans'], ['notoemoji-bold.ttf', 'noto-emoji'], ['notosans-jp-black.ttf', 'noto-sans-jp'], ['notosans-kr-black.ttf', 'noto-sans-kr']]) {
    try { if (!canvas.GlobalFonts.has(name)) canvas.GlobalFonts.registerFromPath(path.join(FONTS, file), name); } catch { /* police déjà chargée */ }
}
const FONT = 'circular-std, noto-emoji, noto-sans-jp, noto-sans, noto-sans-kr';

const C = { bg: '#1e1f22', panel: '#2b2d31', line: '#3f4147', text: '#f2f3f5', mute: '#949ba4', join: '#23a55a', leave: '#f0b232', accent: '#5865f2', bad: '#f23f43' };

const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n ?? 0);
const cut = (s, max) => { const a = Array.from(String(s ?? '')); return a.length > max ? `${a.slice(0, max - 1).join('')}…` : a.join(''); };

function round(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function panel(ctx, x, y, w, h, title) {
    ctx.fillStyle = C.panel; round(ctx, x, y, w, h, 14); ctx.fill();
    if (title) { ctx.fillStyle = C.text; ctx.font = `700 17px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(title, x + 20, y + 30); }
}

function text(ctx, str, x, y, { size = 13, color = C.mute, align = 'left', baseline = 'alphabetic' } = {}) {
    ctx.font = `${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = baseline;
    ctx.fillText(str, x, y);
}

function niceMax(v) {
    if (v <= 100) return Math.max(4, Math.ceil(v / 4) * 4); // graduations entières (4 intervalles)
    const p = 10 ** Math.floor(Math.log10(v)); const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

// Cartes de chiffres clés : [[valeur, légende], ...]
function kpis(ctx, x, y, w, h, cells) {
    const gap = 14, cw = (w - gap * (cells.length - 1)) / cells.length;
    cells.forEach(([value, label], i) => {
        const cx = x + i * (cw + gap);
        panel(ctx, cx, y, cw, h);
        text(ctx, String(value), cx + 20, y + h * 0.58, { size: 34, color: C.text });
        text(ctx, label, cx + 20, y + h * 0.58 + 26, { size: 13 });
    });
}

// Barres groupées : labels[], series = [{ name, color, values[] }]
function groupedBars(ctx, x, y, w, h, title, labels, series) {
    panel(ctx, x, y, w, h, title);
    // légende
    let lx = x + w - 20;
    [...series].reverse().forEach((s) => {
        ctx.font = `13px ${FONT}`; const tw = ctx.measureText(s.name).width;
        text(ctx, s.name, lx, y + 29, { align: 'right' });
        ctx.fillStyle = s.color; round(ctx, lx - tw - 18, y + 19, 10, 10, 3); ctx.fill();
        lx -= tw + 40;
    });
    const px = x + 52, py = y + 54, pw = w - 52 - 20, ph = h - 54 - 34;
    const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
    for (let i = 0; i <= 4; i++) {
        const gy = py + ph - (ph * i) / 4;
        ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, gy); ctx.lineTo(px + pw, gy); ctx.stroke();
        text(ctx, fmt(Math.round((max * i) / 4)), px - 10, gy, { align: 'right', baseline: 'middle', size: 12 });
    }
    const slot = pw / labels.length, bw = Math.min(16, (slot - 8) / series.length);
    labels.forEach((l, i) => {
        const cx = px + slot * i + slot / 2, start = cx - (bw * series.length) / 2;
        series.forEach((s, j) => {
            const v = s.values[i], bh = (ph * v) / max;
            if (v > 0) { ctx.fillStyle = s.color; round(ctx, start + j * bw, py + ph - bh, bw - 2, Math.max(bh, 3), 3); ctx.fill(); }
        });
        if (labels.length <= 16 || i % 2 === 0) text(ctx, l, cx, py + ph + 20, { align: 'center', size: 12 });
    });
}

// Barres horizontales : items = [{ label, value }]
function hBars(ctx, x, y, w, h, title, items, color = C.accent, empty = 'Aucune donnée.') {
    panel(ctx, x, y, w, h, title);
    if (!items.length) return text(ctx, empty, x + 20, y + 70, { size: 14 });
    const top = y + 50, rowH = Math.min(34, (h - 64) / items.length), labelW = Math.min(190, w * 0.38), max = Math.max(1, ...items.map((i) => i.value));
    items.forEach((it, i) => {
        const ry = top + i * rowH, mid = ry + rowH / 2;
        text(ctx, cut(it.label, 22), x + 20, mid, { baseline: 'middle', size: 13, color: C.text });
        const bx = x + 20 + labelW, bwMax = w - 20 - labelW - 20 - 70, bw = Math.max(4, (bwMax * it.value) / max);
        ctx.fillStyle = C.bg; round(ctx, bx, mid - 7, bwMax, 14, 7); ctx.fill();
        ctx.fillStyle = color; round(ctx, bx, mid - 7, bw, 14, 7); ctx.fill();
        text(ctx, fmt(it.value), x + w - 20, mid, { align: 'right', baseline: 'middle', size: 13, color: C.text });
    });
}

function create(w, h, title, subtitle) {
    const c = canvas.createCanvas(w, h), ctx = c.getContext('2d');
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, w, h);
    text(ctx, title, 28, 44, { size: 24, color: C.text });
    text(ctx, subtitle, w - 28, 44, { size: 13, align: 'right' });
    return { c, ctx, png: () => c.encode('png') };
}

module.exports = { C, create, kpis, groupedBars, hBars, fmt, cut };
