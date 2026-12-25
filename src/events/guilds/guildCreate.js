const guildTracker = require('../../services/guildTracker');

// Le bot vient d'être ajouté sur un serveur.
module.exports = {
    name: 'guildCreate',
    once: false,
    execute: async (guild, client) => {
        await guildTracker.handleJoin(guild, client)
            .catch((e) => console.log(`[GUILDS] guildCreate ${guild.id} : ${e.message}`));
    }
}
