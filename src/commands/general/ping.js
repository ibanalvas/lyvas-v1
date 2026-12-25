const { ApplicationCommandType } = require('discord.js');

module.exports = {
    name: 'ping',
    description: '(🏓) Pong',
    type: ApplicationCommandType.ChatInput,
    execute: async (client, interaction) => {
        interaction.reply("(🏓) Pong")
    }
}
