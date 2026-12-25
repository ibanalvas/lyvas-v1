const fs = require('fs');
const path = require('path');
const colors = require('colors');

const COMMANDS_DIR = path.join(__dirname, '..', 'commands');
const EVENTS_DIR = path.join(__dirname, '..', 'events');

const jsFiles = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
const subDirs = (dir) => fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

// Charge src/commands/<catégorie>/*.js dans client.slashCommands (l'envoi à Discord se fait au « ready »).
function loadCommands(client) {
    for (const category of subDirs(COMMANDS_DIR)) {
        for (const file of jsFiles(path.join(COMMANDS_DIR, category))) {
            const command = require(path.join(COMMANDS_DIR, category, file));
            if (!command.name) { console.log(`[SLASH COMMANDS] ${category}/${file} ignoré (pas de « name »)`.yellow); continue; }
            if (client.slashCommands.has(command.name)) throw new Error(`Commande en double : /${command.name} (${category}/${file})`);
            client.slashCommands.set(command.name, command);
        }
    }
    console.log(`[SLASH COMMANDS] ${client.slashCommands.size} commande(s) chargée(s)`.bold.green);
}

// Charge src/events/<groupe>/*.js : chaque fichier exporte { name, once, execute(...args, client) }.
function loadEvents(client) {
    let count = 0;
    for (const group of subDirs(EVENTS_DIR)) {
        for (const file of jsFiles(path.join(EVENTS_DIR, group))) {
            const event = require(path.join(EVENTS_DIR, group, file));
            if (!event.name || typeof event.execute !== 'function') { console.log(`[EVENTS] ${group}/${file} ignoré`.yellow); continue; }
            const run = (...args) => Promise.resolve(event.execute(...args, client))
                .catch((e) => console.log(`[EVENTS] ${event.name} (${group}/${file}) : ${e.message}`.red));
            if (event.once) client.once(event.name, run); else client.on(event.name, run);
            count++;
        }
    }
    console.log(`[EVENTS] ${count} événement(s) chargé(s)`.bold.green);
}

// Envoie les commandes à Discord (à appeler quand le bot est connecté).
// Les commandes « devOnly » ne sont jamais globales : elles ne sont envoyées qu'au serveur config.dev_guild_id.
async function registerCommands(client) {
    const config = require('../config');
    const all = [...client.slashCommands.values()];
    await client.application.commands.set(all.filter((c) => !c.devOnly));
    const dev = all.filter((c) => c.devOnly);
    if (dev.length && config.dev_guild_id) {
        const guild = await client.guilds.fetch(config.dev_guild_id).catch(() => null);
        if (guild) await guild.commands.set(dev);
        else console.log(`[SLASH COMMANDS] DEV_GUILD_ID ${config.dev_guild_id} introuvable : commandes développeur non enregistrées`.yellow);
    } else if (dev.length) console.log('[SLASH COMMANDS] DEV_GUILD_ID non défini : commandes développeur non enregistrées'.yellow);
    console.log('API > Commandes synchronisées avec Discord.'.bold.green);
}

module.exports = { loadCommands, loadEvents, registerCommands };
