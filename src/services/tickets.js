const { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, Colors, PermissionFlagsBits: P, StringSelectMenuBuilder } = require('discord.js');
const { createStore } = require('../database/store');

// Système de tickets (flux de Ticket-Bot) :
//   bouton « Open a ticket » -> salon temporaire « choisis une catégorie » -> salon du ticket (bouton Close)
//   -> fermeture : « transcript ? » Oui / Non -> transcript HTML envoyé dans le salon de logs -> salon supprimé.
// Réglages par serveur et tickets ouverts : enregistrés dans Supabase (table bot_stores, stockage « tickets »).

const store = createStore('tickets', () => ({ guilds: {}, open: {} }));
const db = store.data;
db.guilds ||= {}; db.open ||= {};

const ID = {
    OPEN: 'ticket:open',            // bouton du panneau
    CATEGORY: 'ticket:category',    // menu de catégories
    CLOSE: 'ticket:close',          // bouton Close
    YES: 'ticket:transcript:yes',
    NO: 'ticket:transcript:no'
};

const CATEGORIES = [
    { label: 'Report', description: 'Signaler un joueur, un bug ou un problème', value: 'report', emoji: '🚨' },
    { label: 'Questions', description: 'Fonctionnement, offres ou serveur', value: 'question', emoji: '❓' },
    { label: 'Autre', description: 'Partenariats, demandes spéciales, etc.', value: 'other', emoji: '📌' }
];

const DEFAULT_TITLE = "📩 Centre d'Assistance";
const DEFAULT_DESCRIPTION = [
    "Bienvenue dans le support. Choisis la catégorie qui correspond à ta demande pour ouvrir un ticket :",
    "",
    "🚨 **Report** : Signaler un joueur, un bug ou un problème sur le serveur.",
    "❓ **Questions** : Poser une question sur le fonctionnement, les offres ou le serveur.",
    "📌 **Autre** : Pour toute autre demande (partenariats, demandes spéciales, etc.).",
    "",
    "⚠️ Merci de détailler directement ton problème une fois le ticket ouvert."
].join('\n');

const TICKET_PERMS = [P.ViewChannel, P.ReadMessageHistory, P.SendMessages];
const pending = new Set(); // évite deux ouvertures simultanées pour un même membre
const cfgOf = (guildId) => db.guilds[guildId] || null;
const slug = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30) || 'membre';
const ephemeral = (interaction, content) => interaction.reply({ content, ephemeral: true });

const embed = (description, title = 'Ticket System') => ({
    title, description, color: Colors.Blurple, footer: { text: 'Ticket System' }, timestamp: new Date().toISOString()
});

// --- Panneau --------------------------------------------------------------------------------------

async function setup(guild, { channel, category, logs, role, title, description }) {
    if (!channel?.isTextBased()) throw new Error('Le salon du panneau doit être un salon textuel.');
    if (category?.type !== ChannelType.GuildCategory) throw new Error('Choisis une catégorie (dossier de salons) pour accueillir les tickets.');
    if (!role || role.id === guild.id) throw new Error('Choisis un rôle staff (pas @everyone).');
    if (logs && !logs.isTextBased()) throw new Error('Le salon de logs doit être un salon textuel.');

    const me = guild.members.me;
    if (!category.permissionsFor(me)?.has([P.ManageChannels, P.ViewChannel])) throw new Error('Il me faut les permissions « Gérer les salons » et « Voir le salon » sur cette catégorie.');
    if (!channel.permissionsFor(me)?.has([P.ViewChannel, P.SendMessages, P.EmbedLinks])) throw new Error('Je ne peux pas écrire dans le salon du panneau.');
    if (logs && !logs.permissionsFor(me)?.has([P.ViewChannel, P.SendMessages, P.AttachFiles])) throw new Error('Je ne peux pas envoyer de fichiers dans le salon de logs.');

    const msg = await channel.send({
        embeds: [{
            title: String(title || DEFAULT_TITLE).slice(0, 256),
            description: String(description || DEFAULT_DESCRIPTION).slice(0, 2000),
            color: Colors.Blurple,
            footer: { text: 'Ticket System' },
            timestamp: new Date().toISOString()
        }],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(ID.OPEN).setLabel('Ouvrir un ticket').setEmoji('📩').setStyle(ButtonStyle.Secondary)
        )]
    });

    db.guilds[guild.id] = {
        panelChannelId: channel.id, panelMessageId: msg.id,
        categoryId: category.id, logsChannelId: logs?.id || null, staffRoleId: role.id
    };
    store.save();
    return { url: msg.url };
}

