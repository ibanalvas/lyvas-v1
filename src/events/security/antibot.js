const sec = require('../../services/security');

// Un bot est ajouté par un membre non autorisé : le bot ajouté est banni.
module.exports = {
    name: 'guildMemberAdd',
    once: false,
    execute: async (member, client) => {
        if (!member.user.bot || member.id === client.user.id) return;
        const guild = member.guild;
        if (!sec.isActive(guild, 'antibot')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.BotAdd, { targetId: member.id });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const done = await sec.ban(guild, member.id, `Bot ajouté par @${entry.executor.username}`);
        sec.dm(entry.executor, `⚠️ Vous n'êtes pas autorisé à ajouter des bots sur le serveur \`${guild.name}\`.`);
        await sec.record(guild, { module: 'antibot', executorId: entry.executor.id, targetId: member.id, action: done ? `Bot « ${member.user.tag} » banni` : `Bot « ${member.user.tag} » non banni (permissions)` });
    }
};
