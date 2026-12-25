const sec = require('../../services/security');

// Trop de bannissements d'un même membre : ils sont annulés et l'auteur est banni.
module.exports = {
    name: 'guildBanAdd',
    once: false,
    execute: async (ban, client) => {
        const guild = ban.guild;
        if (ban.user.id === client.user.id || !sec.isActive(guild, 'antiban')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.MemberBanAdd, { targetId: ban.user.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const victims = sec.massAction(guild, 'ban', entry.executor.id, ban.user.id);
        if (!victims) return;

        await Promise.all(victims.map((id) => guild.bans.remove(id, '[ANTI-RAID] Bannissements en masse').catch(() => {})));
        const done = await sec.ban(guild, entry.executor.id, 'Bannissement d\'un grand nombre d\'utilisateurs');
        await sec.record(guild, { module: 'antiban', executorId: entry.executor.id, action: `${victims.length} bannissements annulés, auteur ${done ? 'banni' : 'non banni (permissions)'}`, detail: victims.join(', ') });
    }
};
