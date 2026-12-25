const { StringSelectMenuBuilder, PermissionFlagsBits } = require('discord.js');
const giveaways = require('../services/giveaways');
const polls = require('../services/polls');
const { sanitize, applyVariables, toDiscord, buildVars } = require('../lib/message');
const { parseMinutes, format } = require('../lib/duration');
const { parseOptions } = require('../lib/pollOptions');
const ui = require('./ui');
const { EPHEMERAL, TEXT_TYPES, TextInputStyle, ButtonStyle, row, clip, ch, when, button, channelMenu, input, modal, embed, draftOf } = ui;

// Sections « Giveaways », « Sondages » et « Embed » du panneau /panel.
// Chaque vue reçoit ctx = { userId, channelId } : le salon par défaut est celui où le panneau a été ouvert.

const NEED_IN_CHANNEL = PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages | PermissionFlagsBits.EmbedLinks;
const msgLink = (guildId, o) => `https://discord.com/channels/${guildId}/${o.channelId}/${o.messageId}`;

const select = (id, placeholder, options) => row(new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(placeholder).addOptions(options.slice(0, 25)));

// ----- Giveaways

function giveawaysView(guild, ctx, navRow) {
    const d = draftOf(guild, ctx.userId);
    const all = giveaways.list(guild.id).sort((a, b) => b.createdAt - a.createdAt);
    const line = (g) => `${g.cancelled ? '⏹️' : g.ended ? '🏁' : '🟢'} **${clip(g.prize, 50)}** · ${g.cancelled ? 'arrêté' : g.ended ? 'terminé' : `fin ${when(g.endsAt)}`} · ${g.entries.length} participant(s) · [voir](${msgLink(guild.id, g)})`;
    const components = [
        row(button('panel:gw:new', 'Nouveau giveaway', ButtonStyle.Success, '🎉')),
        channelMenu(guild, 'panel:gw:ch', '📍 Salon de publication (vide = salon du panneau)', TEXT_TYPES, d.gwChannel)
    ];
    if (all.length) components.push(select('panel:gw:manage', '⚙️ Gérer un giveaway (terminer, stopper, supprimer)', all.map((g) => ({ label: clip(g.prize, 100), description: g.cancelled ? 'Arrêté' : g.ended ? 'Terminé' : 'En cours', value: g.id }))));
    components.push(navRow('giveaways'));
    return {
        embeds: [embed('🎉 Giveaways', `Publication dans : ${ch(d.gwChannel ?? ctx.channelId)}\n\n${all.length ? all.slice(0, 10).map(line).join('\n') : '*Aucun giveaway pour l\'instant. Clique sur « Nouveau giveaway ».*'}`)],
        components
    };
}

// ----- Sondages

function pollsView(guild, ctx, navRow) {
    const d = draftOf(guild, ctx.userId);
    const active = polls.list(guild.id).filter((p) => !p.ended);
    const line = (p) => `📊 **${clip(p.question, 60)}** · ${polls.counts(p).reduce((a, b) => a + b, 0)} vote(s) · ${p.endsAt ? `fin ${when(p.endsAt)}` : 'sans fin'} · [voir](${msgLink(guild.id, p)})`;
    const components = [
        row(button('panel:poll:new', 'Nouveau sondage', ButtonStyle.Success, '📊')),
        channelMenu(guild, 'panel:poll:ch', '📍 Salon de publication (vide = salon du panneau)', TEXT_TYPES, d.pollChannel)
    ];
    if (active.length) components.push(select('panel:poll:end', '🔒 Terminer un sondage', active.map((p) => ({ label: clip(p.question, 100), value: p.id }))));
    components.push(navRow('sondages'));
    return {
        embeds: [embed('📊 Sondages', `Publication dans : ${ch(d.pollChannel ?? ctx.channelId)}\n\n${active.length ? active.slice(0, 10).map(line).join('\n') : '*Aucun sondage en cours. Clique sur « Nouveau sondage ».*'}`)],
        components
    };
}

