const database = require('../database');

// Arrêt propre : on termine d'écrire les données dans Supabase avant de quitter.
function installShutdown(client) {
    let stopping = false;
    const shutdown = async (signal) => {
        if (stopping) return;
        stopping = true;
        console.log(`[SYSTEM] ${signal} reçu, enregistrement des données...`);
        try { await database.flushAll(); } catch (e) { console.log(`[DB] ${e.message}`.red); }
        client.destroy();
        process.exit(0);
    };
    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
}

module.exports = { installShutdown };
