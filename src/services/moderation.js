const { PermissionFlagsBits } = require('discord.js');
const { createStore } = require('../database/store');
const guildConfig = require('../database/guildConfig');
const logger = require('./logger');

// cases : historique des sanctions ; counters : numéro de dossier par serveur ; bans : bannissements temporaires
const store = createStore('moderation', () => ({ cases: [], counters: {}, bans: [] }));
const db = store.data;
db.cases ||= []; db.counters ||= {}; db.bans ||= [];

const MAX_TIMEOUT_MIN = 28 * 24 * 60; // limite Discord
const LABEL = { warn: 'Avertissement', unwarn: 'Avertissement retiré', mute: 'Mute', unmute: 'Fin de mute', kick: 'Expulsion', ban: 'Bannissement', unban: 'Débannissement', clear: 'Nettoyage' };
const COLOR = { warn: logger.COLORS.yellow, unwarn: logger.COLORS.blue, mute: logger.COLORS.orange, unmute: logger.COLORS.green, kick: logger.COLORS.orange, ban: logger.COLORS.red, unban: logger.COLORS.green, clear: logger.COLORS.blue };

function addCase(guildId, c) {
    const id = (db.counters[guildId] = (db.counters[guildId] || 0) + 1);
    const entry = { id, guildId, at: Date.now(), ...c };
    db.cases.push(entry);
    if (db.cases.length > 20000) db.cases.splice(0, db.cases.length - 20000);
    store.save();
    return entry;
}

const activeWarns = (guildId, userId) =>
    db.cases.filter((c) => c.guildId === guildId && c.userId === userId && c.type === 'warn' && !c.removed);

const recent = (guildId, n = 15) =>
    db.cases.filter((c) => c.guildId === guildId).slice(-n).reverse();

const history = (guildId, userId, n = 10) =>
    db.cases.filter((c) => c.guildId === guildId && c.userId === userId).slice(-n).reverse();

const reasonOf = (r) => String(r || 'Aucune raison donnée').trim().slice(0, 400);
const humanDuration = (min) => !min ? 'définitif' : min % 1440 === 0 ? `${min / 1440} j` : min % 60 === 0 ? `${min / 60} h` : `${min} min`;

// Vérifie que le modérateur et le bot peuvent agir sur la cible. Renvoie un message d'erreur ou null.
function hierarchyError(guild, moderatorId, target) {
    if (!target) return null; // utilisateur absent du serveur (ban par id)
    if (target.id === guild.ownerId) return 'Impossible : c\'est le propriétaire du serveur.';
    if (target.id === guild.client.user.id) return 'Je ne peux pas me sanctionner moi-même.';
    if (target.id === moderatorId) return 'Tu ne peux pas te sanctionner toi-même.';
    const me = guild.members.me;
    if (me && target.roles.highest.position >= me.roles.highest.position) return 'Le rôle de ce membre est supérieur ou égal à celui du bot.';
    if (moderatorId !== guild.ownerId) {
        const mod = guild.members.cache.get(moderatorId);
        if (mod && target.roles.highest.position >= mod.roles.highest.position) return 'Le rôle de ce membre est supérieur ou égal au tien.';
    }
    return null;
}

async function dm(user, guild, entry) {
    const { moderation } = guildConfig.get(guild.id);
    if (!moderation.dmUser) return;
    const extra = entry.minutes !== undefined && entry.type !== 'warn' ? `\nDurée : ${humanDuration(entry.minutes)}` : '';
    await user.send(`**${guild.name}** · ${LABEL[entry.type]}\nRaison : ${entry.reason}${extra}`).catch(() => {});
}

async function log(guild, entry, user, mod) {
    const e = logger.makeEmbed(COLOR[entry.type] || logger.COLORS.blue, `${LABEL[entry.type]} · dossier #${entry.id}`)
        .addFields(
            { name: 'Membre', value: `<@${entry.userId}> (${user?.tag || entry.userId})`, inline: true },
            { name: 'Modérateur', value: mod ? `<@${mod}>` : 'Bot (palier automatique)', inline: true }
        );
    if (entry.minutes !== undefined && ['mute', 'ban'].includes(entry.type)) e.addFields({ name: 'Durée', value: humanDuration(entry.minutes), inline: true });
    e.addFields({ name: 'Raison', value: entry.reason });
    await logger.sendLog(guild, 'moderation', e);
}

// --- Actions ---
async function mute(guild, user, modId, minutes, reason, { auto = false } = {}) {
    const member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id).catch(() => null);
    if (!member) throw new Error('Ce membre n\'est pas sur le serveur.');
    if (!auto) { const err = hierarchyError(guild, modId, member); if (err) throw new Error(err); }
    const mins = Math.min(Math.max(1, minutes), MAX_TIMEOUT_MIN);
    const r = reasonOf(reason);
    await member.timeout(mins * 60000, r.slice(0, 500));
    const entry = addCase(guild.id, { type: 'mute', userId: user.id, modId: auto ? null : modId, reason: r, minutes: mins });
    await dm(user, guild, entry); await log(guild, entry, user, auto ? null : modId);
    return entry;
}

