module.exports = {
    name: 'messageCreate',
    once: false,
    execute: async (message) => {
        try { await require('../../services/levels').onMessage(message); }
        catch (e) { console.log(`[NIVEAUX] ${e.message}`); }
    }
};
