// "30m", "2h", "3j", "1sem" ou "1h30" -> minutes (null si invalide)
const UNITS = { m: 1, min: 1, h: 60, j: 1440, d: 1440, s: 10080, sem: 10080, w: 10080 };

function parseMinutes(input) {
    const str = String(input || '').trim().toLowerCase().replace(/\s+/g, '');
    if (!str) return null;
    if (/^\d+$/.test(str)) return Number(str);                 // nombre seul = minutes
    const m1 = str.match(/^(\d+)h(\d{1,2})$/);                 // 1h30
    if (m1) return Number(m1[1]) * 60 + Number(m1[2]);
    const re = /(\d+)(sem|min|m|h|j|d|s|w)/g;
    let total = 0, used = 0, m;
    while ((m = re.exec(str))) { total += Number(m[1]) * UNITS[m[2]]; used += m[0].length; }
    return used === str.length && total > 0 ? total : null;
}

function format(minutes) {
    if (minutes % 10080 === 0) return `${minutes / 10080} sem.`;
    if (minutes % 1440 === 0) return `${minutes / 1440} j`;
    if (minutes % 60 === 0) return `${minutes / 60} h`;
    return `${minutes} min`;
}

module.exports = { parseMinutes, format };
