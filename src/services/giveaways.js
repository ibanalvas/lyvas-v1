const crypto = require('crypto');
const { createStore } = require('../database/store');

const store = createStore('giveaways', () => ({ items: {} }));
const items = store.data.items;

const newId = () => crypto.randomBytes(3).toString('hex');

function render(g) {
    const n = g.entries.length;
    const ts = Math.floor(g.endsAt / 1000);
    const winners = g.winnerIds.map((w) => `<@${w}>`).join(', ');
    const description = g.cancelled
        ? 'Ce giveaway a été arrêté. Aucun gagnant.'
        : g.ended
        ? (g.winnerIds.length
            ? `🏆 **Gagnant${g.winnerIds.length > 1 ? 's' : ''} :** ${winners}\n\nFélicitations !`
            : 'Aucun participant, pas de gagnant.')
        : [
            'Clique sur **🎉 Participer** pour tenter ta chance !',
            '*(re-clique pour retirer ta participation)*',
            '',
            `⏰ **Fin :** <t:${ts}:R> (<t:${ts}:f>)`,
            `👑 **Organisé par :** ${g.hostName}`
        ].join('\n');
    const embed = {
        title: `🎉 ${g.prize}`,
        color: g.ended ? 0x71717a : 0x5865f2,
        description,
        fields: [{ name: 'Gagnants', value: String(g.winners), inline: true }, { name: 'Participants', value: String(n), inline: true }],
        footer: { text: `${g.cancelled ? 'Giveaway arrêté' : g.ended ? 'Giveaway terminé' : 'Giveaway en cours'} · ID : ${g.id}` }
    };
    const components = g.ended ? [] : [{ type: 1, components: [{ type: 2, style: 1, label: 'Participer', emoji: { name: '🎉' }, custom_id: `gw:${g.id}` }] }];
    return { embeds: [embed], components };
}

async function create(client, { guild, channelId, prize, winners, minutes, createdBy, hostName }) {
    const channel = guild.channels.cache.get(channelId);
    if (!channel?.isTextBased()) throw new Error('Salon invalide.');
    const p = String(prize || '').trim().slice(0, 200);
    if (!p) throw new Error('Le lot est vide.');
    const w = Math.max(1, Math.min(20, Number(winners) || 1));
    const m = Number(minutes);
    if (!(m >= 1 && m <= 60 * 24 * 30)) throw new Error('La durée doit être entre 1 minute et 30 jours.');

    const g = {
        id: newId(), guildId: guild.id, channelId, messageId: null, prize: p, winners: w,
        endsAt: Date.now() + m * 60000, entries: [], ended: false, winnerIds: [],
        createdBy, hostName: String(hostName || 'un membre').slice(0, 60), createdAt: Date.now()
    };
    const msg = await channel.send(render(g));
    g.messageId = msg.id;
    items[g.id] = g;
    store.save();
    return g;
}

async function fetchMsg(client, g) {
    const channel = client.channels.cache.get(g.channelId) || await client.channels.fetch(g.channelId).catch(() => null);
    const msg = await channel?.messages?.fetch(g.messageId).catch(() => null);
    return { channel, msg };
}

