const {
    MessageFlags, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    ChannelSelectMenuBuilder, RoleSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle
} = require('discord.js');
const tickets = require('../services/tickets');

// Briques communes des sections du panneau /panel (menus, boutons, formulaires, embed de base).

const EPHEMERAL = MessageFlags.Ephemeral;
const BLUE = 0x5865f2;
const TEXT_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement];
const LOG_TYPES = [ChannelType.GuildText];

const row = (...components) => new ActionRowBuilder().addComponents(...components);
const clip = (text, max) => (String(text).length > max ? `${String(text).slice(0, max - 1)}…` : String(text));
const onoff = (b) => (b ? '🟢 Activé' : '⚫ Désactivé');
const ch = (id) => (id ? `<#${id}>` : '*aucun*');
const rl = (id) => (id ? `<@&${id}>` : '*aucun*');
const when = (ms) => `<t:${Math.floor(ms / 1000)}:R>`;

const button = (id, label, style = ButtonStyle.Secondary, emoji) => {
    const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
    if (emoji) b.setEmoji(emoji);
    return b;
};
const toggleButton = (id, label, enabled) => button(id, `${label} : ${enabled ? 'activé' : 'désactivé'}`, enabled ? ButtonStyle.Success : ButtonStyle.Secondary, enabled ? '🟢' : '⚫');

function channelMenu(guild, id, placeholder, types, current) {
    const menu = new ChannelSelectMenuBuilder().setCustomId(id).setPlaceholder(placeholder).setChannelTypes(types).setMinValues(0).setMaxValues(1);
    if (current && types.includes(guild.channels.cache.get(current)?.type)) menu.setDefaultChannels([current]);
    return row(menu);
}

function roleMenu(guild, id, placeholder, current) {
    const menu = new RoleSelectMenuBuilder().setCustomId(id).setPlaceholder(placeholder).setMinValues(0).setMaxValues(1);
    if (current && guild.roles.cache.has(current)) menu.setDefaultRoles([current]);
    return row(menu);
}

const input = (id, label, { value, style = TextInputStyle.Short, max, required = true, placeholder } = {}) => {
    const i = new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(required);
    if (max) i.setMaxLength(max);
    if (value !== undefined && value !== null && String(value) !== '') i.setValue(String(value).slice(0, max ?? 4000));
    if (placeholder) i.setPlaceholder(placeholder);
    return row(i);
};
const modal = (id, title, ...inputs) => new ModalBuilder().setCustomId(id).setTitle(title).addComponents(...inputs);

const embed = (title, description, extra = {}) => ({
    color: BLUE, title, ...(description ? { description } : {}),
    footer: { text: 'Panneau réservé aux administrateurs · les changements sont enregistrés tout de suite' }, ...extra
});

// Choix en cours de saisie dans une section (en mémoire, un jeu par administrateur et par serveur) :
// salons de publication des giveaways / sondages / embeds et brouillon du panneau de tickets.
const drafts = new Map();
function draftOf(guild, userId) {
    const key = `${guild.id}:${userId}`;
    if (!drafts.has(key)) {
        const c = tickets.config(guild.id) || {};
        drafts.set(key, {
            channel: c.panelChannelId ?? null, category: c.categoryId ?? null, role: c.staffRoleId ?? null, logs: c.logsChannelId ?? null,
            title: null, description: null,          // textes du panneau de tickets (vide = textes par défaut)
            gwChannel: null, pollChannel: null, embChannel: null   // vide = salon où le panneau a été ouvert
        });
    }
    return drafts.get(key);
}

module.exports = {
    EPHEMERAL, BLUE, TEXT_TYPES, LOG_TYPES, TextInputStyle, ButtonStyle,
    row, clip, onoff, ch, rl, when, button, toggleButton, channelMenu, roleMenu, input, modal, embed, draftOf
};
