const { AuditLogEvent, PermissionFlagsBits: P, PermissionsBitField } = require('discord.js');
const config = require('../config');
const guildConfig = require('../database/guildConfig');
const { getClient } = require('../database/supabase');
const logger = require('./logger');

// Anti-raid (inspiré de DavalarProtect, réécrit) : tous les réglages sont dans Supabase (bot_guild_settings),
// chaque sanction est aussi enregistrée dans bot_security_events.

const MODULES = [
    { key: 'antibot',     label: 'Anti-bot',        hint: 'Bannit les bots ajoutés par un membre non autorisé.' },
    { key: 'antiwebhook', label: 'Anti-webhook',    hint: 'Supprime les webhooks créés par un membre non autorisé.' },
    { key: 'antiban',     label: 'Anti-ban',        hint: 'Annule les bannissements en masse et bannit leur auteur.' },
    { key: 'antichannel', label: 'Anti-salons',     hint: 'Annule les créations / suppressions de salons en masse.' },
    { key: 'antirole',    label: 'Anti-rôles',      hint: 'Annule les créations / suppressions de rôles en masse.' },
    { key: 'antiguild',   label: 'Anti-serveur',    hint: 'Annule le changement de nom ou d\'icône du serveur.' },
    { key: 'antiperm',    label: 'Anti-permissions', hint: 'Annule l\'ajout de permissions dangereuses à un rôle ou un membre.' },
    { key: 'antispam',    label: 'Anti-spam',       hint: 'Supprime les messages en rafale et expulse l\'auteur.' },
    { key: 'antijoin',    label: 'Anti-join',       hint: 'Active le mode raid quand trop de membres arrivent d\'un coup.' },
    { key: 'antilink',    label: 'Anti-liens',      hint: 'Supprime les liens envoyés par les membres.' },
    { key: 'antiinvite',  label: 'Anti-invitations', hint: 'Supprime les invitations Discord envoyées par les membres.' }
];
const EXCEPTION_MODULES = ['antispam', 'antilink', 'antiinvite'];

// Permissions qu'un membre non autorisé ne doit pas pouvoir s'attribuer
const DANGEROUS = [P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.ManageWebhooks, P.BanMembers, P.KickMembers];

const settings = (guild) => guildConfig.get(guild.id).security;
const isActive = (guild, module) => !!settings(guild).modules[module];
const dangerousIn = (permissions) => DANGEROUS.filter((p) => permissions.has(p));
const isException = (guild, module, channelId) => settings(guild).exceptions[module]?.includes(channelId);

// Le propriétaire, le bot et la liste blanche ne sont jamais sanctionnés
function isExempt(guild, userId) {
    return userId === guild.client.user.id || userId === guild.ownerId || settings(guild).whitelist.includes(userId);
}

// Qui a fait l'action ? (journal d'audit : il faut la permission « Voir les logs du serveur »)
async function findEntry(guild, type, { targetId = null, maxAge = 20000, delay = 1200 } = {}) {
    if (!guild.members.me?.permissions.has(P.ViewAuditLog)) return null;
    if (delay) await new Promise((r) => setTimeout(r, delay));
    try {
        const logs = await guild.fetchAuditLogs({ type, limit: 10 });
        return logs.entries.find((e) => (!targetId || e.targetId === targetId) && Date.now() - e.createdTimestamp < maxAge) || null;
    } catch (e) {
        console.log(`[SECURITY] Journal d'audit illisible sur ${guild.name} : ${e.message}`);
        return null;
    }
}

// Compteur à fenêtre fixe : renvoie les éléments cumulés pour la clé
const buckets = new Map();
function hit(key, windowMs, item) {
    let b = buckets.get(key);
    if (!b) {
        b = { items: [], timer: setTimeout(() => buckets.delete(key), windowMs) };
        b.timer.unref?.();
        buckets.set(key, b);
    }
    b.items.push(item);
    return b.items;
}
const reset = (key) => { const b = buckets.get(key); if (b) { clearTimeout(b.timer); buckets.delete(key); } };

// Compte une action de masse ; renvoie les éléments cumulés quand le seuil est atteint (puis repart de zéro)
function massAction(guild, kind, executorId, item) {
    const { massActionThreshold, massActionWindowMs } = config.security;
    const key = `${kind}:${guild.id}:${executorId}`;
    const items = hit(key, massActionWindowMs, item);
    if (items.length < massActionThreshold) return null;
    reset(key);
    return items;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ban(guild, userId, reason) {
    try {
        await guild.members.ban(userId, { reason: `[ANTI-RAID] ${reason}` });
        return true;
    } catch (e) {
        console.log(`[SECURITY] Bannissement de ${userId} impossible sur ${guild.name} : ${e.message}`);
        return false;
    }
}

const dm = (user, text) => user?.send?.(text).catch(() => {});

// Trace d'une action : Supabase + salon de logs du serveur
async function record(guild, { module, executorId = null, targetId = null, action, detail = '', color = logger.COLORS.red }) {
    try {
        const { error } = await getClient().from('bot_security_events').insert({
            guild_id: guild.id, module, executor_id: executorId, target_id: targetId, action, detail: String(detail).slice(0, 500)
        });
        if (error) console.log(`[SECURITY] Supabase : ${error.message}`);
    } catch (e) {
        console.log(`[SECURITY] Supabase : ${e.message}`);
    }
    const label = MODULES.find((m) => m.key === module)?.label ?? module;
    const embed = logger.makeEmbed(color, `🛡️ ${label}`)
        .setDescription([
            `**Action :** ${action}`,
            executorId ? `**Auteur :** <@${executorId}> (\`${executorId}\`)` : null,
            targetId ? `**Cible :** \`${targetId}\`` : null,
            detail ? `**Détail :** ${logger.truncate(detail, 500)}` : null
        ].filter(Boolean).join('\n'));
    await logger.sendLog(guild, 'security', embed);
}

// Mode raid : invitations désactivées (ou réactivées)
async function setRaidMode(guild, on, actorId = null, reason = 'Mode raid') {
    const cfg = settings(guild);
    guildConfig.setSecurity(guild.id, { ...cfg, raidmode: on });
    await guild.disableInvites(on).catch((e) => console.log(`[SECURITY] Invitations non modifiées sur ${guild.name} : ${e.message}`));
    await record(guild, { module: 'antijoin', executorId: actorId, action: on ? 'Mode raid activé (invitations désactivées)' : 'Mode raid désactivé', detail: reason, color: logger.COLORS.orange });
}

module.exports = {
    MODULES, EXCEPTION_MODULES, DANGEROUS, AuditLogEvent, PermissionsBitField,
    settings, isActive, isException, isExempt, dangerousIn, findEntry, hit, reset, massAction, ban, dm, record, setRaidMode, sleep
};
