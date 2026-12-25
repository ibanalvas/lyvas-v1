const sec = require('../../services/security');

// Un membre reçoit un rôle à permissions dangereuses de la part d'un membre non autorisé : rôle retiré.
module.exports = {
    name: 'guildMemberUpdate',
    once: false,
    execute: async (oldMember, newMember, client) => {
        const guild = newMember.guild;
        if (oldMember.partial || !sec.isActive(guild, 'antiperm')) return;
        const risky = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id) && !r.managed && sec.dangerousIn(r.permissions).length);
        if (!risky.size) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.MemberRoleUpdate, { targetId: newMember.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const done = await newMember.roles.remove([...risky.keys()], '[ANTI-RAID] Rôle à permissions dangereuses').then(() => true, () => false);
        sec.dm(entry.executor, `⚠️ Vous n'êtes pas autorisé à donner des rôles à permissions dangereuses sur \`${guild.name}\`.`);
        await sec.record(guild, { module: 'antiperm', executorId: entry.executor.id, targetId: newMember.id, action: done ? `Rôle(s) retiré(s) : ${risky.map((r) => r.name).join(', ')}` : 'Rôle(s) non retiré(s) (hiérarchie)' });
    }
};
