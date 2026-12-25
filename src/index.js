require('colors');
const config = require('./config');
const database = require('./database');
const { createClient } = require('./core/client');
const { loadCommands, loadEvents } = require('./core/loader');
const { installShutdown } = require('./core/shutdown');

process.on('unhandledRejection', (error) => {
    if (error?.code === 10062) return; // Unknown interaction
    console.log(`[ERROR] ${error?.stack || error}`.red);
});

(async () => {
    // 1. Les données sont chargées depuis Supabase avant tout le reste
    try {
        await database.init();
    } catch (e) {
        console.log(`[DB] ${e.message}`.red);
        process.exit(1);
    }

    // 2. Client Discord + commandes + événements (les modules lisent la base : elle doit être prête)
    const client = createClient();
    loadCommands(client);
    loadEvents(client);
    installShutdown(client);

    // 3. Connexion
    await client.login(config.token);
})();
