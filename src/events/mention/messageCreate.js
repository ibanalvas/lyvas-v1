const { MessageFlags } = require('discord.js');
const config = require('../../config');
const { t, guildLang } = require('../../lib/i18n');

const DELETE_AFTER = 10000; // 10 secondes

function helpText(client, lang) {
    const invite = `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=${config.invite_permissions}&integration_type=0&scope=bot%20applications.commands`;
    const support = config.links?.support;

    return [
        t(lang, 'mention.title'),
        support ? t(lang, 'mention.support', { url: support }) : null,
        t(lang, 'mention.invite', { url: invite }),
        '',
        t(lang, 'mention.delete')
    ].filter((l) => l !== null).join('\n');
}

module.exports = {
    name: 'messageCreate',
    once: false,
    execute: async (message, client) => {
        if (!message.guild || message.author?.bot || !client.user) return;

        // Mention directe du bot (<@id> ou <@!id>) ; discord.js ignore @everyone et les rôles ici
        const mentioned = new RegExp(`<@!?${client.user.id}>`).test(message.content || '');
        if (!mentioned) return;

        try {
            const reply = await message.reply({
                content: helpText(client, guildLang(message.guild)),
                allowedMentions: { repliedUser: false },
                flags: MessageFlags.SuppressEmbeds
            });
            setTimeout(() => reply.delete().catch(() => {}), DELETE_AFTER);
        } catch (e) {
            console.log(`[MENTION] ${e.message}`);
        }
    }
};
