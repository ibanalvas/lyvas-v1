const { AttachmentBuilder, PermissionFlagsBits } = require('discord.js');
const { buildCard } = require('../lib/welcomeCard');

const NEED_IN_CHANNEL = [
    PermissionFlagsBits.ViewChannel,
    PermissionFlagsBits.SendMessages,
    PermissionFlagsBits.AttachFiles
];

// Variables : {user} (mention), {username}, {server}, {count}
function format(template, member) {
    return String(template)
        .replace(/\{user\}/g, `<@${member.id}>`)
        .replace(/\{username\}/g, member.user.username)
        .replace(/\{server\}/g, member.guild.name)
        .replace(/\{count\}/g, String(member.guild.memberCount));
}

// Un rôle est attribuable si : il existe, n'est pas géré par une intégration,
// et se trouve sous le rôle le plus haut du bot.
function assignableRole(guild, me, roleId) {
    const role = guild.roles.cache.get(roleId);
    if (!role || role.id === guild.id || role.managed) return null;
    if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) return null;
    if (me.roles.highest.comparePositionTo(role) <= 0) return null;
    return role;
}

async function assignRole(member, roleId) {
    const guild = member.guild;
    const me = guild.members.me || await guild.members.fetchMe();
    const role = assignableRole(guild, me, roleId);
    if (!role) throw new Error('Rôle automatique non attribuable (permission « Gérer les rôles » ou position du rôle du bot).');
    await member.roles.add(role, 'Rôle automatique à l\'arrivée');
}

async function sendWelcome(member, welcome) {
    const guild = member.guild;
    const channel = guild.channels.cache.get(welcome.channelId);
    if (!channel || !channel.isTextBased()) throw new Error('Salon de bienvenue introuvable.');

    const me = guild.members.me || await guild.members.fetchMe();
    if (!channel.permissionsFor(me)?.has(NEED_IN_CHANNEL)) {
        throw new Error('Le bot ne peut pas envoyer de messages et de fichiers dans ce salon.');
    }

    const payload = {
        content: format(welcome.message, member),
        allowedMentions: { users: [member.id] }
    };

    try {
        const buffer = await buildCard({
            title: welcome.cardTitle,
            username: member.user.username,
            server: guild.name,
            avatarUrl: member.user.displayAvatarURL({ extension: 'png', size: 512, forceStatic: true })
        });
        payload.files = [new AttachmentBuilder(buffer, { name: 'bienvenue.png' })];
    } catch (e) {
        console.log(`[WELCOME] Carte non générée, envoi du texte seul : ${e.message}`);
    }

    await channel.send(payload);
}

module.exports = { sendWelcome, assignRole, assignableRole, format, NEED_IN_CHANNEL };
