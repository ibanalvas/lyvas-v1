const {
    ApplicationCommandType, PermissionFlagsBits, MessageFlags, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle,
    StringSelectMenuBuilder, UserSelectMenuBuilder, ChannelSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle
} = require('discord.js');
const guildConfig = require('../database/guildConfig');
const sec = require('../services/security');
const { navRow, isHub } = require('../lib/panelNav');

// Section « Sécurité » du panneau /panel : protections, liste blanche, salons exemptés, mode raid, limite anti-join.
// Le message est éphémère : seul l'administrateur qui a ouvert /panel le voit. Les réglages sensibles restent réservés au propriétaire.

const EPHEMERAL = MessageFlags.Ephemeral;
const BLUE = 0x5865f2;
const RED = 0xf0545a;
const EXC = sec.MODULES.filter((m) => sec.EXCEPTION_MODULES.includes(m.key));
const EXC_CHANNEL_TYPES = [ChannelType.GuildText, ChannelType.GuildAnnouncement, ChannelType.GuildVoice];
const row = (...components) => new ActionRowBuilder().addComponents(...components);
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const label = (key) => sec.MODULES.find((m) => m.key === key)?.label ?? key;

// ----- Vue principale

function mainPanel(guild, hub = false) {
    const cfg = sec.settings(guild);
    const active = sec.MODULES.filter((m) => cfg.modules[m.key]).length;
    const lines = sec.MODULES.map((m) => `${cfg.modules[m.key] ? '🟢' : '⚫'} **${m.label}** · ${m.hint}`);
    const exceptions = EXC.map((m) => `**${m.label}** : ${cfg.exceptions[m.key].length ? cfg.exceptions[m.key].map((c) => `<#${c}>`).join(' ') : 'aucun'}`).join('\n');
    const noAudit = !guild.members.me?.permissions.has(PermissionFlagsBits.ViewAuditLog);

    const fields = [
        { name: '🚨 Mode raid', value: cfg.raidmode ? '**Activé** : les invitations sont désactivées.' : 'Désactivé', inline: true },
        { name: '⚙️ Limite anti-join', value: `${cfg.joinLimit} arrivées rapprochées`, inline: true },
        { name: '👤 Liste blanche', value: clip(cfg.whitelist.length ? cfg.whitelist.map((id) => `<@${id}>`).join(' ') : 'Vide (le propriétaire et le bot sont toujours exemptés)', 1000) },
        { name: '📍 Salons exemptés', value: clip(exceptions, 1000) }
    ];
    if (noAudit) fields.push({ name: '⚠️ Permission manquante', value: 'Il me manque « Voir les logs du serveur » : la plupart des protections ne peuvent pas identifier l\'auteur d\'une action.' });

    const modulesMenu = new StringSelectMenuBuilder()
        .setCustomId('sec:modules')
        .setPlaceholder('🛡️ Protections actives : coche / décoche')
        .setMinValues(0).setMaxValues(sec.MODULES.length)
        .addOptions(sec.MODULES.map((m) => ({ label: m.label, value: m.key, description: clip(m.hint, 100), default: !!cfg.modules[m.key] })));

    const whitelistMenu = new UserSelectMenuBuilder()
        .setCustomId('sec:wl')
        .setPlaceholder('👤 Liste blanche : membres jamais sanctionnés')
        .setMinValues(0).setMaxValues(25);
    if (cfg.whitelist.length) whitelistMenu.setDefaultUsers(cfg.whitelist.slice(0, 25));

    const exceptionMenu = new StringSelectMenuBuilder()
        .setCustomId('sec:excpick')
        .setPlaceholder('📍 Choisir les salons exemptés d\'une protection…')
        .addOptions(EXC.map((m) => ({ label: m.label, value: m.key, description: `${cfg.exceptions[m.key].length} salon(s) exempté(s)` })));

    const buttons = row(
        new ButtonBuilder().setCustomId('sec:raid').setEmoji('🚨').setStyle(cfg.raidmode ? ButtonStyle.Success : ButtonStyle.Danger)
            .setLabel(cfg.raidmode ? 'Désactiver le mode raid' : 'Activer le mode raid'),
        new ButtonBuilder().setCustomId('sec:limit').setEmoji('⚙️').setStyle(ButtonStyle.Secondary).setLabel(`Limite anti-join : ${cfg.joinLimit}`),
        new ButtonBuilder().setCustomId('sec:refresh').setEmoji('🔄').setStyle(ButtonStyle.Secondary).setLabel('Actualiser')
    );

    return {
        embeds: [{
            color: cfg.raidmode ? RED : BLUE,
            title: '🛡️ Sécurité du serveur',
            description: `**${active}/${sec.MODULES.length}** protections actives\n\n${lines.join('\n')}`,
            fields,
            footer: { text: 'Tout se règle ici · modifications réservées au propriétaire (sauf le mode raid)' }
        }],
        components: [row(modulesMenu), row(whitelistMenu), row(exceptionMenu), buttons, ...(hub ? [navRow('securite')] : [])]
    };
}

// ----- Vue « salons exemptés » d'une protection

function validExceptions(guild, key) {
    return sec.settings(guild).exceptions[key].filter((id) => EXC_CHANNEL_TYPES.includes(guild.channels.cache.get(id)?.type));
}

function exceptionPanel(guild, key, hub = false) {
    const list = validExceptions(guild, key);
    const menu = new ChannelSelectMenuBuilder()
        .setCustomId(`sec:exc:${key}`)
        .setPlaceholder(`📍 Salons où ${label(key)} ne s'applique pas`)
        .setChannelTypes(EXC_CHANNEL_TYPES)
        .setMinValues(0).setMaxValues(25);
    if (list.length) menu.setDefaultChannels(list.slice(0, 25));

    return {
        embeds: [{
            color: BLUE,
            title: `📍 ${label(key)} · salons exemptés`,
            description: `Dans ces salons, **${label(key)}** ne s'applique pas.\n\n${list.length ? list.map((c) => `<#${c}>`).join(' ') : '*Aucun salon exempté.*'}\n\nChoisis les salons dans le menu (décoche pour retirer).`,
            footer: { text: 'Réservé au propriétaire du serveur' }
        }],
        components: [row(menu), row(new ButtonBuilder().setCustomId('sec:back').setEmoji('⬅️').setStyle(ButtonStyle.Secondary).setLabel('Retour')), ...(hub ? [navRow('securite')] : [])]
    };
}

// ----- Clics

async function component(client, interaction) {
    const guild = interaction.guild;
    const id = interaction.customId;
    const hub = isHub(interaction);
    const deny = (content) => interaction.reply({ content, flags: EPHEMERAL });
    const save = (next) => guildConfig.setSecurity(guild.id, { ...sec.settings(guild), ...next });

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return deny('Cette commande est réservée aux administrateurs.');
    const owner = interaction.user.id === guild.ownerId;
    const ownerOnly = 'Seul le propriétaire du serveur peut modifier ce réglage.';

    if (id === 'sec:refresh' || id === 'sec:back') return interaction.update(mainPanel(guild, hub));
    if (id === 'sec:excpick') return interaction.update(exceptionPanel(guild, interaction.values[0], hub));

    if (id === 'sec:raid') {
        await interaction.deferUpdate();
        await sec.setRaidMode(guild, !sec.settings(guild).raidmode, interaction.user.id, `Panneau /panel par ${interaction.user.tag}`);
        return interaction.editReply(mainPanel(guild, hub));
    }

    if (!owner) return deny(ownerOnly);

    if (id === 'sec:modules') {
        save({ modules: Object.fromEntries(sec.MODULES.map((m) => [m.key, interaction.values.includes(m.key)])) });
        return interaction.update(mainPanel(guild, hub));
    }

    if (id === 'sec:wl') {
        const picked = interaction.values.filter((uid) => !interaction.users.get(uid)?.bot);
        const bots = interaction.values.length - picked.length;
        // Au-delà de 25 membres, le menu n'en affiche que 25 : les suivants sont conservés tels quels.
        save({ whitelist: [...new Set([...sec.settings(guild).whitelist.slice(25), ...picked])] });
        await interaction.update(mainPanel(guild, hub));
        if (bots) interaction.followUp({ content: 'Un bot ne peut pas être mis en liste blanche : ignoré.', flags: EPHEMERAL }).catch(() => {});
        return;
    }

    if (id.startsWith('sec:exc:')) {
        const key = id.split(':')[2];
        if (!sec.EXCEPTION_MODULES.includes(key)) return;
        const cfg = sec.settings(guild);
        const extra = validExceptions(guild, key).slice(25);
        save({ exceptions: { ...cfg.exceptions, [key]: [...new Set([...extra, ...interaction.values])] } });
        return interaction.update(exceptionPanel(guild, key, hub));
    }

    if (id === 'sec:limit') {
        const input = new TextInputBuilder().setCustomId('n').setLabel('Arrivées avant mode raid auto (2 à 100)')
            .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(3).setValue(String(sec.settings(guild).joinLimit));
        return interaction.showModal(new ModalBuilder().setCustomId('sec:limitmodal').setTitle('Limite anti-join').addComponents(row(input)));
    }

    if (id === 'sec:limitmodal') {
        const n = Number(interaction.fields.getTextInputValue('n').trim());
        if (!Number.isInteger(n) || n < 2 || n > 100) return deny('Entre un nombre entier de 2 à 100.');
        save({ joinLimit: n });
        return interaction.update(mainPanel(guild, hub));
    }
}

module.exports = { mainPanel, exceptionPanel, component };
