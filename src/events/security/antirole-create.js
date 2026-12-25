const sec = require('../../services/security');

// Trop de rôles créés par un même membre : ils sont supprimés et l'auteur est banni.
module.exports = {
    name: 'roleCreate',
    once: false,
    execute: async (role, client) => {
        const guild = role.guild;
        if (!sec.isActive(guild, 'antirole')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.RoleCreate, { targetId: role.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const created = sec.massAction(guild, 'role-create', entry.executor.id, role);
        if (!created) return;

        await Promise.all(created.map((r) => r.delete('[ANTI-RAID] Création de rôles en masse').catch(() => {})));
        const done = await sec.ban(guild, entry.executor.id, 'Création d\'un grand nombre de rôles');
        await sec.record(guild, { module: 'antirole', executorId: entry.executor.id, action: `${created.length} rôles supprimés, auteur ${done ? 'banni' : 'non banni (permissions)'}` });
    }
};
