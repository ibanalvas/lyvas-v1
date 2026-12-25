const { createStore } = require('../database/store');
const guildConfig = require('../database/guildConfig');
const { assignableRole, assignRole } = require('./welcome');

// users : { [guildId]: { [userId]: { xp, last } } }
const store = createStore('levels', () => ({ users: {} }));
const users = store.data.users;

// XP nécessaire pour passer du niveau n au suivant
const need = (n) => 5 * n * n + 50 * n + 100;

function levelOf(totalXp) {
    let level = 0, left = totalXp;
    while (left >= need(level)) { left -= need(level); level++; }
    return { level, current: left, needed: need(level) };
}

const entry = (guildId, userId) => (users[guildId] ||= {})[userId];

function top(guildId, n = 10) {
    return Object.entries(users[guildId] || {})
        .map(([id, u]) => ({ id, xp: u.xp }))
        .sort((a, b) => b.xp - a.xp)
        .slice(0, n);
}

function rankOf(guildId, userId) {
    const u = entry(guildId, userId);
    if (!u) return null;
    const all = Object.values(users[guildId]);
    return 1 + all.filter((x) => x.xp > u.xp).length;
}

const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

async function applyRewards(member, level, cfg) {
    const me = member.guild.members.me;
    for (const r of cfg.rewards) {
        if (level < r.level || member.roles.cache.has(r.roleId)) continue;
        if (!assignableRole(member.guild, me, r.roleId)) continue;
        await assignRole(member, r.roleId).catch(() => {});
    }
}

// Appelé à chaque message : gain d'XP avec délai entre deux gains
async function onMessage(message) {
    if (!message.inGuild() || message.author.bot || message.webhookId) return;
    const { levels: cfg } = guildConfig.get(message.guildId);
    if (!cfg.enabled) return;

    const now = Date.now();
    const u = (users[message.guildId] ||= {})[message.author.id] ||= { xp: 0, last: 0 };
    if (now - u.last < cfg.cooldown * 1000) return;
    u.last = now;

    const before = levelOf(u.xp).level;
    u.xp += rand(Math.min(cfg.xpMin, cfg.xpMax), Math.max(cfg.xpMin, cfg.xpMax));
    const after = levelOf(u.xp).level;
    store.save();
    if (after <= before) return;

    const member = message.member;
    if (member) await applyRewards(member, after, cfg);

    const channel = (cfg.channelId && message.guild.channels.cache.get(cfg.channelId)) || message.channel;
    const me = message.guild.members.me;
    if (!channel.isTextBased() || !channel.permissionsFor(me)?.has('SendMessages')) return;
    const text = cfg.message
        .replaceAll('{user}', `<@${message.author.id}>`)
        .replaceAll('{level}', String(after))
        .replaceAll('{server}', message.guild.name)
        .slice(0, 1000);
    channel.send({ content: text, allowedMentions: { users: [message.author.id] } }).catch(() => {});
}

function setXp(guildId, userId, xp) {
    const u = (users[guildId] ||= {})[userId] ||= { xp: 0, last: 0 };
    u.xp = Math.max(0, Math.floor(xp));
    store.save();
}

module.exports = { levelOf, need, top, rankOf, entry, onMessage, setXp, applyRewards };
