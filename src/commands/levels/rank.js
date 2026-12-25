const { ApplicationCommandType, ApplicationCommandOptionType } = require('discord.js');
const levels = require('../../services/levels');
const guildConfig = require('../../database/guildConfig');

module.exports = {
    name: 'rank',
    description: 'Affiche ton niveau et ton XP',
    type: ApplicationCommandType.ChatInput,
    dmPermission: false,
    options: [{ name: 'membre', description: 'Un autre membre', type: ApplicationCommandOptionType.User, required: false }],
    execute: async (client, interaction) => {
        if (!guildConfig.get(interaction.guildId).levels.enabled) {
            return interaction.reply({ content: 'Le système de niveaux n\'est pas activé sur ce serveur.', ephemeral: true });
        }
        const user = interaction.options.getUser('membre') || interaction.user;
        if (user.bot) return interaction.reply({ content: 'Les bots n\'ont pas de niveau.', ephemeral: true });
        const u = levels.entry(interaction.guildId, user.id);
        if (!u) return interaction.reply({ content: `${user.username} n'a pas encore d'XP.`, ephemeral: true });

        const { level, current, needed } = levels.levelOf(u.xp);
        const filled = Math.round((current / needed) * 12);
        await interaction.reply({
            embeds: [{
                color: 0x5865f2,
                author: { name: user.username, icon_url: user.displayAvatarURL({ size: 64 }) },
                fields: [
                    { name: 'Niveau', value: String(level), inline: true },
                    { name: 'Rang', value: `#${levels.rankOf(interaction.guildId, user.id)}`, inline: true },
                    { name: 'XP total', value: String(u.xp), inline: true },
                    { name: 'Progression', value: `${'▓'.repeat(filled)}${'░'.repeat(12 - filled)}\n${current} / ${needed} XP` }
                ]
            }]
        });
    }
};
