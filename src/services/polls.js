const crypto = require('crypto');
const { PermissionFlagsBits } = require('discord.js');
const { createStore } = require('../database/store');

const store = createStore('polls', () => ({ polls: {} }));
const polls = store.data.polls;

const MAX_OPTIONS = 10;
const BAR = 10;
const NUMBERS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const newId = () => crypto.randomBytes(3).toString('hex');

function counts(poll) {
    const c = poll.options.map(() => 0);
    for (const idx of Object.values(poll.votes)) if (c[idx] !== undefined) c[idx]++;
    return c;
}

function render(poll) {
    const c = counts(poll);
    const total = c.reduce((a, b) => a + b, 0);
    const lines = poll.options.map((opt, i) => {
        const pct = total ? Math.round((c[i] / total) * 100) : 0;
        const filled = Math.round((pct / 100) * BAR);
        return `${NUMBERS[i]} **${opt}**\n${'▓'.repeat(filled)}${'░'.repeat(BAR - filled)} ${pct} % · ${c[i]} vote${c[i] > 1 ? 's' : ''}`;
    });
    const footer = poll.ended
        ? `Sondage terminé · ${total} vote${total > 1 ? 's' : ''}`
        : `${total} vote${total > 1 ? 's' : ''}${poll.endsAt ? ' · fin' : ''}`;

    const embed = {
        title: `📊 ${poll.question}`,
        description: `${poll.ended ? '' : '👇 Clique sur un choix pour voter (re-clique pour retirer ton vote).\n\n'}${lines.join('\n\n')}`,
        color: poll.ended ? 0x71717a : 0x5865f2,
        footer: { text: footer }
    };
    if (poll.endsAt && !poll.ended) embed.description += `\n\nFin <t:${Math.floor(poll.endsAt / 1000)}:R>`;

    const components = [];
    if (!poll.ended) {
        // Chaque bouton porte le texte du choix ; la dernière ligne permet de terminer le sondage (auteur ou modérateur).
        for (let i = 0; i < poll.options.length; i += 5) {
            components.push({
                type: 1,
                components: poll.options.slice(i, i + 5).map((opt, j) => ({
                    type: 2, style: 2, label: clip(opt, 80), emoji: { name: NUMBERS[i + j] }, custom_id: `poll:${poll.id}:${i + j}`
                }))
            });
        }
        components.push({ type: 1, components: [{ type: 2, style: 4, label: 'Terminer le sondage', emoji: { name: '🔒' }, custom_id: `poll:${poll.id}:end` }] });
    }
    return { embeds: [embed], components };
}

async function create(client, { guild, channelId, question, options, minutes, createdBy }) {
    const channel = guild.channels.cache.get(channelId);
    if (!channel?.isTextBased()) throw new Error('Salon invalide.');
    const opts = options.map((o) => String(o).trim().slice(0, 100)).filter(Boolean);
    if (opts.length < 2 || opts.length > MAX_OPTIONS) throw new Error(`Un sondage a entre 2 et ${MAX_OPTIONS} options.`);
    const q = String(question || '').trim().slice(0, 200);
    if (!q) throw new Error('La question est vide.');

    const poll = {
        id: newId(), guildId: guild.id, channelId, messageId: null, question: q, options: opts,
        votes: {}, endsAt: minutes > 0 ? Date.now() + minutes * 60000 : null, ended: false,
        createdBy, createdAt: Date.now()
    };
    const msg = await channel.send(render(poll));
    poll.messageId = msg.id;
    polls[poll.id] = poll;
    store.save();
    return poll;
}

async function refreshMessage(client, poll) {
    const channel = client.channels.cache.get(poll.channelId) || await client.channels.fetch(poll.channelId).catch(() => null);
    const msg = await channel?.messages?.fetch(poll.messageId).catch(() => null);
    if (msg) await msg.edit(render(poll)).catch(() => {});
}

async function end(client, id) {
    const poll = polls[id];
    if (!poll || poll.ended) return null;
    poll.ended = true;
    store.save();
    await refreshMessage(client, poll);
    return poll;
}

async function handleButton(interaction) {
    const [, id, idxRaw] = interaction.customId.split(':');
    const poll = polls[id];
    if (!poll || poll.guildId !== interaction.guildId) {
        return interaction.reply({ content: 'Ce sondage n\'existe plus.', ephemeral: true });
    }
    if (poll.ended) return interaction.reply({ content: 'Ce sondage est terminé.', ephemeral: true });
    if (idxRaw === 'end') {
        const allowed = interaction.user.id === poll.createdBy || interaction.memberPermissions?.has(PermissionFlagsBits.ManageMessages);
        if (!allowed) return interaction.reply({ content: 'Seuls l\'auteur du sondage et les modérateurs peuvent le terminer.', ephemeral: true });
        poll.ended = true;
        store.save();
        return interaction.update(render(poll));
    }
    const idx = Number(idxRaw);
    if (!Number.isInteger(idx) || idx < 0 || idx >= poll.options.length) return;

    const uid = interaction.user.id;
    let note;
    if (poll.votes[uid] === idx) { delete poll.votes[uid]; note = 'Vote retiré.'; }
    else { poll.votes[uid] = idx; note = `Vote enregistré : **${poll.options[idx]}**`; }
    store.save();

    await interaction.update(render(poll));
    interaction.followUp({ content: note, ephemeral: true }).catch(() => {});
}

const list = (guildId) => Object.values(polls)
    .filter((p) => p.guildId === guildId)
    .sort((a, b) => b.createdAt - a.createdAt);

async function sweep(client) {
    const now = Date.now();
    for (const p of Object.values(polls)) if (!p.ended && p.endsAt && p.endsAt <= now) await end(client, p.id);
}

module.exports = { create, end, handleButton, list, sweep, render, counts, MAX_OPTIONS };