// --- Ouverture ------------------------------------------------------------------------------------

function userTicket(guild, userId) {
    for (const [cid, t] of Object.entries(db.open)) {
        if (t.guildId !== guild.id) continue;
        if (!guild.channels.cache.has(cid)) { delete db.open[cid]; store.save(); continue; } // salon supprimé à la main
        if (t.userId === userId) return cid;
    }
    return null;
}

// Bouton « Open a ticket » : crée un salon temporaire avec le choix de catégorie
async function open(interaction) {
    const cfg = cfgOf(interaction.guildId);
    if (!cfg) return ephemeral(interaction, 'Le système de tickets n\'est plus configuré. Un administrateur doit republier le panneau avec /panel (section Tickets).');
    const guild = interaction.guild;
    const key = `${guild.id}:${interaction.user.id}`;
    if (pending.has(key)) return ephemeral(interaction, ':x: | You already have a ticket open !');

    const existing = userTicket(guild, interaction.user.id);
    if (existing) return ephemeral(interaction, `:x: | You already have a ticket open ! <#${existing}>`);

    const category = guild.channels.cache.get(cfg.categoryId);
    if (!category) return ephemeral(interaction, 'La catégorie des tickets a été supprimée. Un administrateur doit republier le panneau avec /panel (section Tickets).');

    pending.add(key);
    try {
        await interaction.deferReply({ ephemeral: true });
        const channel = await guild.channels.create({
            name: 'select-a-category',
            type: ChannelType.GuildText,
            parent: category.id,
            permissionOverwrites: [
                { id: guild.id, deny: [...TICKET_PERMS, P.MentionEveryone] },
                { id: interaction.user.id, allow: TICKET_PERMS, deny: [P.MentionEveryone] },
                { id: guild.members.me.id, allow: [...TICKET_PERMS, P.ManageChannels, P.EmbedLinks] }
            ]
        });
        db.open[channel.id] = { guildId: guild.id, userId: interaction.user.id, stage: 'select', at: Date.now() };
        store.save();

        await channel.send({
            content: `${interaction.user}`,
            embeds: [{ title: "📩 Centre d'Assistance", description: 'Choisis la catégorie de ton ticket.', color: Colors.Blurple }],
            components: [new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder().setCustomId(ID.CATEGORY).setPlaceholder('Choisis une catégorie').addOptions(CATEGORIES)
            )]
        });
        await interaction.editReply(`:white_check_mark: | Your ticket has been created ! <#${channel.id}>`);
    } catch (e) {
        console.log(`[TICKETS] ouverture impossible : ${e.message}`);
        const text = e.code === 50035 ? 'La catégorie est pleine (50 salons maximum).' : 'Impossible de créer le ticket. Il me manque une permission.';
        await (interaction.deferred ? interaction.editReply(text) : ephemeral(interaction, text)).catch(() => {});
    } finally {
        pending.delete(key);
    }
}

// Menu de catégories : crée le vrai salon du ticket et supprime le salon temporaire
async function chooseCategory(interaction) {
    const entry = db.open[interaction.channelId];
    if (!entry || entry.stage !== 'select') return ephemeral(interaction, 'Ce menu n\'est plus valide.');
    if (entry.userId !== interaction.user.id) return ephemeral(interaction, 'Ce ticket ne t\'appartient pas.');
    const cfg = cfgOf(interaction.guildId);
    const guild = interaction.guild;
    const staff = cfg && guild.roles.cache.get(cfg.staffRoleId);
    const category = cfg && guild.channels.cache.get(cfg.categoryId);
    if (!staff || !category) return ephemeral(interaction, 'Le rôle staff ou la catégorie a été supprimé. Un administrateur doit republier le panneau avec /panel (section Tickets).');

    const choice = CATEGORIES.find((c) => c.value === interaction.values[0]);
    if (!choice) return ephemeral(interaction, 'Catégorie inconnue.');

    await interaction.deferUpdate();
    const user = interaction.user;
    let ticket;
    try {
        ticket = await guild.channels.create({
            name: `ticket-${slug(user.username)}`,
            topic: user.id,
            type: ChannelType.GuildText,
            parent: category.id,
            permissionOverwrites: [
                { id: guild.id, deny: [...TICKET_PERMS, P.MentionEveryone] },
                { id: user.id, allow: TICKET_PERMS, deny: [P.MentionEveryone] },
                { id: staff.id, allow: TICKET_PERMS, deny: [P.MentionEveryone] },
                { id: guild.members.me.id, allow: [...TICKET_PERMS, P.ManageChannels, P.EmbedLinks] }
            ]
        });
    } catch (e) {
        console.log(`[TICKETS] création impossible : ${e.message}`);
        return interaction.followUp({ content: 'Impossible de créer le ticket. Il me manque une permission.', ephemeral: true }).catch(() => {});
    }

    db.open[ticket.id] = { guildId: guild.id, userId: user.id, stage: 'open', category: choice.value, at: Date.now() };
    delete db.open[interaction.channelId];
    store.save();

    await ticket.send({
        embeds: [embed(`Welcome to your ticket ${user} !\nA staff will come and take care of you as soon as possible !`)],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(ID.CLOSE).setLabel('Close').setStyle(ButtonStyle.Danger)
        )]
    }).catch(() => {});
    const ping = await ticket.send({
        content: `${user} <@&${staff.id}>`,
        allowedMentions: { users: [user.id], roles: [staff.id] }
    }).catch(() => null);
    ping?.delete().catch(() => {});

    interaction.channel.delete('Ticket créé').catch(() => {});
}

