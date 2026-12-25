require('colors');
const { AuditLogEvent } = require('discord.js');
const L = require('./logger');

const { COLORS, ts, userLabel, code, truncate, makeEmbed, sendLog, executorOf, isActive } = L;

const CHANNEL_TYPES = {
    0: 'Textuel', 2: 'Vocal', 4: 'Catégorie', 5: 'Annonces', 13: 'Scène', 15: 'Forum', 16: 'Média'
};
const VERIFICATION = { 0: 'Aucun', 1: 'Faible', 2: 'Moyen', 3: 'Élevé', 4: 'Très élevé' };
const CONTENT_FILTER = { 0: 'Désactivé', 1: 'Membres sans rôle', 2: 'Tous les membres' };
const NOTIFICATIONS = { 0: 'Tous les messages', 1: 'Mentions uniquement' };

const typeName = (t) => CHANNEL_TYPES[t] || 'Autre';
const chanRef = (id) => (id ? `<#${id}>` : '*aucun*');
const roleList = (roles) => roles.map((r) => `<@&${r.id}>`).join(' ') || '*aucun*';
const permList = (list) => list.map((p) => `\`${p}\``).join(', ');

// Ajoute « Par » et « Raison » à l'embed quand le journal d'audit les a retrouvés
function withExecutor(embed, entry, reasonFallback) {
    if (entry) embed.addFields({ name: 'Par', value: userLabel(entry.executor), inline: true });
    const reason = entry?.reason ?? reasonFallback;
    if (reason) embed.addFields({ name: 'Raison', value: truncate(reason), inline: true });
    return embed;
}

// Compare deux valeurs et renvoie une ligne « avant → après » si elles diffèrent
function diffLine(label, before, after, fmt = code) {
    const a = before ?? null;
    const b = after ?? null;
    return a !== b ? `**${label}** : ${fmt(a)} → ${fmt(b)}` : null;
}

const overwritesKey = (channel) =>
    [...(channel.permissionOverwrites?.cache.values() ?? [])]
        .map((o) => `${o.id}:${o.allow.bitfield}:${o.deny.bitfield}`)
        .sort()
        .join('|');

