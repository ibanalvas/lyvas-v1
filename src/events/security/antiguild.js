const sec = require('../../services/security');

// Nom ou icône du serveur modifié par un membre non autorisé : retour à l'ancienne version.
module.exports = {
    name: 'guildUpdate',
    once: false,
    execute: async (oldGuild, newGuild, client) => {
        if (!sec.isActive(newGuild, 'antiguild')) return;
        const nameChanged = oldGuild.name !== newGuild.name;
        const iconChanged = oldGuild.icon !== newGuild.icon;
        if (!nameChanged && !iconChanged) return;

        const entry = await sec.findEntry(newGuild, sec.AuditLogEvent.GuildUpdate, { targetId: newGuild.id });
        if (!entry?.executor || sec.isExempt(newGuild, entry.executor.id)) return;

        const reverted = [];
        if (nameChanged && await newGuild.setName(oldGuild.name, '[ANTI-RAID] Nom du serveur modifié').then(() => true, () => false)) reverted.push('nom');
        if (iconChanged && await newGuild.setIcon(oldGuild.iconURL({ extension: 'png', size: 1024 }) ?? null, '[ANTI-RAID] Icône du serveur modifiée').then(() => true, () => false)) reverted.push('icône');
        sec.dm(entry.executor, `⚠️ Vous n'êtes pas autorisé à modifier l'apparence du serveur \`${oldGuild.name}\`.`);
        await sec.record(newGuild, { module: 'antiguild', executorId: entry.executor.id, action: reverted.length ? `Rétabli : ${reverted.join(', ')}` : 'Modification non annulée (permissions)' });
    }
};
