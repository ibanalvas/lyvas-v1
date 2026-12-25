const { ApplicationCommandType } = require('discord.js');
const tickets = require('../../services/tickets');

module.exports = {
    name: 'ticket-close',
    description: 'Ferme le ticket dans lequel tu écris',
    type: ApplicationCommandType.ChatInput,
    dmPermission: false,
    execute: (client, interaction) => tickets.close(interaction)
};
