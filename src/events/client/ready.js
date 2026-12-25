const { ActivityType } = require('discord.js');
const config = require('../../config');
const { registerCommands } = require('../../core/loader');

module.exports = {
    name: 'clientReady',
    once: true,
    execute: async (client) => {
        console.log(`[READY] ${client.user.tag} (${client.user.id}) is ready !`.green);

        await registerCommands(client).catch((e) => console.log(`[SLASH COMMANDS] Synchronisation impossible : ${e.message}`.red));

        // Met les membres en cache : nécessaire pour détecter les rôles donnés / retirés (logs, sécurité)
        for (const guild of client.guilds.cache.values()) {
            guild.members.fetch().catch((e) => console.log(`[READY] Membres de ${guild.name} non chargés : ${e.message}`));
        }

        // Services qui écoutent le client
        require('../../services/logEvents')(client);   // journal des événements
        require('../../services/scheduler')(client);   // fin des sondages, giveaways, bans temporaires

        // Liste des serveurs dans Supabase
        require('../../services/guildTracker').syncGuilds(client)
            .catch((e) => console.log(`[GUILDS] Synchronisation impossible : ${e.message}`));

        // Statuts qui tournent
        let index = 0;
        const updateStatus = () => {
            const servers = client.guilds.cache.size;
            const members = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
            const text = config.statuses[index]
                .replace('{servers}', servers)
                .replace('{members}', members)
                .replace('{ping}', Math.round(client.ws.ping));
            client.user.setPresence({ activities: [{ name: text, type: ActivityType.Watching }], status: 'online' });
            index = (index + 1) % config.statuses.length;
        };
        updateStatus();
        setInterval(updateStatus, config.status_interval * 1000);
    }
};
