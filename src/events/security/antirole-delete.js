const sec = require('../../services/security');

// Trop de rôles supprimés par un même membre : ils sont recréés (sans leurs membres) et l'auteur est banni.
module.exports = {
    name: 'roleDelete',
    once: false,
    execute: async (role, client) => {
        const guild = role.guild;
        if (!sec.isActive(guild, 'antirole')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.RoleDelete, { targetId: role.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const deleted = sec.massAction(guild, 'role-delete', entry.executor.id, role);
        if (!deleted) return;

        let restored = 0;
        for (const r of deleted) {
            const ok = await guild.roles.create({
                name: r.name, color: r.color, hoist: r.hoist, mentionable: r.mentionable, permissions: r.permissions,
                reason: '[ANTI-RAID] Suppression de rôles en masse'
            }).then(() => true, () => false);
            if (ok) restored++;
        }
        const done = await sec.ban(guild, entry.executor.id, 'Suppression d\'un grand nombre de rôles');
        await sec.record(guild, { module: 'antirole', executorId: entry.executor.id, action: `${restored}/${deleted.length} rôles recréés, auteur ${done ? 'banni' : 'non banni (permissions)'}` });
    }
};