async function unmute(guild, user, modId, reason) {
    const member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id).catch(() => null);
    if (!member) throw new Error('Ce membre n\'est pas sur le serveur.');
    if (!member.isCommunicationDisabled()) throw new Error('Ce membre n\'est pas en mute.');
    await member.timeout(null, reasonOf(reason).slice(0, 500));
    const entry = addCase(guild.id, { type: 'unmute', userId: user.id, modId, reason: reasonOf(reason) });
    await log(guild, entry, user, modId);
    return entry;
}

async function kick(guild, user, modId, reason) {
    const member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id).catch(() => null);
    if (!member) throw new Error('Ce membre n\'est pas sur le serveur.');
    const err = hierarchyError(guild, modId, member); if (err) throw new Error(err);
    const r = reasonOf(reason);
    const entry = addCase(guild.id, { type: 'kick', userId: user.id, modId, reason: r });
    await dm(user, guild, entry); // avant l'expulsion, sinon le MP n'est plus possible
    await member.kick(r.slice(0, 500));
    await log(guild, entry, user, modId);
    return entry;
}

async function ban(guild, user, modId, minutes, reason, { auto = false, deleteDays = 0 } = {}) {
    const member = guild.members.cache.get(user.id);
    if (!auto) { const err = hierarchyError(guild, modId, member); if (err) throw new Error(err); }
    else if (member && hierarchyError(guild, null, member)) throw new Error('Palier automatique : hiérarchie insuffisante pour bannir ce membre.');
    const r = reasonOf(reason);
    const entry = addCase(guild.id, { type: 'ban', userId: user.id, modId: auto ? null : modId, reason: r, minutes: minutes || 0 });
    await dm(user, guild, entry);
    await guild.members.ban(user.id, { reason: r.slice(0, 500), deleteMessageSeconds: Math.min(7, Math.max(0, deleteDays)) * 86400 });
    db.bans = db.bans.filter((b) => !(b.guildId === guild.id && b.userId === user.id));
    if (minutes > 0) db.bans.push({ guildId: guild.id, userId: user.id, until: Date.now() + minutes * 60000 });
    store.save();
    await log(guild, entry, user, auto ? null : modId);
    return entry;
}

async function unban(guild, userId, modId, reason) {
    const banned = await guild.bans.fetch(userId).catch(() => null);
    if (!banned) throw new Error('Cet utilisateur n\'est pas banni.');
    await guild.bans.remove(userId, reasonOf(reason).slice(0, 500));
    db.bans = db.bans.filter((b) => !(b.guildId === guild.id && b.userId === userId));
    const entry = addCase(guild.id, { type: 'unban', userId, modId, reason: reasonOf(reason) });
    await log(guild, entry, banned.user, modId);
    return entry;
}

// Avertissement + paliers automatiques (le palier se déclenche quand le total atteint exactement N)
async function warn(guild, user, modId, reason) {
    const member = guild.members.cache.get(user.id) || await guild.members.fetch(user.id).catch(() => null);
    if (!member) throw new Error('Ce membre n\'est pas sur le serveur.');
    const err = hierarchyError(guild, modId, member); if (err) throw new Error(err);

    const entry = addCase(guild.id, { type: 'warn', userId: user.id, modId, reason: reasonOf(reason) });
    await dm(user, guild, entry); await log(guild, entry, user, modId);
    const total = activeWarns(guild.id, user.id).length;

    let sanction = null;
    const { moderation } = guildConfig.get(guild.id);
    const tier = moderation.autoSanctions ? moderation.tiers.find((t) => t.count === total) : null;
    if (tier) {
        const why = `Palier automatique : ${total} infractions`;
        try {
            sanction = tier.action === 'ban'
                ? await ban(guild, user, null, tier.hours * 60, why, { auto: true })
                : await mute(guild, user, null, tier.hours * 60, why, { auto: true });
        } catch (e) { console.log(`[MODERATION] palier non appliqué : ${e.message}`); }
    }
    return { entry, total, sanction };
}

function unwarn(guild, userId, caseId, modId) {
    const c = db.cases.find((x) => x.guildId === guild.id && x.id === caseId && x.type === 'warn' && x.userId === userId);
    if (!c) throw new Error('Avertissement introuvable pour ce membre.');
    if (c.removed) throw new Error('Cet avertissement est déjà retiré.');
    c.removed = true;
    store.save();
    const entry = addCase(guild.id, { type: 'unwarn', userId, modId, reason: `Dossier #${caseId} retiré` });
    log(guild, entry, null, modId);
    return entry;
}

async function sweep(client) {
    const now = Date.now();
    const due = db.bans.filter((b) => b.until <= now);
    if (!due.length) return;
    for (const b of due) {
        const guild = client.guilds.cache.get(b.guildId);
        if (guild) {
            const done = await guild.bans.remove(b.userId, 'Fin du bannissement temporaire').then(() => true).catch((e) => e.code === 10026); // 10026 : déjà débanni
            if (done) {
                const entry = addCase(b.guildId, { type: 'unban', userId: b.userId, modId: null, reason: 'Fin du bannissement temporaire' });
                await log(guild, entry, null, null);
            } else continue; // erreur temporaire : on réessaie au prochain passage
        }
        db.bans = db.bans.filter((x) => x !== b);
    }
    store.save();
}

module.exports = { mute, unmute, kick, ban, unban, warn, unwarn, activeWarns, recent, history, sweep, hierarchyError, humanDuration, LABEL, MAX_TIMEOUT_MIN };
