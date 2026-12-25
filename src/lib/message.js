// Message de type Discohook : { content, embeds: [ { author, title, url, description, color, fields, thumbnail, image, footer, timestamp } ] }
// Tout ce qui vient du panel passe par sanitize() : limites Discord, URLs https uniquement.

const LIMITS = { content: 2000, title: 256, description: 4096, fields: 25, fieldName: 256, fieldValue: 1024, footer: 2048, author: 256, embeds: 10, total: 6000 };

const text = (v, max) => String(v ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);

function httpsUrl(v) {
    const s = String(v ?? '').trim();
    if (!s || s.length > 2000) return '';
    try { return new URL(s).protocol === 'https:' ? s : ''; } catch { return ''; }
}

function colorHex(v) {
    if (typeof v === 'number' && v >= 0 && v <= 0xffffff) return '#' + v.toString(16).padStart(6, '0');
    return /^#[0-9a-fA-F]{6}$/.test(v || '') ? v.toLowerCase() : '';
}

function cleanEmbed(e) {
    e = e && typeof e === 'object' ? e : {};
    const out = {
        author: { name: text(e.author?.name, LIMITS.author), url: httpsUrl(e.author?.url), icon_url: httpsUrl(e.author?.icon_url) },
        title: text(e.title, LIMITS.title),
        url: httpsUrl(e.url),
        description: text(e.description, LIMITS.description),
        color: colorHex(e.color),
        fields: (Array.isArray(e.fields) ? e.fields : []).slice(0, LIMITS.fields).map((f) => ({
            name: text(f?.name, LIMITS.fieldName),
            value: text(f?.value, LIMITS.fieldValue),
            inline: !!f?.inline
        })).filter((f) => f.name && f.value),
        thumbnail: httpsUrl(e.thumbnail?.url ?? e.thumbnail),
        image: httpsUrl(e.image?.url ?? e.image),
        footer: { text: text(e.footer?.text, LIMITS.footer), icon_url: httpsUrl(e.footer?.icon_url) },
        timestamp: !!e.timestamp
    };
    const empty = !out.author.name && !out.title && !out.description && !out.fields.length
        && !out.thumbnail && !out.image && !out.footer.text;
    return empty ? null : out;
}

const size = (e) => e.title.length + e.description.length + e.author.name.length + e.footer.text.length
    + e.fields.reduce((a, f) => a + f.name.length + f.value.length, 0);

// raw : objet ou chaîne JSON. Lève une Error lisible si le message est inutilisable.
function sanitize(raw, { allowEmpty = false } = {}) {
    let obj = raw;
    if (typeof raw === 'string') {
        try { obj = JSON.parse(raw); } catch { throw new Error('Message illisible (JSON invalide).'); }
    }
    obj = obj && typeof obj === 'object' ? obj : {};
    const embeds = (Array.isArray(obj.embeds) ? obj.embeds : []).slice(0, LIMITS.embeds).map(cleanEmbed).filter(Boolean);
    const payload = { content: text(obj.content, LIMITS.content), embeds };

    if (embeds.reduce((a, e) => a + size(e), 0) > LIMITS.total) {
        throw new Error('Embeds trop longs : 6 000 caractères au total, tous embeds confondus.');
    }
    if (!allowEmpty && !payload.content && !embeds.length) throw new Error('Le message est vide.');
    return payload;
}

// Remplace {variable} dans tous les textes ; les valeurs inconnues restent telles quelles.
function applyVariables(payload, vars) {
    const sub = (s) => String(s).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return {
        content: sub(payload.content),
        embeds: payload.embeds.map((e) => ({
            ...e,
            author: { ...e.author, name: sub(e.author.name), url: sub(e.author.url), icon_url: sub(e.author.icon_url) },
            title: sub(e.title), url: sub(e.url), description: sub(e.description),
            fields: e.fields.map((f) => ({ ...f, name: sub(f.name), value: sub(f.value) })),
            thumbnail: sub(e.thumbnail), image: sub(e.image),
            footer: { text: sub(e.footer.text), icon_url: sub(e.footer.icon_url) }
        }))
    };
}

// Corps JSON pour l'API Discord (webhook)
function toDiscord(payload) {
    const body = { content: payload.content || undefined, embeds: [] };
    for (const e of payload.embeds) {
        const emb = {};
        if (e.author.name) emb.author = { name: e.author.name, ...(e.author.url && { url: e.author.url }), ...(e.author.icon_url && { icon_url: e.author.icon_url }) };
        if (e.title) emb.title = e.title;
        if (e.url) emb.url = e.url;
        if (e.description) emb.description = e.description;
        if (e.color) emb.color = parseInt(e.color.slice(1), 16);
        if (e.fields.length) emb.fields = e.fields;
        if (e.thumbnail) emb.thumbnail = { url: e.thumbnail };
        if (e.image) emb.image = { url: e.image };
        if (e.footer.text) emb.footer = { text: e.footer.text, ...(e.footer.icon_url && { icon_url: e.footer.icon_url }) };
        if (e.timestamp) emb.timestamp = new Date().toISOString();
        body.embeds.push(emb);
    }
    return body;
}

// Date et heure en français (fuseau de Paris) pour les variables {date} et {heure}
function frNow() {
    const now = new Date();
    return {
        date: now.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' }),
        heure: now.toLocaleTimeString('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' })
    };
}

// Variables disponibles dans les annonces et le règlement
function buildVars(client, guild, userName) {
    const config = require('../config');
    return { server: guild.name, bot: client.user?.username || 'Bot', site: config.links?.support || '', user: userName, ...frNow() };
}

module.exports = { buildVars, LIMITS, sanitize, applyVariables, toDiscord, frNow };
