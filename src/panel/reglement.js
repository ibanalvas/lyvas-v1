const { PermissionFlagsBits, MessageFlags } = require('discord.js');
const guildConfig = require('../database/guildConfig');
const templates = require('../lib/rulesTemplates');
const { sanitize, applyVariables, toDiscord, buildVars } = require('../lib/message');
const { assignableRole } = require('../services/welcome');

const LABEL = { fr: 'J\'accepte le règlement', en: 'I accept the rules' };
// Bouton de traduction : il propose toujours l'AUTRE langue que celle du message publié.
const OTHER = { fr: 'en', en: 'fr' };
const TRANSLATE = { fr: { label: 'Translate to English', emoji: '🇬🇧' }, en: { label: 'Traduire en français', emoji: '🇫🇷' } };

const rulesBody = (client, guild, lang, userName) => toDiscord(applyVariables(sanitize(templates[lang]), buildVars(client, guild, userName)));

// Publie (ou met à jour) le règlement dans un salon. Utilisé par /reglement et par le panneau /panel.
// Lève une Error au message lisible si quelque chose manque (permissions, rôle non attribuable).
async function publish(client, guild, { channel, lang, role, userName }) {
    const need = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages | PermissionFlagsBits.EmbedLinks;
    if (!channel.permissionsFor(guild.members.me)?.has(need)) throw new Error('Je ne peux pas envoyer d\'embeds dans ce salon.');
    if (role && !assignableRole(guild, guild.members.me, role.id)) {
        throw new Error('Je ne peux pas attribuer ce rôle : il me faut « Gérer les rôles » et mon rôle doit être placé au-dessus.');
    }

    const buttons = [];
    if (role) buttons.push({ type: 2, style: 3, label: LABEL[lang], custom_id: 'rules_accept' });
    buttons.push({ type: 2, style: 2, label: TRANSLATE[lang].label, emoji: { name: TRANSLATE[lang].emoji }, custom_id: `rules_translate:${OTHER[lang]}` });
    const body = {
        ...rulesBody(client, guild, lang, userName),
        allowedMentions: { parse: [] },
        components: [{ type: 1, components: buttons }]
    };

    const { rules } = guildConfig.get(guild.id);
    let msg = null;
    if (rules.messageId && rules.channelId === channel.id) {
        msg = await channel.messages.fetch(rules.messageId).then((m) => (m.author.id === client.user.id ? m.edit(body) : null)).catch(() => null);
    }
    if (!msg) msg = await channel.send(body);
    guildConfig.setRules(guild.id, { ...rules, channelId: channel.id, messageId: msg.id, acceptRoleId: role ? role.id : null });
    return { msg, buttons: TRANSLATE[lang] };
}

// Clic sur « Translate / Traduire » : le règlement s'affiche dans l'autre langue, visible uniquement par celui qui a cliqué.
async function component(client, interaction) {
    const lang = interaction.customId.split(':')[1];
    if (!templates[lang]) return;
    const name = interaction.member?.displayName || interaction.user.username;
    await interaction.reply({ ...rulesBody(client, interaction.guild, lang, name), flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
}

module.exports = { publish, component };
