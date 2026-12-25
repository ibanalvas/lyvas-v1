// /dev-stats : console développeur dans Discord (remplace l'ancien dashboard web).
// Réservé aux identifiants de DEV_DISCORD_IDS (.env). Réponse visible uniquement par celui qui tape la commande.
// La commande n'est enregistrée que sur DEV_GUILD_ID (voir core/loader.js) et le contrôle d'accès est refait à
// l'exécution, y compris pour les boutons : un message transféré ou un identifiant forgé ne donne aucun accès.
const { ApplicationCommandType, ApplicationCommandOptionType: T, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, MessageFlags } = require('discord.js');
const config = require('../../config');
const { getClient } = require('../../database/supabase');
const charts = require('../../lib/devCharts');

const { C, fmt, cut } = charts;
const VIEWS = ['apercu', 'serveurs', 'securite'];
const LABELS = { apercu: 'Aperçu', serveurs: 'Serveurs', securite: 'Sécurité' };
const DAY = 864e5;

const isDev = (id) => config.dev_ids.includes(id);
const clean = (s) => String(s ?? '').replace(/[*_`~|>\\]/g, '');
const parisKey = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
const dm = (d) => new Date(d).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' });
const stamp = () => new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

async function q(query, label) {
    const { data, error } = await query;
    if (error) throw new Error(`${label} : ${error.message}`);
    return data ?? [];
}

async function load() {
    const sb = getClient();
    const since14 = new Date(Date.now() - 14 * DAY).toISOString();
    const since7 = new Date(Date.now() - 7 * DAY).toISOString();
    const [guilds, events, security] = await Promise.all([
        q(sb.from('bot_guilds').select('guild_id,name,member_count,inviter_tag,active,joined_at').order('member_count', { ascending: false, nullsFirst: false }).limit(2000), 'bot_guilds'),
        q(sb.from('bot_guild_events').select('type,guild_name,member_count,created_at').gte('created_at', since14).order('created_at', { ascending: false }).limit(1000), 'bot_guild_events'),
        q(sb.from('bot_security_events').select('guild_id,module,action,detail,created_at').gte('created_at', since7).order('created_at', { ascending: false }).limit(1000), 'bot_security_events')
    ]);
    return { guilds, events, security };
}

// 14 derniers jours (fuseau Paris) : [{ key, label }]
function lastDays(n = 14) {
    const [y, m, d] = parisKey(new Date()).split('-').map(Number);
    return [...Array(n)].map((_, i) => {
        const dt = new Date(Date.UTC(y, m - 1, d - (n - 1 - i)));
        return { key: dt.toISOString().slice(0, 10), label: `${String(dt.getUTCDate()).padStart(2, '0')}/${String(dt.getUTCMonth() + 1).padStart(2, '0')}` };
    });
}

function byModule(security) {
    const map = new Map();
    for (const e of security) map.set(e.module, (map.get(e.module) || 0) + 1);
    return [...map.entries()].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value).slice(0, 10);
}

async function render(client, view, data) {
    const active = data.guilds.filter((g) => g.active);
    const live = client.guilds.cache;
    const members = live.reduce((a, g) => a + (g.memberCount || 0), 0);
    const week = Date.now() - 7 * DAY, day = Date.now() - DAY;
    const joins = data.events.filter((e) => e.type === 'join' && new Date(e.created_at) > week).length;
    const leaves = data.events.filter((e) => e.type === 'leave' && new Date(e.created_at) > week).length;
    const sec24 = data.security.filter((e) => new Date(e.created_at) > day).length;
    const ping = Math.round(client.ws.ping);
    const top = (n) => active.slice(0, n).map((g) => ({ label: g.name || g.guild_id, value: g.member_count || 0 }));

    let img, embed;
    if (view === 'serveurs') {
        img = charts.create(1000, 560, 'Serveurs', `Lyvas · ${stamp()}`);
        charts.hBars(img.ctx, 28, 70, 944, 466, 'Top 10 par nombre de membres', top(10), C.accent);
        const lines = active.slice(0, 15).map((g, i) => `\`${String(i + 1).padStart(2, '0')}\` **${cut(clean(g.name || 'Sans nom'), 28)}** · ${fmt(g.member_count)} · ${clean(g.inviter_tag || '—')} · ${g.joined_at ? dm(g.joined_at) : '—'}`);
        embed = { color: 0x5865f2, title: `${active.length} serveurs actifs · ${data.guilds.length - active.length} quittés`, description: lines.join('\n') || 'Aucun serveur.', footer: { text: 'rang · membres · ajouté par · depuis' } };
    } else if (view === 'securite') {
        const mods = byModule(data.security);
        img = charts.create(1000, 520, 'Sécurité', `7 jours · ${stamp()}`);
        charts.hBars(img.ctx, 28, 70, 944, 426, `Actions anti-raid par module (${fmt(data.security.length)} sur 7 jours)`, mods, C.bad, 'Aucune action anti-raid sur 7 jours.');
        const lines = data.security.slice(0, 12).map((e) => `<t:${Math.floor(new Date(e.created_at) / 1000)}:R> \`${clean(e.module)}\` ${cut(clean(e.action), 40)}${e.detail ? ` · ${cut(clean(e.detail), 50)}` : ''}`);
        embed = { color: 0xf23f43, title: 'Dernières actions', description: lines.join('\n') || 'Rien pour le moment.' };
    } else {
        const days = lastDays();
        const count = (type) => days.map((d) => data.events.filter((e) => e.type === type && parisKey(new Date(e.created_at)) === d.key).length);
        img = charts.create(1200, 700, 'Lyvas · console développeur', `${stamp()} · ping ${ping} ms`);
        charts.kpis(img.ctx, 28, 70, 1144, 104, [
            [fmt(live.size), 'serveurs actifs'],
            [fmt(members), 'membres au total'],
            [`+${joins} / −${leaves}`, 'ajouts / retraits sur 7 jours'],
            [fmt(sec24), 'actions anti-raid sur 24 h']
        ]);
        charts.groupedBars(img.ctx, 28, 192, 700, 480, 'Ajouts et retraits, 14 jours', days.map((d) => d.label), [
            { name: 'Ajouts', color: C.join, values: count('join') },
            { name: 'Retraits', color: C.leave, values: count('leave') }
        ]);
        charts.hBars(img.ctx, 746, 192, 426, 480, 'Top serveurs (membres)', top(10), C.accent);
    }
    const file = new AttachmentBuilder(await img.png(), { name: 'stats.png' });
    embed = { ...(embed || {}), image: { url: 'attachment://stats.png' } };
    if (view === 'apercu') delete embed.color;
    const row = new ActionRowBuilder().addComponents(
        ...VIEWS.map((v) => new ButtonBuilder().setCustomId(`devstats:${v}`).setLabel(LABELS[v]).setStyle(v === view ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(v === view)),
        new ButtonBuilder().setCustomId(`devstats:${view}:refresh`).setLabel('Actualiser').setStyle(ButtonStyle.Secondary)
    );
    return { embeds: [embed], files: [file], attachments: [], components: [row] };
}

