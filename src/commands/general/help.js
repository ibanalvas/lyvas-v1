// /help interactif et public : menu de catégories, usage de chaque commande (<obligatoire> [facultatif])
// et permission requise. Traduit selon la langue du serveur (voir src/lib/i18n.js).
// Le message est visible de tous, mais seul celui qui a tapé /help peut changer de catégorie.
// Les descriptions et arguments sont lus dans les commandes chargées : il n'y a que le rangement
// par catégorie à maintenir ici (CATEGORIES). Une commande non rangée tombe dans « Autres ».

const {
    ApplicationCommandType, ApplicationCommandOptionType: T, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, PermissionFlagsBits, PermissionsBitField, MessageFlags
} = require('discord.js');
const config = require('../../config');
const { t, tOr, guildLang } = require('../../lib/i18n');

const COLOR = 0x5865f2;

const CATEGORIES = [
    { key: 'serveur', emoji: '🎛️', commands: ['panel'] },
    { key: 'moderation', emoji: '🔨', commands: ['warn', 'warnings', 'unwarn', 'mute', 'unmute', 'kick', 'ban', 'unban', 'clear'] },
    { key: 'niveaux', emoji: '📈', commands: ['rank', 'leaderboard'] },
    { key: 'tickets', emoji: '🎫', commands: ['ticket-close'] },
    { key: 'utilitaire', emoji: '🧰', commands: ['help', 'ping'] }
];

const PERM_KEYS = new Map([
    [PermissionFlagsBits.Administrator, 'perm.administrator'],
    [PermissionFlagsBits.ManageGuild, 'perm.manage_guild'],
    [PermissionFlagsBits.ManageMessages, 'perm.manage_messages'],
    [PermissionFlagsBits.ModerateMembers, 'perm.moderate_members'],
    [PermissionFlagsBits.KickMembers, 'perm.kick_members'],
    [PermissionFlagsBits.BanMembers, 'perm.ban_members']
]);

const clean = (d) => String(d || '').replace(/^\(.{1,3}\)\s*/, '');
const isSub = (o) => o.type === T.Subcommand || o.type === T.SubcommandGroup;
// Description d'une commande / sous-commande dans la langue du serveur (clé : cmd.<chemin séparé par des points>)
const desc = (lang, path, fallback) => clean(tOr(lang, `cmd.${path.replace(/ /g, '.')}`, fallback));

// Catégories avec leurs commandes réellement chargées (+ « Autres » si des commandes ne sont rangées nulle part)
function categories(client, lang) {
    const used = new Set();
    const list = CATEGORIES.map((c) => {
        const cmds = c.commands.map((n) => client.slashCommands.get(n)).filter(Boolean);
        cmds.forEach((cmd) => used.add(cmd.name));
        return { ...c, cmds };
    }).filter((c) => c.cmds.length);
    const others = [...client.slashCommands.values()].filter((c) => !used.has(c.name) && !c.devOnly).sort((a, b) => a.name.localeCompare(b.name));
    if (others.length) list.push({ key: 'autres', emoji: '📦', cmds: others });
    return list.map((c) => ({ ...c, label: t(lang, `cat.${c.key}.label`), desc: t(lang, `cat.${c.key}.desc`) }));
}

// <obligatoire> [facultatif]
function usage(options = [], short = false) {
    const opts = options.filter((o) => !isSub(o));
    if (short) {
        const required = opts.filter((o) => o.required).map((o) => `<${o.name}>`);
        return [...required, ...(opts.some((o) => !o.required) ? ['[…]'] : [])].join(' ');
    }
    return opts.map((o) => (o.required ? `<${o.name}>` : `[${o.name}]`)).join(' ');
}

function permission(cmd, lang) {
    const perm = cmd.defaultMemberPermissions ?? cmd.perm;
    if (perm == null) return null;
    const key = PERM_KEYS.get(perm);
    return `🔑 ${key ? t(lang, key) : new PermissionsBitField(perm).toArray().join(', ')}`;
}

function commandBlock(cmd, lang) {
    const perm = permission(cmd, lang);
    const head = `**/${cmd.name}**${perm ? `  ·  ${perm}` : ''}`;
    const opts = cmd.options || [];
    const subs = [];
    for (const o of opts) {
        if (o.type === T.Subcommand) subs.push({ path: `${cmd.name} ${o.name}`, o });
        else if (o.type === T.SubcommandGroup) for (const s of o.options || []) subs.push({ path: `${cmd.name} ${o.name} ${s.name}`, o: s });
    }
    const intro = `${head}\n${desc(lang, cmd.name, cmd.description)}`;
    if (!subs.length) return `${intro}\n\`/${cmd.name}${usage(opts) ? ' ' + usage(opts) : ''}\``;
    const lines = subs.map(({ path, o }) => `▸ \`/${path}${usage(o.options, true) ? ' ' + usage(o.options, true) : ''}\` · ${desc(lang, path, o.description)}`);
    return `${intro}\n${lines.join('\n')}`;
}

