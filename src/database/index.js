const fs = require('fs');
const path = require('path');
const { getClient } = require('./supabase');

// Persistance Supabase.
// Au démarrage, tout est chargé en mémoire (les lectures restent instantanées et synchrones comme avant),
// puis chaque modification est réécrite dans Supabase avec un petit délai (regroupe les écritures rapprochées).
//
// Tables : bot_stores (niveaux, tickets, giveaways, sondages, modération)
//          bot_guild_settings (réglages de chaque serveur)
// Voir supabase/schema.sql.

const T_STORES = 'bot_stores';
const T_SETTINGS = 'bot_guild_settings';
const WRITE_DELAY = 2000;   // ms entre la dernière modification et l'écriture
const RETRY_DELAY = 10000;  // ms avant de retenter après une erreur

const LEGACY_DIR = path.join(__dirname, '..', '..', 'data');
const PAGE = 1000;

const storeCache = new Map();     // name -> data (JSON)
const settingsCache = new Map();  // guildId -> config (JSON)
const entries = [];               // toutes les écritures différées (pour flushAll)
let ready = false;

function assertReady() {
    if (!ready) throw new Error('database.init() doit être terminé avant d\'utiliser la base.');
}

function explain(error, table) {
    const msg = error?.message || String(error);
    if (/relation .* does not exist|Could not find the table|schema cache/i.test(msg)) {
        return new Error(`Table « ${table} » introuvable dans Supabase. Exécute le fichier supabase/schema.sql dans le SQL Editor. (${msg})`);
    }
    if (/Invalid API key|JWT|permission denied|row-level security/i.test(msg)) {
        return new Error(`Accès refusé à Supabase : vérifie SUPABASE_SERVICE_ROLE_KEY. (${msg})`);
    }
    return new Error(`Supabase (${table}) : ${msg}`);
}

async function fetchAll(table, columns) {
    const sb = getClient();
    const rows = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await sb.from(table).select(columns).range(from, from + PAGE - 1);
        if (error) throw explain(error, table);
        rows.push(...data);
        if (data.length < PAGE) break;
    }
    return rows;
}

// Reprend une seule fois les anciens fichiers data/*.json si la base est encore vide pour eux.
async function importLegacyFiles() {
    if (!fs.existsSync(LEGACY_DIR)) return;
    const sb = getClient();

    for (const file of fs.readdirSync(LEGACY_DIR)) {
        if (!file.endsWith('.json')) continue;
        let json;
        try { json = JSON.parse(fs.readFileSync(path.join(LEGACY_DIR, file), 'utf8')); } catch { continue; }
        const name = file.slice(0, -5);

        if (name === 'guilds') {
            const rows = Object.entries(json)
                .filter(([id]) => !settingsCache.has(id))
                .map(([guild_id, config]) => ({ guild_id, config }));
            if (!rows.length) continue;
            const { error } = await sb.from(T_SETTINGS).upsert(rows);
            if (error) throw explain(error, T_SETTINGS);
            rows.forEach((r) => settingsCache.set(r.guild_id, r.config));
            console.log(`[DB] ${rows.length} serveur(s) importé(s) depuis data/guilds.json`);
        } else if (!storeCache.has(name)) {
            const { error } = await sb.from(T_STORES).upsert({ name, data: json });
            if (error) throw explain(error, T_STORES);
            storeCache.set(name, json);
            console.log(`[DB] data/${file} importé dans Supabase`);
        }
    }
}

async function init() {
    const [storeRows, settingRows] = await Promise.all([
        fetchAll(T_STORES, 'name, data'),
        fetchAll(T_SETTINGS, 'guild_id, config')
    ]);
    for (const r of storeRows) storeCache.set(r.name, r.data);
    for (const r of settingRows) settingsCache.set(r.guild_id, r.config);

    await importLegacyFiles();

    ready = true;
    console.log(`[DB] Supabase connecté (${storeCache.size} stockage(s), ${settingsCache.size} serveur(s)).`);
}

// Écriture différée générique : write() renvoie une promesse { error }.
function createWriter(label, write) {
    let timer = null;
    let dirty = false;
    let chain = Promise.resolve();

    const run = () => {
        chain = chain.then(async () => {
            if (!dirty) return;
            dirty = false;
            try {
                const { error } = await write();
                if (error) throw error;
            } catch (e) {
                dirty = true;
                console.log(`[DB] Écriture de ${label} échouée, nouvel essai dans ${RETRY_DELAY / 1000}s : ${e.message || e}`);
                schedule(RETRY_DELAY);
            }
        });
        return chain;
    };
    const schedule = (delay) => {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => { timer = null; run(); }, delay);
        timer.unref?.();
    };

    const writer = {
        touch() { dirty = true; schedule(WRITE_DELAY); },
        async flush() {
            if (timer) { clearTimeout(timer); timer = null; }
            await run();
        }
    };
    entries.push(writer);
    return writer;
}

// Stockage nommé : même interface qu'avant (store.data, store.save()).
function createStore(name, fallback) {
    assertReady();
    let data = storeCache.get(name);
    if (data === undefined) {
        data = fallback();
        storeCache.set(name, data);
    }
    const writer = createWriter(`stockage « ${name} »`, () =>
        getClient().from(T_STORES).upsert({ name, data, updated_at: new Date().toISOString() }));

    const store = { data, save: () => writer.touch(), flush: () => writer.flush() };
    store.save(); // crée la ligne si elle n'existe pas encore
    return store;
}

// Réglages par serveur.
const guildWriters = new Map();

function getAllGuildSettings() {
    assertReady();
    return Object.fromEntries(settingsCache);
}

function saveGuildSettings(guildId, config) {
    assertReady();
    settingsCache.set(guildId, config);
    let writer = guildWriters.get(guildId);
    if (!writer) {
        writer = createWriter(`réglages du serveur ${guildId}`, () =>
            getClient().from(T_SETTINGS).upsert({
                guild_id: guildId,
                config: settingsCache.get(guildId),
                updated_at: new Date().toISOString()
            }));
        guildWriters.set(guildId, writer);
    }
    writer.touch();
}

// À appeler avant d'éteindre le bot pour ne rien perdre.
async function flushAll() {
    await Promise.all(entries.map((w) => w.flush()));
}

module.exports = { init, createStore, getAllGuildSettings, saveGuildSettings, flushAll };
