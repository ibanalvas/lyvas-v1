const sec = require('../../services/security');

// Trop de salons supprimés par un même membre : ils sont recréés et l'auteur est banni.
module.exports = {
    name: 'channelDelete',
    once: false,
    execute: async (channel, client) => {
        const guild = channel.guild;
        if (!guild || !sec.isActive(guild, 'antichannel')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.ChannelDelete, { targetId: channel.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const deleted = sec.massAction(guild, 'channel-delete', entry.executor.id, channel);
        if (!deleted) return;

        let restored = 0;
        for (const c of deleted) {
            if (await c.clone({ reason: '[ANTI-RAID] Suppression de salons en masse' }).then(() => true, () => false)) restored++;
        }
        const done = await sec.ban(guild, entry.executor.id, 'Suppression d\'un grand nombre de salons');
        await sec.record(guild, { module: 'antichannel', executorId: entry.executor.id, action: `${restored}/${deleted.length} salons recréés, auteur ${done ? 'banni' : 'non banni (permissions)'}` });
    }
};
