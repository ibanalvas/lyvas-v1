const sec = require('../../services/security');

// Un rôle reçoit une permission dangereuse par un membre non autorisé : permissions rétablies.
module.exports = {
    name: 'roleUpdate',
    once: false,
    execute: async (oldRole, newRole, client) => {
        const guild = newRole.guild;
        if (!sec.isActive(guild, 'antiperm')) return;
        const added = sec.DANGEROUS.filter((p) => newRole.permissions.has(p) && !oldRole.permissions.has(p));
        if (!added.length) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.RoleUpdate, { targetId: newRole.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const done = await newRole.setPermissions(oldRole.permissions, '[ANTI-RAID] Permissions dangereuses ajoutées').then(() => true, () => false);
        sec.dm(entry.executor, `⚠️ Vous n'êtes pas autorisé à donner ces permissions au rôle \`${newRole.name}\` sur \`${guild.name}\`.`);
        await sec.record(guild, { module: 'antiperm', executorId: entry.executor.id, targetId: newRole.id, action: done ? `Permissions du rôle « ${newRole.name} » rétablies` : 'Permissions non rétablies (hiérarchie)', detail: new sec.PermissionsBitField(added).toArray().join(', ') });
    }
};
