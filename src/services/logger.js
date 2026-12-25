const { EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const guildConfig = require('../database/guildConfig');

// Catégories de logs (affichées dans le panel)
const CATEGORY_META = [
    { key: 'members',     label: 'Membres',            hint: 'Arrivées, départs, expulsions et bannissements.' },
    { key: 'memberRoles', label: 'Rôles des membres',  hint: 'Chaque rôle donné ou retiré à un membre.' },
    { key: 'nicknames',   label: 'Pseudos',            hint: 'Changements de pseudo sur le serveur.' },
    { key: 'server',      label: 'Serveur',            hint: 'Nom, icône, niveau de vérification et autres paramètres.' },
    { key: 'channels',    label: 'Salons',             hint: 'Salons créés, modifiés (nom, sujet, permissions…) ou supprimés.' },
    { key: 'roles',       label: 'Rôles',              hint: 'Rôles créés, modifiés (nom, couleur, permissions…) ou supprimés.' },
    { key: 'moderation',  label: 'Modération',         hint: 'Avertissements, mutes, expulsions et bannissements décidés par le bot.' },
    { key: 'security',    label: 'Sécurité',           hint: 'Actions de l\'anti-raid : sanctions, annulations, mode raid.' }
];

// Permissions nécessaires dans le salon de logs
const NEED_IN_LOG_CHANNEL = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.EmbedLinks
];

const COLORS = {
    green: 0x43d17a,
    red: 0xf0545a,
    blue: 0x5865f2,
    yellow: 0xf5c542,
    orange: 0xfb923c
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const truncate = (text, max = 1000) => {
    const s = String(text ?? '');
    return s.length > max ? `${s.slice(0, max - 1)}…` : s;
};

const ts = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;
const userLabel = (u) => (u ? `<@${u.id}> (${u.tag ?? u.username})` : '*Inconnu*');
const code = (v) => (v === null || v === undefined || v === '' ? '*aucun*' : `\`${truncate(v, 200)}\``);

function makeEmbed(color, title) {
    return new EmbedBuilder().setColor(color).setTitle(title).setTimestamp();
}

// Les logs sont-ils actifs pour cette catégorie sur ce serveur ?
function isActive(guild, category) {
    const { logs } = guildConfig.get(guild.id);
    return !!logs.channelId && !!logs.categories[category];
}

async function postEmbed(channel, embed) {
    return channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
}

async function sendLog(guild, category, embed) {
    const { logs } = guildConfig.get(guild.id);
    if (!logs.channelId || !logs.categories[category]) return;

    const channel = guild.channels.cache.get(logs.channelId);
    if (!channel || !channel.isTextBased()) return;

    const me = guild.members.me;
    if (!me || !channel.permissionsFor(me)?.has(NEED_IN_LOG_CHANNEL)) return;

    await postEmbed(channel, embed).catch((e) => console.log(`[LOGS] Envoi impossible : ${e.message}`));
}

// Retrouve l'auteur d'une action dans le journal d'audit (si le bot a la permission « Voir les logs du serveur »).
async function executorOf(guild, type, targetId, delay = 1200) {
    const me = guild.members.me;
    if (!me?.permissions.has(PermissionFlagsBits.ViewAuditLog)) return null;
    if (delay) await sleep(delay); // l'entrée d'audit apparaît un peu après l'événement
    try {
        const logs = await guild.fetchAuditLogs({ type, limit: 8 });
        return logs.entries.find((e) => e.targetId === targetId && Date.now() - e.createdTimestamp < 20000) || null;
    } catch {
        return null;
    }
}

module.exports = {
    CATEGORY_META, NEED_IN_LOG_CHANNEL, COLORS,
    truncate, ts, userLabel, code, makeEmbed, isActive, postEmbed, sendLog, executorOf
};