const author = (client, lang) => ({ name: t(lang, 'help.author', { bot: client.user.username }), icon_url: client.user.displayAvatarURL({ size: 64 }) });

function homeEmbed(client, cats, lang) {
    const total = cats.reduce((a, c) => a + c.cmds.length, 0);
    return {
        color: COLOR,
        author: author(client, lang),
        thumbnail: { url: client.user.displayAvatarURL({ size: 256 }) },
        description: `${t(lang, 'help.intro', { count: total })}\n\n${t(lang, 'help.pick')}`,
        fields: [
            ...cats.map((c) => ({
                name: `${c.emoji} ${c.label}`,
                value: `*${c.desc}*\n${c.cmds.map((cmd) => `\`/${cmd.name}\``).join(' ')}`,
                inline: true
            })),
            {
                name: t(lang, 'help.start.title'),
                value: ['panel'].map((k) => t(lang, `help.start.${k}`)).join('\n')
            },
            { name: t(lang, 'help.read.title'), value: t(lang, 'help.read.body') }
        ],
        footer: { text: t(lang, 'help.footer.home', { count: total }) }
    };
}

function categoryEmbed(client, cat, lang) {
    let description = cat.cmds.map((cmd) => commandBlock(cmd, lang)).join('\n\n');
    if (description.length > 4000) description = description.slice(0, 3990).trimEnd() + '…';
    return {
        color: COLOR,
        author: author(client, lang),
        title: `${cat.emoji} ${cat.label}`,
        description,
        footer: { text: t(lang, 'help.footer.cat') }
    };
}

function components(client, cats, current, lang, ownerId) {
    const menu = new StringSelectMenuBuilder()
        .setCustomId(`help:menu:${ownerId}`)
        .setPlaceholder(t(lang, 'help.placeholder'))
        .addOptions([
            { label: t(lang, 'help.home.label'), description: t(lang, 'help.home.desc'), emoji: '🏠', value: 'home', default: current === 'home' },
            ...cats.map((c) => ({ label: c.label, description: c.desc.slice(0, 100), emoji: c.emoji, value: c.key, default: current === c.key }))
        ]);
    const rows = [new ActionRowBuilder().addComponents(menu)];

    const invite = `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=${config.invite_permissions}&integration_type=0&scope=bot%20applications.commands`;
    const link = (key, emoji, url) => new ButtonBuilder().setStyle(ButtonStyle.Link).setLabel(t(lang, key)).setEmoji(emoji).setURL(url);
    const links = [];
    if (config.links?.support) links.push(link('help.btn.support', '💬', config.links.support));
    links.push(link('help.btn.invite', '➕', invite));
    if (config.links?.tutorial) links.push(link('help.btn.tutorial', '📘', config.links.tutorial));
    rows.push(new ActionRowBuilder().addComponents(links));
    return rows;
}

function view(client, interaction, key, ownerId) {
    const lang = guildLang(interaction.guild);
    const cats = categories(client, lang);
    const cat = cats.find((c) => c.key === key);
    return {
        embeds: [cat ? categoryEmbed(client, cat, lang) : homeEmbed(client, cats, lang)],
        components: components(client, cats, cat ? cat.key : 'home', lang, ownerId)
    };
}

module.exports = {
    name: 'help',
    description: 'Affiche l\'aide interactive du bot',
    type: ApplicationCommandType.ChatInput,
    dmPermission: false,
    // Message public : visible de tous les membres du salon
    execute: async (client, interaction) => {
        await interaction.reply(view(client, interaction, 'home', interaction.user.id));
    },
    // Appelé par interactionCreate pour le menu « help:menu:<id de celui qui a tapé /help> »
    component: async (client, interaction) => {
        if (!interaction.isStringSelectMenu()) return;
        const ownerId = interaction.customId.split(':')[2];
        if (interaction.user.id !== ownerId) {
            return interaction.reply({
                content: t(guildLang(interaction.guild), 'help.not_yours', { user: `<@${ownerId}>` }),
                flags: MessageFlags.Ephemeral,
                allowedMentions: { parse: [] }
            });
        }
        await interaction.update(view(client, interaction, interaction.values[0], ownerId));
    }
};
