// Génération de la carte de bienvenue (basée sur WelCard, sans dépendance à color-thief / node-canvas).
const path = require('path');
const canvas = require('@napi-rs/canvas');

const RES = path.join(__dirname, '..', 'assets');
const FONTS = path.join(RES, 'fonts');

canvas.GlobalFonts.registerFromPath(path.join(FONTS, 'circularstd-black.otf'), 'circular-std');
canvas.GlobalFonts.registerFromPath(path.join(FONTS, 'notosans-jp-black.ttf'), 'noto-sans-jp');
canvas.GlobalFonts.registerFromPath(path.join(FONTS, 'notosans-black.ttf'), 'noto-sans');
canvas.GlobalFonts.registerFromPath(path.join(FONTS, 'notoemoji-bold.ttf'), 'noto-emoji');
canvas.GlobalFonts.registerFromPath(path.join(FONTS, 'notosans-kr-black.ttf'), 'noto-sans-kr');

const FONT_STACK = 'circular-std, noto-emoji, noto-sans-jp, noto-sans, noto-sans-kr';
const FALLBACK_COLOR = '03fc7f';

let backgroundPromise = null;
const getBackground = () => (backgroundPromise ||= canvas.loadImage(path.join(RES, 'background.png')));

const truncate = (text, max = 15) => {
    const chars = Array.from(String(text ?? ''));
    return chars.length > max ? `${chars.slice(0, max).join('')}...` : chars.join('');
};

const toHex = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');

// Couleur dominante de l'avatar (+ luminosité), en hexadécimal sans le #
function dominantColor(image, brightness) {
    try {
        const size = 48;
        const c = canvas.createCanvas(size, size);
        const ctx = c.getContext('2d');
        ctx.drawImage(image, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
            const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
            if (a < 128) continue;
            const sum = r + g + b;
            if (sum < 60 || sum > 720) continue; // ignore le quasi noir / quasi blanc
            const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
            buckets.set(key, (buckets.get(key) || 0) + 1);
        }
        if (!buckets.size) return FALLBACK_COLOR;

        const [best] = [...buckets.entries()].sort((x, y) => y[1] - x[1])[0];
        const r = ((best >> 8) & 15) * 16 + 8;
        const g = ((best >> 4) & 15) * 16 + 8;
        const b = (best & 15) * 16 + 8;
        return `${toHex(r + brightness)}${toHex(g + brightness)}${toHex(b + brightness)}`;
    } catch {
        return FALLBACK_COLOR;
    }
}

async function loadAvatar({ avatarBuffer, avatarUrl }) {
    if (avatarBuffer) return canvas.loadImage(avatarBuffer);
    const res = await fetch(avatarUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`Avatar introuvable (${res.status})`);
    return canvas.loadImage(Buffer.from(await res.arrayBuffer()));
}

/**
 * @param {object} o
 * @param {string} o.title       Titre (ex : "Bienvenue")
 * @param {string} o.username    Pseudo du membre
 * @param {string} o.server      Nom du serveur
 * @param {string} [o.avatarUrl] URL de l'avatar
 * @param {Buffer} [o.avatarBuffer] Avatar déjà téléchargé (prioritaire)
 * @param {string} [o.color]     "auto" ou hexadécimal (ex : "5865f2")
 * @param {number} [o.brightness] Ajustement de luminosité de la couleur auto
 * @returns {Promise<Buffer>} PNG 1280x450
 */
async function buildCard({ title, username, server, avatarUrl, avatarBuffer, color = 'auto', brightness = 50 }) {
    const [background, avatar] = await Promise.all([getBackground(), loadAvatar({ avatarBuffer, avatarUrl })]);

    const titleColor = /^#?[0-9a-f]{6}$/i.test(color) ? color.replace('#', '') : dominantColor(avatar, brightness);

    // Avatar carré aux coins arrondis
    const thumb = canvas.createCanvas(564, 564);
    const tctx = thumb.getContext('2d');
    const r = 45;
    tctx.beginPath();
    tctx.moveTo(r, 0);
    tctx.arcTo(thumb.width, 0, thumb.width, thumb.height, r);
    tctx.arcTo(thumb.width, thumb.height, 0, thumb.height, r);
    tctx.arcTo(0, thumb.height, 0, 0, r);
    tctx.arcTo(0, 0, thumb.width, 0, r);
    tctx.closePath();
    tctx.clip();
    const side = Math.min(avatar.width, avatar.height);
    tctx.drawImage(avatar, (avatar.width - side) / 2, (avatar.height - side) / 2, side, side, 0, 0, thumb.width, thumb.height);

    const image = canvas.createCanvas(1280, 450);
    const ctx = image.getContext('2d');
    ctx.drawImage(background, 0, 0, 1280, 450);

    ctx.fillStyle = `#${titleColor}`;
    ctx.font = `75px ${FONT_STACK}`;
    ctx.fillText(truncate(title), 70, 120);

    ctx.fillStyle = '#b8b8b8';
    ctx.font = `50px ${FONT_STACK}`;
    ctx.fillText(truncate(username), 75, 190);

    ctx.font = `30px ${FONT_STACK}`;
    ctx.fillText(truncate(server, 25), 75, 380);

    ctx.drawImage(thumb, 837, 8, 435, 435);

    return image.toBuffer('image/png');
}

module.exports = { buildCard };