// --- Fermeture ------------------------------------------------------------------------------------

// Fermeture autorisée : créateur du ticket, rôle staff ou personne qui gère les salons
function canClose(interaction, entry) {
    const cfg = cfgOf(entry.guildId);
    const m = interaction.member;
    return interaction.user.id === entry.userId || (cfg && m?.roles?.cache?.has(cfg.staffRoleId)) || m?.permissions?.has(P.ManageChannels);
}

// Bouton Close ou /ticket-close : demande si on veut le transcript
async function close(interaction) {
    const entry = db.open[interaction.channelId];
    if (!entry || entry.stage === 'select') return ephemeral(interaction, 'Ce salon n\'est pas un ticket.');
    if (!canClose(interaction, entry)) return ephemeral(interaction, 'Seuls le créateur du ticket et le staff peuvent le fermer.');

    await interaction.reply({
        embeds: [embed('The ticket will be closed do you want the transcript of it ?')],
        components: [new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(ID.YES).setLabel('Yes').setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId(ID.NO).setLabel('No').setStyle(ButtonStyle.Danger)
        )]
    });
}

// Boutons Yes / No : envoie le transcript (si demandé) puis supprime le salon
async function finish(interaction, withTranscript) {
    const entry = db.open[interaction.channelId];
    if (!entry) return ephemeral(interaction, 'Ce salon n\'est pas un ticket.');
    if (!canClose(interaction, entry)) return ephemeral(interaction, 'Seuls le créateur du ticket et le staff peuvent le fermer.');

    await interaction.update({ components: [] });
    const channel = interaction.channel;
    const cfg = cfgOf(entry.guildId);
    const logs = cfg?.logsChannelId && interaction.guild.channels.cache.get(cfg.logsChannelId);

    if (withTranscript) {
        if (!logs) {
            await channel.send({ embeds: [embed('No logs channel is configured, the transcript was not saved.')] }).catch(() => {});
        } else {
            try {
                const transcript = await require('discord-html-transcripts').createTranscript(channel, {
                    limit: -1, filename: `transcript-${channel.name}.html`, poweredBy: false
                });
                await logs.send({
                    embeds: [embed(`New ticket closed (${channel.name}) by ${interaction.user}`)],
                    files: [transcript],
                    allowedMentions: { parse: [] }
                });
            } catch (e) {
                console.log(`[TICKETS] transcript impossible : ${e.message}`);
                await channel.send({ embeds: [embed('The transcript could not be saved.')] }).catch(() => {});
            }
        }
    }

    await channel.send({ embeds: [embed(`Ticket closed by ${interaction.user}`)], allowedMentions: { parse: [] } }).catch(() => {});
    delete db.open[channel.id];
    store.save();
    await channel.delete(`Ticket fermé par ${interaction.user.tag}`).catch(() => {});
}

// --- Routeur d'interactions -------------------------------------------------------------------------

async function handle(interaction) {
    const id = interaction.customId;
    if (interaction.isButton()) {
        if (id === ID.OPEN) return open(interaction);
        if (id === ID.CLOSE) return close(interaction);
        if (id === ID.YES) return finish(interaction, true);
        if (id === ID.NO) return finish(interaction, false);
    }
    if (interaction.isStringSelectMenu()) {
        if (id === ID.CATEGORY) return chooseCategory(interaction);
        // Ancien panneau (menu déroulant) d'avant la mise à jour
        if (id === ID.OPEN) return ephemeral(interaction, 'Ce panneau est ancien : un administrateur doit republier le panneau avec /panel (section Tickets).');
    }
}

module.exports = { setup, close, handle, ID, config: cfgOf };
