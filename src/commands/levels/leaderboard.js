const { ApplicationCommandType } = require('discord.js');
const levels = require('../../services/levels');
const guildConfig = require('../../database/guildConfig');

module.exports = {
    name: 'leaderboard',
    description: 'Classement des 10 membres les plus actifs',
    type: ApplicationCommandType.ChatInput,
    dmPermission: false,
    execute: async (client, interaction) => {
        if (!guildConfig.get(interaction.guildId).levels.enabled) {
            return interaction.reply({ content: 'Le système de niveaux n\'est pas activé sur ce serveur.', ephemeral: true });
        }
        const rows = levels.top(interaction.guildId, 10);
        if (!rows.length) return interaction.reply({ content: 'Personne n\'a encore gagné d\'XP.', ephemeral: true });
        const lines = rows.map((r, i) => `**${i + 1}.** <@${r.id}> · niveau ${levels.levelOf(r.xp).level} · ${r.xp} XP`);
        await interaction.reply({
            embeds: [{ color: 0x5865f2, title: `Classement de ${interaction.guild.name}`, description: lines.join('\n') }],
            allowedMentions: { parse: [] }
        });
    }
};
