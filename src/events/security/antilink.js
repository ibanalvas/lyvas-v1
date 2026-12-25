const sec = require('../../services/security');

const LINK = /(https?:\/\/|www\.)[^\s/$.?#][^\s]*/i;
const INVITE = /(discord\.gg|discord\.me|discordapp\.com\/invite|discord\.com\/invite)\/[a-z0-9-]+/i;

// Liens et invitations Discord envoyés par un membre non autorisé : message supprimé.
module.exports = {
    name: 'messageCreate',
    once: false,
    execute: async (message, client) => {
        const guild = message.guild;
        if (!guild || message.author.bot || !message.content) return;
        if (!sec.isActive(guild, 'antilink') && !sec.isActive(guild, 'antiinvite')) return;
        if (sec.isExempt(guild, message.author.id)) return;

        let module = null;
        if (INVITE.test(message.content) && sec.isActive(guild, 'antiinvite') && !sec.isException(guild, 'antiinvite', message.channelId)) module = 'antiinvite';
        else if (LINK.test(message.content) && sec.isActive(guild, 'antilink') && !sec.isException(guild, 'antilink', message.channelId)) module = 'antilink';
        if (!module) return;

        await message.delete().catch(() => {});
        const what = module === 'antiinvite' ? 'des invitations' : 'des liens';
        sec.dm(message.author, `⚠️ Vous n'êtes pas autorisé à envoyer ${what} dans le salon #${message.channel.name} (\`${guild.name}\`).`);
        await sec.record(guild, { module, executorId: message.author.id, action: `Message supprimé dans #${message.channel.name}`, color: 0xf5c542 });
    }
};