module.exports = (client) => {
    // Enregistre un écouteur qui ne travaille que si les logs sont actifs pour la catégorie
    const on = (event, category, getGuild, handler) => {
        client.on(event, async (...args) => {
            try {
                const guild = getGuild(...args);
                if (!guild || !isActive(guild, category)) return;
                await handler(guild, ...args);
            } catch (e) {
                console.log(`[LOGS] ${event} : ${e.message}`);
            }
        });
    };

    // ---------------------------------------------------------------- Membres
    on('guildMemberAdd', 'members', (m) => m.guild, async (guild, member) => {
        const embed = makeEmbed(COLORS.green, member.user.bot ? '🤖 Bot ajouté' : '📥 Nouveau membre')
            .setDescription(userLabel(member.user))
            .setThumbnail(member.user.displayAvatarURL())
            .addFields(
                { name: 'Compte créé', value: ts(member.user.createdTimestamp), inline: true },
                { name: 'Membres', value: `n°${guild.memberCount}`, inline: true }
            )
            .setFooter({ text: `ID : ${member.id}` });
        await sendLog(guild, 'members', embed);
    });

    on('guildMemberRemove', 'members', (m) => m.guild, async (guild, member) => {
        const kick = await executorOf(guild, AuditLogEvent.MemberKick, member.id);
        const embed = makeEmbed(COLORS.red, kick ? '👢 Membre expulsé' : '📤 Membre parti')
            .setDescription(userLabel(member.user))
            .setThumbnail(member.user.displayAvatarURL())
            .setFooter({ text: `ID : ${member.id}` });

        if (member.joinedTimestamp) embed.addFields({ name: 'Arrivé', value: ts(member.joinedTimestamp), inline: true });
        const roles = member.roles?.cache?.filter((r) => r.id !== guild.id);
        if (roles?.size) embed.addFields({ name: 'Rôles', value: truncate(roleList([...roles.values()])) });

        await sendLog(guild, 'members', withExecutor(embed, kick));
    });

    on('guildBanAdd', 'members', (ban) => ban.guild, async (guild, ban) => {
        const entry = await executorOf(guild, AuditLogEvent.MemberBanAdd, ban.user.id);
        const embed = makeEmbed(COLORS.red, '🔨 Membre banni')
            .setDescription(userLabel(ban.user))
            .setThumbnail(ban.user.displayAvatarURL())
            .setFooter({ text: `ID : ${ban.user.id}` });
        await sendLog(guild, 'members', withExecutor(embed, entry, ban.reason));
    });

    on('guildBanRemove', 'members', (ban) => ban.guild, async (guild, ban) => {
        const entry = await executorOf(guild, AuditLogEvent.MemberBanRemove, ban.user.id);
        const embed = makeEmbed(COLORS.green, '♻️ Membre débanni')
            .setDescription(userLabel(ban.user))
            .setThumbnail(ban.user.displayAvatarURL())
            .setFooter({ text: `ID : ${ban.user.id}` });
        await sendLog(guild, 'members', withExecutor(embed, entry));
    });

    // ------------------------------------------------- Rôles donnés / retirés
    on('guildMemberUpdate', 'memberRoles', (_o, n) => n.guild, async (guild, oldMember, newMember) => {
        if (oldMember.partial) return; // ancien état inconnu (membre pas en cache)
        const added = [...newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id)).values()];
        const removed = [...oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id)).values()];
        if (!added.length && !removed.length) return;

        const entry = await executorOf(guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
        const embed = makeEmbed(added.length && !removed.length ? COLORS.green : removed.length && !added.length ? COLORS.red : COLORS.yellow,
            '🏷️ Rôles du membre modifiés')
            .setDescription(userLabel(newMember.user))
            .setThumbnail(newMember.user.displayAvatarURL())
            .setFooter({ text: `ID : ${newMember.id}` });
        if (added.length) embed.addFields({ name: '➕ Rôle(s) donné(s)', value: truncate(roleList(added)) });
        if (removed.length) embed.addFields({ name: '➖ Rôle(s) retiré(s)', value: truncate(roleList(removed)) });

        await sendLog(guild, 'memberRoles', withExecutor(embed, entry));
    });

    // ------------------------------------------------------------------ Pseudos
    on('guildMemberUpdate', 'nicknames', (_o, n) => n.guild, async (guild, oldMember, newMember) => {
        if (oldMember.partial || (oldMember.nickname ?? null) === (newMember.nickname ?? null)) return;

        const entry = await executorOf(guild, AuditLogEvent.MemberUpdate, newMember.id);
        const embed = makeEmbed(COLORS.blue, '✏️ Pseudo modifié')
            .setDescription(userLabel(newMember.user))
            .addFields(
                { name: 'Avant', value: code(oldMember.nickname), inline: true },
                { name: 'Après', value: code(newMember.nickname), inline: true }
            )
            .setFooter({ text: `ID : ${newMember.id}` });
        await sendLog(guild, 'nicknames', withExecutor(embed, entry));
    });

    // ------------------------------------------------------------------ Serveur
    on('guildUpdate', 'server', (_o, n) => n, async (guild, o, n) => {
        const lines = [
            diffLine('Nom', o.name, n.name),
            diffLine('Description', o.description, n.description),
            o.icon !== n.icon ? '**Icône** modifiée' : null,
            o.banner !== n.banner ? '**Bannière** modifiée' : null,
            diffLine('Propriétaire', o.ownerId, n.ownerId, (id) => `<@${id}>`),
            diffLine('Salon AFK', o.afkChannelId, n.afkChannelId, chanRef),
            diffLine('Délai AFK', o.afkTimeout, n.afkTimeout, (s) => `\`${s / 60} min\``),
            diffLine('Salon système', o.systemChannelId, n.systemChannelId, chanRef),
            diffLine('Salon des règles', o.rulesChannelId, n.rulesChannelId, chanRef),
            diffLine('Niveau de vérification', o.verificationLevel, n.verificationLevel, (v) => `\`${VERIFICATION[v] ?? v}\``),
            diffLine('Filtre de contenu', o.explicitContentFilter, n.explicitContentFilter, (v) => `\`${CONTENT_FILTER[v] ?? v}\``),
            diffLine('Notifications par défaut', o.defaultMessageNotifications, n.defaultMessageNotifications, (v) => `\`${NOTIFICATIONS[v] ?? v}\``),
            diffLine('URL personnalisée', o.vanityURLCode, n.vanityURLCode),
            diffLine('Langue', o.preferredLocale, n.preferredLocale),
            diffLine('A2F des modérateurs', o.mfaLevel, n.mfaLevel, (v) => (v ? '`Activée`' : '`Désactivée`'))
        ].filter(Boolean);
        if (!lines.length) return;

        const entry = await executorOf(guild, AuditLogEvent.GuildUpdate, guild.id);
        const embed = makeEmbed(COLORS.orange, '⚙️ Serveur modifié').setDescription(truncate(lines.join('\n'), 3500));
        await sendLog(guild, 'server', withExecutor(embed, entry));
    });

    // ------------------------------------------------------------------- Salons
    const guildOfChannel = (c) => (c.isThread?.() ? null : c.guild);

    on('channelCreate', 'channels', guildOfChannel, async (guild, channel) => {
        const entry = await executorOf(guild, AuditLogEvent.ChannelCreate, channel.id);
        const embed = makeEmbed(COLORS.green, '➕ Salon créé')
            .setDescription(`<#${channel.id}> (\`${channel.name}\`)`)
            .addFields({ name: 'Type', value: typeName(channel.type), inline: true })
            .setFooter({ text: `ID : ${channel.id}` });
        if (channel.parent) embed.addFields({ name: 'Catégorie', value: code(channel.parent.name), inline: true });
        await sendLog(guild, 'channels', withExecutor(embed, entry));
    });

    on('channelDelete', 'channels', guildOfChannel, async (guild, channel) => {
        const entry = await executorOf(guild, AuditLogEvent.ChannelDelete, channel.id);
        const embed = makeEmbed(COLORS.red, '🗑️ Salon supprimé')
            .setDescription(`\`${channel.name}\``)
            .addFields({ name: 'Type', value: typeName(channel.type), inline: true })
            .setFooter({ text: `ID : ${channel.id}` });
        if (channel.parent) embed.addFields({ name: 'Catégorie', value: code(channel.parent.name), inline: true });
        await sendLog(guild, 'channels', withExecutor(embed, entry));
    });

    on('channelUpdate', 'channels', (_o, n) => guildOfChannel(n), async (guild, o, n) => {
        const parentName = (c) => (c.parent ? c.parent.name : null);
        const lines = [
            diffLine('Nom', o.name, n.name),
            'topic' in n ? diffLine('Sujet', o.topic, n.topic) : null,
            'nsfw' in n ? diffLine('Salon NSFW', o.nsfw, n.nsfw, (v) => (v ? '`Oui`' : '`Non`')) : null,
            'rateLimitPerUser' in n ? diffLine('Mode lent', o.rateLimitPerUser, n.rateLimitPerUser, (v) => `\`${v ?? 0} s\``) : null,
            'bitrate' in n ? diffLine('Débit', o.bitrate, n.bitrate, (v) => `\`${Math.round((v ?? 0) / 1000)} kbps\``) : null,
            'userLimit' in n ? diffLine('Limite d\'utilisateurs', o.userLimit, n.userLimit, (v) => `\`${v || 'illimité'}\``) : null,
            diffLine('Catégorie', parentName(o), parentName(n))
        ].filter(Boolean);

        const permsChanged = overwritesKey(o) !== overwritesKey(n);
        if (permsChanged) lines.push('**Permissions du salon** modifiées');
        if (!lines.length) return; // simple déplacement : ignoré

        let entry = await executorOf(guild, AuditLogEvent.ChannelUpdate, n.id);
        if (!entry && permsChanged) {
            for (const type of [AuditLogEvent.ChannelOverwriteUpdate, AuditLogEvent.ChannelOverwriteCreate, AuditLogEvent.ChannelOverwriteDelete]) {
                entry = await executorOf(guild, type, n.id, 0);
                if (entry) break;
            }
        }

        const embed = makeEmbed(COLORS.orange, '📝 Salon modifié')
            .setDescription(`<#${n.id}>\n${truncate(lines.join('\n'), 3500)}`)
            .setFooter({ text: `ID : ${n.id}` });
        await sendLog(guild, 'channels', withExecutor(embed, entry));
    });

    // -------------------------------------------------------------------- Rôles
    on('roleCreate', 'roles', (r) => r.guild, async (guild, role) => {
        const entry = await executorOf(guild, AuditLogEvent.RoleCreate, role.id);
        const embed = makeEmbed(COLORS.green, '➕ Rôle créé')
            .setDescription(`<@&${role.id}> (\`${role.name}\`)`)
            .addFields({ name: 'Couleur', value: code(role.hexColor), inline: true })
            .setFooter({ text: `ID : ${role.id}` });
        await sendLog(guild, 'roles', withExecutor(embed, entry));
    });

    on('roleDelete', 'roles', (r) => r.guild, async (guild, role) => {
        const entry = await executorOf(guild, AuditLogEvent.RoleDelete, role.id);
        const embed = makeEmbed(COLORS.red, '🗑️ Rôle supprimé')
            .setDescription(`\`${role.name}\``)
            .addFields({ name: 'Couleur', value: code(role.hexColor), inline: true })
            .setFooter({ text: `ID : ${role.id}` });
        await sendLog(guild, 'roles', withExecutor(embed, entry));
    });

    on('roleUpdate', 'roles', (_o, n) => n.guild, async (guild, o, n) => {
        const lines = [
            diffLine('Nom', o.name, n.name),
            diffLine('Couleur', o.hexColor, n.hexColor),
            diffLine('Affiché séparément', o.hoist, n.hoist, (v) => (v ? '`Oui`' : '`Non`')),
            diffLine('Mentionnable', o.mentionable, n.mentionable, (v) => (v ? '`Oui`' : '`Non`'))
        ].filter(Boolean);

        const before = o.permissions.toArray();
        const after = n.permissions.toArray();
        const gained = after.filter((p) => !before.includes(p));
        const lost = before.filter((p) => !after.includes(p));
        if (gained.length) lines.push(`**Permissions ajoutées** : ${truncate(permList(gained), 800)}`);
        if (lost.length) lines.push(`**Permissions retirées** : ${truncate(permList(lost), 800)}`);
        if (!lines.length) return; // simple déplacement dans la hiérarchie : ignoré

        const entry = await executorOf(guild, AuditLogEvent.RoleUpdate, n.id);
        const embed = makeEmbed(COLORS.orange, '📝 Rôle modifié')
            .setDescription(`<@&${n.id}>\n${truncate(lines.join('\n'), 3500)}`)
            .setFooter({ text: `ID : ${n.id}` });
        await sendLog(guild, 'roles', withExecutor(embed, entry));
    });

    console.log('[LOGS] Système de logs prêt'.green);
};