function draw(pool, n) {
    const a = [...pool];
    for (let i = a.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a.slice(0, n);
}

// Ne garde que les participants encore présents sur le serveur
async function eligible(client, g) {
    const guild = client.guilds.cache.get(g.guildId);
    if (!guild) return g.entries;
    const out = [];
    for (const uid of g.entries) {
        const m = guild.members.cache.get(uid) || await guild.members.fetch(uid).catch(() => null);
        if (m) out.push(uid);
    }
    return out;
}

async function announce(client, g, verb) {
    const { channel, msg } = await fetchMsg(client, g);
    if (msg) await msg.edit(render(g)).catch(() => {});
    if (!channel) return;
    const text = g.winnerIds.length
        ? `🎉 ${verb} **${g.prize}** : ${g.winnerIds.map((w) => `<@${w}>`).join(', ')}`
        : `Giveaway **${g.prize}** : aucun participant, pas de gagnant.`;
    await channel.send({
        content: text,
        allowedMentions: { users: g.winnerIds },
        ...(msg ? { reply: { messageReference: msg.id, failIfNotExists: false } } : {})
    }).catch(() => {});
}

async function end(client, id) {
    const g = items[id];
    if (!g || g.ended) return null;
    g.ended = true;
    g.winnerIds = draw(await eligible(client, g), g.winners);
    store.save();
    await announce(client, g, 'Félicitations ! Gagnant(s) de');
    return g;
}

async function reroll(client, id) {
    const g = items[id];
    if (!g || !g.ended || g.cancelled) return null;
    const pool = (await eligible(client, g)).filter((u) => !g.winnerIds.includes(u));
    const fresh = draw(pool.length ? pool : await eligible(client, g), g.winners);
    g.winnerIds = fresh;
    store.save();
    await announce(client, g, 'Nouveau tirage pour');
    return g;
}

// Arrête sans tirage au sort
async function stop(client, id) {
    const g = items[id];
    if (!g || g.ended) return null;
    g.ended = true;
    g.cancelled = true;
    store.save();
    const { msg } = await fetchMsg(client, g);
    if (msg) await msg.edit(render(g)).catch(() => {});
    return g;
}

// Supprime le message et le giveaway
async function remove(client, id) {
    const g = items[id];
    if (!g) return null;
    delete items[id];
    store.save();
    const { msg } = await fetchMsg(client, g);
    if (msg) await msg.delete().catch(() => {});
    return g;
}

// Boutons de gestion (message privé, visible seulement par l'administrateur)
function controls(g, confirmDelete = false) {
    const btn = (action, label, style) => ({ type: 2, style, label, custom_id: `gwadm:${action}:${g.id}` });
    const buttons = [];
    if (!g.ended) buttons.push(btn('end', '🏁 Terminer et tirer au sort', 3), btn('stop', '⏹️ Stopper', 2));
    else if (!g.cancelled) buttons.push(btn('reroll', '🎲 Nouveau tirage', 1));
    buttons.push(confirmDelete ? btn('delok', '⚠️ Confirmer la suppression', 4) : btn('del', '🗑️ Supprimer', 4));
    return [{ type: 1, components: buttons }];
}

async function handleAdmin(client, interaction) {
    const [, action, id] = interaction.customId.split(':');
    if (!interaction.memberPermissions?.has('Administrator')) return interaction.reply({ content: 'Réservé aux administrateurs.', ephemeral: true });
    const g = items[id];
    if (!g || g.guildId !== interaction.guildId) return interaction.update({ content: 'Ce giveaway n\'existe plus.', components: [] });
    if (action === 'del') return interaction.update({ components: controls(g, true) });

    await interaction.deferUpdate();
    const run = { end, stop, reroll, delok: remove }[action];
    const done = run && await run(client, id);
    const text = { end: '🏁 Giveaway terminé, gagnants annoncés.', stop: '⏹️ Giveaway arrêté sans gagnant.', reroll: '🎲 Nouveau tirage effectué.', delok: '🗑️ Giveaway supprimé.' }[action];
    await interaction.editReply({
        content: done ? `${text} (**${g.prize}**)` : 'Action impossible : le giveaway a déjà changé d\'état.',
        components: items[id] ? controls(items[id]) : []
    });
}

async function handleButton(interaction) {
    const id = interaction.customId.split(':')[1];
    const g = items[id];
    if (!g || g.guildId !== interaction.guildId) return interaction.reply({ content: 'Ce giveaway n\'existe plus.', ephemeral: true });
    if (g.ended) return interaction.reply({ content: 'Ce giveaway est terminé.', ephemeral: true });

    const uid = interaction.user.id;
    const at = g.entries.indexOf(uid);
    let note;
    if (at >= 0) { g.entries.splice(at, 1); note = 'Participation retirée.'; }
    else { g.entries.push(uid); note = 'Participation enregistrée, bonne chance !'; }
    store.save();

    await interaction.update(render(g));
    interaction.followUp({ content: note, ephemeral: true }).catch(() => {});
}

const list = (guildId) => Object.values(items)
    .filter((g) => g.guildId === guildId)
    .sort((a, b) => b.createdAt - a.createdAt);

async function sweep(client) {
    const now = Date.now();
    for (const g of Object.values(items)) if (!g.ended && g.endsAt <= now) await end(client, g.id);
}

module.exports = { create, end, reroll, handleButton, list, sweep, render, stop, remove, controls, handleAdmin };
