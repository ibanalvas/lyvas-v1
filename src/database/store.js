// Stockages du bot (niveaux, tickets, giveaways, sondages, modération).
// Les données sont enregistrées dans Supabase (table bot_stores) : voir utils/database.js.
const { createStore } = require('./index');

module.exports = { createStore };
