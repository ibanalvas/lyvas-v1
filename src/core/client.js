const { Client, Collection, GatewayIntentBits } = require('discord.js');

// Intents :
//  - GuildMembers et MessageContent sont « privilégiés » : à activer dans le portail développeur
//    (Bot > Privileged Gateway Intents). MessageContent sert à l'anti-spam / anti-liens et aux transcripts de tickets.
function createClient() {
    const client = new Client({
        intents: [
            GatewayIntentBits.Guilds,
            GatewayIntentBits.GuildMembers,
            GatewayIntentBits.GuildModeration,   // bannissements / débannissements
            GatewayIntentBits.GuildWebhooks,     // anti-webhook
            GatewayIntentBits.GuildMessages,
            GatewayIntentBits.MessageContent
        ],
        allowedMentions: { parse: ['users'], repliedUser: false }
    });
    client.slashCommands = new Collection();
    return client;
}

module.exports = { createClient };
