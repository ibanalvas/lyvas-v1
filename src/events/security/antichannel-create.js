const sec = require('../../services/security');

// Trop de salons créés par un même membre : ils sont supprimés et l'auteur est banni.
module.exports = {
    name: 'channelCreate',
    once: false,
    execute: async (channel, client) => {
        const guild = channel.guild;
        if (!guild || !sec.isActive(guild, 'antichannel')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.ChannelCreate, { targetId: channel.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const created = sec.massAction(guild, 'channel-create', entry.executor.id, channel);
        if (!created) return;

        await Promise.all(created.map((c) => c.delete('[ANTI-RAID] Création de salons en masse').catch(() => {})));
        const done = await sec.ban(guild, entry.executor.id, 'Création d\'un grand nombre de salons');
        await sec.record(guild, { module: 'antichannel', executorId: entry.executor.id, action: `${created.length} salons supprimés, auteur ${done ? 'banni' : 'non banni (permissions)'}` });
    }
};
