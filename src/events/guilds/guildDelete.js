const guildTracker = require('../../services/guildTracker');

// Le bot a été retiré (kick, ban ou serveur supprimé).
module.exports = {
    name: 'guildDelete',
    once: false,
    execute: async (guild, client) => {
        // available === false : simple panne Discord, le bot est toujours dans le serveur
        if (guild.available === false) return;
        await guildTracker.handleLeave(guild, client)
            .catch((e) => console.log(`[GUILDS] guildDelete ${guild.id} : ${e.message}`));
    }
}
