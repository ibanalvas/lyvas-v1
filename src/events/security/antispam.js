const config = require('../../config');
const sec = require('../../services/security');

// Messages en rafale : supprimés, et l'auteur est expulsé.
module.exports = {
    name: 'messageCreate',
    once: false,
    execute: async (message, client) => {
        const guild = message.guild;
        if (!guild || message.author.bot || !sec.isActive(guild, 'antispam')) return;
        if (sec.isExempt(guild, message.author.id) || sec.isException(guild, 'antispam', message.channelId)) return;

        const { spamMessages, spamWindowMs } = config.security;
        const key = `spam:${guild.id}:${message.author.id}`;
        const items = sec.hit(key, spamWindowMs, { id: message.id, channelId: message.channelId });
        if (items.length < spamMessages) return;
        sec.reset(key);

        // Supprime les messages par salon
        const byChannel = new Map();
        for (const m of items) byChannel.set(m.channelId, [...(byChannel.get(m.channelId) || []), m.id]);
        for (const [cid, ids] of byChannel) await guild.channels.cache.get(cid)?.bulkDelete(ids, true).catch(() => {});

        sec.dm(message.author, `⚠️ Vous avez été expulsé pour spam sur le serveur \`${guild.name}\`.`);
        const member = message.member ?? await guild.members.fetch(message.author.id).catch(() => null);
        const done = member ? await member.kick('[ANTI-SPAM] Spam').then(() => true, () => false) : false;
        await sec.record(guild, { module: 'antispam', executorId: message.author.id, action: done ? `${items.length} messages supprimés, membre expulsé` : `${items.length} messages supprimés (membre non expulsable)` });
    }
};