// ----- Embed

function embedView(guild, ctx, navRow) {
    const d = draftOf(guild, ctx.userId);
    return {
        embeds: [embed('✉️ Envoyer un embed', `Crée un message mis en forme (titre, texte, couleur, image, pied de page).\nVariables : \`{server}\` \`{user}\` \`{date}\` \`{heure}\`\n\nSalon d'envoi : ${ch(d.embChannel ?? ctx.channelId)}`)],
        components: [
            row(button('panel:emb:new', 'Créer un embed', ButtonStyle.Success, '✍️')),
            channelMenu(guild, 'panel:emb:ch', '📍 Salon d\'envoi (vide = salon du panneau)', TEXT_TYPES, d.embChannel),
            navRow('embed')
        ]
    };
}

// ----- Clics et formulaires

async function handle(client, interaction, { deny, show, refresh }) {
    const guild = interaction.guild;
    const id = interaction.customId;
    const d = draftOf(guild, interaction.user.id);
    const picked = () => interaction.values?.[0] ?? null;
    const text = (name) => interaction.fields.getTextInputValue(name).trim();
    const target = (draftChannel) => guild.channels.cache.get(draftChannel) || interaction.channel;
    const canSend = (channel) => channel?.permissionsFor(guild.members.me)?.has(NEED_IN_CHANNEL);
    const followUp = (content) => interaction.followUp({ content, flags: EPHEMERAL, allowedMentions: { parse: [] } });
    const hostName = interaction.member?.displayName || interaction.user.username;

    // Giveaways
    if (id === 'panel:gw:ch') { d.gwChannel = picked(); return show('giveaways'); }
    if (id === 'panel:gw:new') {
        return interaction.showModal(modal('panel:gw:newmodal', 'Nouveau giveaway',
            input('prize', 'Lot à gagner', { max: 200, placeholder: 'Nitro Boost' }),
            input('duration', 'Durée (30m, 2h, 3j… max 30 jours)', { max: 10, placeholder: '2h' }),
            input('winners', 'Nombre de gagnants (1 à 20)', { max: 2, required: false, placeholder: '1' })));
    }
    if (id === 'panel:gw:newmodal') {
        const minutes = parseMinutes(text('duration'));
        if (!minutes) return deny('Durée invalide. Exemples : `30m`, `2h`, `3j`, `1h30`.');
        const winners = text('winners') ? Number(text('winners')) : 1;
        if (!Number.isInteger(winners) || winners < 1 || winners > 20) return deny('Le nombre de gagnants doit être un entier de 1 à 20.');
        const channel = target(d.gwChannel);
        if (!canSend(channel)) return deny(`Je ne peux pas envoyer d'embeds dans ${channel}.`);
        await interaction.deferUpdate();
        try {
            const g = await giveaways.create(client, { guild, channelId: channel.id, prize: text('prize'), winners, minutes, createdBy: interaction.user.id, hostName });
            await refresh();
            return interaction.followUp({ content: `✅ Giveaway lancé dans ${channel} : ${msgLink(guild.id, g)}\nFin ${when(g.endsAt)}.`, components: giveaways.controls(g), flags: EPHEMERAL, allowedMentions: { parse: [] } });
        } catch (e) { return followUp(e.message || 'Impossible de lancer le giveaway.'); }
    }
    if (id === 'panel:gw:manage') {
        const g = giveaways.list(guild.id).find((x) => x.id === picked());
        if (!g) return deny('Ce giveaway n\'existe plus.');
        await interaction.deferUpdate();
        await refresh();
        return interaction.followUp({ content: `⚙️ **${g.prize}**`, components: giveaways.controls(g), flags: EPHEMERAL, allowedMentions: { parse: [] } });
    }

    // Sondages
    if (id === 'panel:poll:ch') { d.pollChannel = picked(); return show('sondages'); }
    if (id === 'panel:poll:new') {
        return interaction.showModal(modal('panel:poll:newmodal', 'Nouveau sondage',
            input('question', 'Question', { max: 200, placeholder: 'Pourquoi tu ne t\'abonnes pas ?' }),
            input('options', 'Choix (vide = Oui / Non)', { style: TextInputStyle.Paragraph, max: 500, required: false, placeholder: 'oui non  ·  "très bien" nul  ·  Rouge | Bleu | Vert' }),
            input('duration', 'Durée (30m, 2h, 3j… vide = sans fin)', { max: 10, required: false })));
    }
    if (id === 'panel:poll:newmodal') {
        const options = parseOptions(text('options'));
        if (options.length < 2 || options.length > polls.MAX_OPTIONS) {
            return deny(`Il faut entre 2 et ${polls.MAX_OPTIONS} choix (tu en as mis ${options.length}).\nExemples : \`oui non\` · \`"très bien" "pas mal" nul\` · \`Rouge | Bleu | Vert\``);
        }
        const raw = text('duration');
        const minutes = raw ? parseMinutes(raw) : 0;
        if (raw && !minutes) return deny('Durée invalide. Exemples : `30m`, `2h`, `3j`.');
        const channel = target(d.pollChannel);
        if (!canSend(channel)) return deny(`Je ne peux pas envoyer d'embeds dans ${channel}.`);
        await interaction.deferUpdate();
        try {
            const p = await polls.create(client, { guild, channelId: channel.id, question: text('question'), options, minutes, createdBy: interaction.user.id });
            await refresh();
            return followUp(`✅ Sondage publié dans ${channel} : ${msgLink(guild.id, p)} (${options.length} choix${minutes ? `, fin dans ${format(minutes)}` : ', sans fin'}).`);
        } catch (e) { return followUp(e.message || 'Impossible de créer le sondage.'); }
    }
    if (id === 'panel:poll:end') {
        await interaction.deferUpdate();
        const done = await polls.end(client, picked());
        await refresh();
        return followUp(done ? '🔒 Sondage terminé.' : 'Ce sondage est déjà terminé.');
    }

    // Embed
    if (id === 'panel:emb:ch') { d.embChannel = picked(); return show('embed'); }
    if (id === 'panel:emb:new') {
        return interaction.showModal(modal('panel:emb:modal', 'Nouvel embed',
            input('title', 'Titre', { max: 256, required: false }),
            input('description', 'Texte ({server} {user} {date} {heure})', { style: TextInputStyle.Paragraph, max: 4000 }),
            input('color', 'Couleur (hexadécimal)', { max: 7, required: false, placeholder: '#5865f2' }),
            input('image', 'Image (lien https)', { max: 500, required: false }),
            input('footer', 'Pied de page', { max: 2048, required: false })));
    }
    if (id === 'panel:emb:modal') {
        const channel = target(d.embChannel);
        if (!canSend(channel)) return deny('Je ne peux pas envoyer d\'embed dans ce salon.');
        const raw = { content: '', embeds: [{ title: text('title'), description: text('description'), color: text('color'), image: { url: text('image') }, footer: { text: text('footer') } }] };
        let payload;
        try {
            payload = sanitize(raw);
            if (!payload.embeds?.length) return deny('L\'embed est vide.');
            payload = applyVariables(payload, buildVars(client, guild, hostName));
        } catch (e) {
            return deny(e.message || 'Embed invalide.');
        }
        await interaction.deferReply({ flags: EPHEMERAL });
        try {
            const sent = await channel.send({ ...toDiscord(payload), allowedMentions: { parse: [] } });
            return interaction.editReply(`Embed envoyé dans ${channel} : ${sent.url}`);
        } catch (e) {
            return interaction.editReply('Envoi impossible (permission manquante ou contenu refusé par Discord).');
        }
    }
}

module.exports = { giveawaysView, pollsView, embedView, handle };
