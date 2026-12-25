const { createClient } = require('@supabase/supabase-js');

// Client Supabase unique. Le bot utilise la clé « service role » (côté serveur uniquement).
// Ne jamais mettre cette clé dans le code ni sur GitHub : elle va dans le fichier .env.
let client = null;

function getClient() {
    if (client) return client;

    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !key) {
        throw new Error('SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis dans le fichier .env');
    }
    if (key.startsWith('sb_publishable_')) {
        throw new Error('SUPABASE_SERVICE_ROLE_KEY contient une clé publique (sb_publishable_…). Utilise la clé service_role (Supabase > Project Settings > API Keys), pas la clé publique.');
    }

    client = createClient(url, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        realtime: { transport: require('ws') }   // Node 20 n'a pas de WebSocket natif
    });
    return client;
}

module.exports = { getClient };