module.exports = {
    name: 'dev-stats',
    description: '(🛠️) Console développeur : serveurs, ajouts/retraits, sécurité',
    type: ApplicationCommandType.ChatInput,
    dmPermission: false,
    devOnly: true,
    options: [{
        name: 'vue', description: 'Vue à afficher', type: T.String, required: false,
        choices: VIEWS.map((v) => ({ name: LABELS[v], value: v }))
    }],

    execute: async (client, interaction) => {
        if (!isDev(interaction.user.id)) return interaction.reply({ content: 'Commande réservée au développeur.', flags: MessageFlags.Ephemeral });
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });
        try {
            const view = interaction.options.getString('vue') || 'apercu';
            await interaction.editReply(await render(client, view, await load()));
        } catch (e) {
            await interaction.editReply({ content: `Chargement impossible : ${e.message}` });
        }
    },

    // Boutons : devstats:<vue>[:refresh]
    component: async (client, interaction) => {
        if (!isDev(interaction.user.id)) return interaction.reply({ content: 'Réservé au développeur.', flags: MessageFlags.Ephemeral });
        const view = interaction.customId.split(':')[1];
        if (!VIEWS.includes(view)) return;
        await interaction.deferUpdate();
        try {
            await interaction.editReply(await render(client, view, await load()));
        } catch (e) {
            await interaction.followUp({ content: `Chargement impossible : ${e.message}`, flags: MessageFlags.Ephemeral });
        }
    }
};
