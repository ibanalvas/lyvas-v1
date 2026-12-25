const { ActionRowBuilder, AuditLogEvent, ButtonBuilder, ButtonStyle, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const config = require('../config');
const { getClient } = require('../database/supabase');

// Suivi des serveurs où le bot est ajouté / retiré :
//  - enregistrement dans Supabase (bot_guilds + historique bot_guild_events)
//  - annonce dans le salon config.guild_log_channel_id
//  - MP de remerciement à la personne qui a ajouté le bot

const T_GUILDS = 'bot_guilds';
const T_EVENTS = 'bot_guild_events';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const isUrl = (v) => typeof v === 'string' && /^https?:\/\/\S+$/i.test(v);

function frDateTime() {
    const now = new Date();
    const opts = { timeZone: 'Europe/Paris' };
    return {
        date: now.toLocaleDateString('fr-FR', { ...opts, day: '2-digit', month: '2-digit', year: 'numeric' }),
        heure: now.toLocaleTimeString('fr-FR', { ...opts, hour: '2-digit', minute: '2-digit' })
    };
}

async function db(label, query) {
    try {
        const { error } = await query;
        if (error) console.log(`[GUILDS] Supabase (${label}) : ${error.message}`);
    } catch (e) {
        console.log(`[GUILDS] Supabase (${label}) : ${e.message}`);
    }
}

// --- Annonce dans le salon des serveurs --------------------------------------------------------

async function announce(client, content) {
    const id = config.guild_log_channel_id;
    if (!id) return;
    try {
        const channel = await client.channels.fetch(id);
        if (!channel?.isTextBased()) throw new Error('ce n\'est pas un salon textuel');
        await channel.send({ content, allowedMentions: { parse: [] } });
    } catch (e) {
        console.log(`[GUILDS] Annonce impossible dans le salon ${id} : ${e.message}`);
    }
}

function guildBlock(name, id, members, ownerId) {
    return [
        `> **Serveur :** ${name} (\`${id}\`)`,
        `> **Membres :** ${members ?? '?'}`,
        `> **Owner :** ${ownerId ? `<@${ownerId}> (\`${ownerId}\`)` : '*inconnu*'}`
    ].join('\n');
}

// --- Qui a ajouté le bot ? ------------------------------------------------------------------------

async function findInviter(guild, client) {
    try {
        const me = guild.members.me ?? await guild.members.fetchMe();
        if (me.permissions.has(PermissionFlagsBits.ViewAuditLog)) {
            await sleep(1500); // le journal d'audit met un instant à se mettre à jour
            const logs = await guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 10 });
            const entry = logs.entries.find((e) => e.targetId === client.user.id && Date.now() - e.createdTimestamp < 5 * 60 * 1000);
            if (entry?.executor && !entry.executor.bot) return { user: entry.executor, source: 'audit' };
        }
    } catch (e) {
        console.log(`[GUILDS] Journal d'audit illisible sur ${guild.name} : ${e.message}`);
    }
    // Repli : le propriétaire du serveur (le journal d'audit n'est pas toujours accessible)
    try {
        const owner = await guild.fetchOwner();
        if (owner?.user && !owner.user.bot) return { user: owner.user, source: 'owner' };
    } catch { /* propriétaire introuvable */ }
    return null;
}

// --- MP de remerciement -------------------------------------------------------------------------

function buildThanks(client, user, guild) {
    const bot = client.user.username;
    const { date, heure } = frDateTime();

    const embed = new EmbedBuilder()
        .setAuthor({ name: bot, url: isUrl(config.author_url) ? config.author_url : undefined, iconURL: client.user.displayAvatarURL() })
        .setTitle(`Bonjour ${user.displayName ?? user.username} !`)
        .setDescription([
            `Toute l'équipe ${bot} vous remercie d'avoir ajouté notre bot sur ${guild.name}. On espère qu'il aidera ton serveur à rester actif, clair et plus simple à gérer.`,
            '',
            '**Besoin d\'aide ?**',
            `Si tu as une question ou que tu veux suivre le développement du bot ${bot}, rejoins le serveur support via le bouton ci-dessous.`
        ].join('\n'))
        .setColor(0xffffff)
        .setFooter({ text: `Powered by ${bot} • ${date} - ${heure}` });

    const invite = `https://discord.com/api/oauth2/authorize?client_id=${client.user.id}&permissions=${config.invite_permissions}&scope=applications.commands%20bot`;
    const buttons = [
        ['Rejoindre le support', config.links?.support],
        ['Invite le bot', invite],
        ['Tutoriel du bot', config.links?.tutorial]
    ]
        .filter(([, url]) => isUrl(url))
        .map(([label, url]) => new ButtonBuilder().setLabel(label).setStyle(ButtonStyle.Link).setURL(url));

    const components = buttons.length ? [new ActionRowBuilder().addComponents(buttons)] : [];
    return { embeds: [embed], components };
}

async function sendThanks(client, user, guild) {
    try {
        await user.send(buildThanks(client, user, guild));
        return true;
    } catch (e) {
        // 50007 : le membre refuse les MP
        console.log(`[GUILDS] MP impossible pour ${user.tag ?? user.id} : ${e.code === 50007 ? 'MP fermés' : e.message}`);
        return false;
    }
}

// --- Événements ---------------------------------------------------------------------------------

// Client Supabase ou null (les MP et annonces ne doivent pas dépendre de la base)
function safeDb() {
    try { return getClient(); } catch (e) { console.log(`[GUILDS] Supabase indisponible : ${e.message}`); return null; }
}

async function handleJoin(guild, client) {
    const sb = safeDb();
    const bot = client.user.username;
    const now = new Date().toISOString();

    await announce(client, [
        `🎉 **Merci ! ${bot} vient d'être ajouté sur un serveur.**`,
        guildBlock(guild.name, guild.id, guild.memberCount, guild.ownerId)
    ].join('\n'));

    const inviter = await findInviter(guild, client);
    let dmSent = inviter ? await sendThanks(client, inviter.user, guild) : false;
    // Celui qui a ajouté le bot refuse les MP : on tente le propriétaire du serveur (s'il est quelqu'un d'autre)
    if (inviter && !dmSent && inviter.source === 'audit' && guild.ownerId !== inviter.user.id) {
        const owner = await guild.fetchOwner().catch(() => null);
        if (owner?.user && !owner.user.bot) dmSent = await sendThanks(client, owner.user, guild);
    }

    if (!sb) return;
    await db('bot_guilds', sb.from(T_GUILDS).upsert({
        guild_id: guild.id,
        name: guild.name,
        member_count: guild.memberCount,
        owner_id: guild.ownerId,
        icon_url: guild.iconURL() ?? null,
        inviter_id: inviter?.user.id ?? null,
        inviter_tag: inviter?.user.tag ?? null,
        inviter_source: inviter?.source ?? null,
        dm_sent: dmSent,
        active: true,
        joined_at: now,
        left_at: null,
        updated_at: now
    }));
    await db('bot_guild_events', sb.from(T_EVENTS).insert({
        type: 'join',
        guild_id: guild.id,
        guild_name: guild.name,
        member_count: guild.memberCount,
        owner_id: guild.ownerId,
        inviter_id: inviter?.user.id ?? null,
        dm_sent: dmSent
    }));
}

async function handleLeave(guild, client) {
    const sb = getClient();
    const bot = client.user.username;
    const now = new Date().toISOString();

    await announce(client, [
        `👋 **${bot} vient de quitter un serveur. Merci pour l'utilisation.**`,
        guildBlock(guild.name ?? 'Inconnu', guild.id, guild.memberCount, guild.ownerId)
    ].join('\n'));

    await db('bot_guilds', sb.from(T_GUILDS).update({ active: false, left_at: now, updated_at: now }).eq('guild_id', guild.id));
    await db('bot_guild_events', sb.from(T_EVENTS).insert({
        type: 'leave',
        guild_id: guild.id,
        guild_name: guild.name ?? null,
        member_count: guild.memberCount ?? null,
        owner_id: guild.ownerId ?? null
    }));
}

// Au démarrage : met la table à jour avec les serveurs actuels (sans annonce ni MP),
// et marque comme partis ceux d'où le bot a été retiré pendant qu'il était éteint.
async function syncGuilds(client) {
    const sb = getClient();
    const guilds = [...client.guilds.cache.values()];
    if (!guilds.length) return;
    const now = new Date().toISOString();

    const { error } = await sb.from(T_GUILDS).upsert(guilds.map((g) => ({
        guild_id: g.id,
        name: g.name,
        member_count: g.memberCount,
        owner_id: g.ownerId,
        icon_url: g.iconURL() ?? null,
        active: true,
        left_at: null,
        updated_at: now
    })));
    if (error) throw new Error(error.message);

    const present = new Set(guilds.map((g) => g.id));
    const { data, error: e2 } = await sb.from(T_GUILDS).select('guild_id').eq('active', true);
    if (e2) throw new Error(e2.message);
    const gone = data.map((r) => r.guild_id).filter((id) => !present.has(id));
    if (gone.length) {
        await db('bot_guilds (départs hors ligne)', sb.from(T_GUILDS).update({ active: false, left_at: now, updated_at: now }).in('guild_id', gone));
        console.log(`[GUILDS] ${gone.length} serveur(s) quitté(s) pendant l'arrêt du bot.`);
    }
}

module.exports = { handleJoin, handleLeave, syncGuilds };
