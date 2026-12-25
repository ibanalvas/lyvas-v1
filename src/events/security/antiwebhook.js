const sec = require('../../services/security');

// Un webhook est créé par un membre non autorisé : il est supprimé.
module.exports = {
    name: 'webhooksUpdate',
    once: false,
    execute: async (channel, client) => {
        const guild = channel.guild;
        if (!guild || !sec.isActive(guild, 'antiwebhook')) return;

        const entry = await sec.findEntry(guild, sec.AuditLogEvent.WebhookCreate, { maxAge: 10000 });
        if (!entry?.executor || sec.isExempt(guild, entry.executor.id)) return;

        const hooks = await channel.fetchWebhooks().catch(() => null);
        const hook = hooks?.get(entry.targetId);
        if (!hook) return;
        const done = await hook.delete('[ANTI-RAID] Webhook créé par un membre non autorisé').then(() => true, () => false);
        sec.dm(entry.executor, `⚠️ Vous n'êtes pas autorisé à créer des webhooks sur le serveur \`${guild.name}\`.`);
        await sec.record(guild, { module: 'antiwebhook', executorId: entry.executor.id, targetId: entry.targetId, action: done ? `Webhook supprimé dans #${channel.name}` : 'Webhook non supprimé (permissions)' });
    }
};
