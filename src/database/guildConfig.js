const database = require('./index');

// Réglages par serveur, enregistrés dans Supabase (table bot_guild_settings).
const data = database.getAllGuildSettings();

const DEFAULT_WELCOME = {
    enabled: false,
    channelId: null,   // salon où la bienvenue est envoyée
    roleId: null,      // rôle donné automatiquement aux nouveaux membres
    message: 'Bienvenue {user} sur **{server}** ! Tu es le membre n°{count}.',
    cardTitle: 'Bienvenue'
};

const DEFAULT_LOGS = {
    channelId: null,   // salon des logs (aucun = logs désactivés)
    categories: {
        members: true,       // arrivées, départs, expulsions, bannissements
        memberRoles: true,   // rôles donnés / retirés aux membres
        nicknames: true,     // changements de pseudo
        server: true,        // modifications des paramètres du serveur
        channels: true,      // salons créés / modifiés / supprimés
        roles: true,         // rôles créés / modifiés / supprimés
        moderation: true,    // avertissements, mutes, expulsions, bannissements (commandes et paliers)
        security: true       // actions de l'anti-raid (bannissements, annulations, mode raid)
    }
};

const DEFAULT_ANNOUNCE = {
    channelId: null,     // salon où le webhook est créé
    webhookId: null,
    webhookToken: null,
    name: 'Annonces',    // nom affiché pour les annonces
    avatarUrl: ''        // avatar (URL https), vide = avatar par défaut
};

const RULES_TEXT = {
    message: [
        'Ne doit pas contenir de caractères pornographiques / +18',
        'Ne doit pas ressembler à celui d\'un membre du staff',
        'Aucun propos racistes, homophobes, sexistes ou liés à la drogue',
        'Peu de caractères spéciaux (à la fin uniquement)',
        'La politesse est obligatoire (bonjour, au revoir)',
        'Langage correct et respectueux',
        'Aucun selfbot ou outil interdit par le ToS',
        'Pas de contenu pornographique',
        'Pas de flood ni de spam',
        'Le troll est autorisé dans la limite du raisonnable',
        'Toutes les pubs malveillantes ou interdites sont prohibées'
    ],
    vocal: [
        'Ne pas crier',
        'Pas de modificateur de voix',
        'Ne pas couper la parole',
        'Ne pas spam le micro',
        'Soundboards interdites'
    ]
};
const bullets = (list) => list.map((l) => `• ${l}`).join('\n');

const DEFAULT_RULES = {
    channelId: null,
    webhookId: null,
    webhookToken: null,
    name: 'Règlement',
    avatarUrl: '',
    messageId: null,      // message déjà publié (mis à jour au lieu d'être recréé)
    acceptRoleId: null,   // rôle donné au clic sur « J'accepte » (vide = pas de bouton)
    // Variables : {server} {bot} {site} {user} {date} {heure}
    payload: {
        content: '',
        embeds: [{
            title: '📜 Règlement du serveur {server}',
            description: 'Les règles à respecter sur le serveur **{server}**\n\nVotre pseudonyme et votre avatar sur Discord :',
            color: '#5865f2',
            fields: [
                { name: '📝 En Message', value: bullets(RULES_TEXT.message), inline: false },
                { name: '🎤 En Vocal', value: bullets(RULES_TEXT.vocal), inline: false }
            ],
            footer: { text: 'Made with {bot} ❤️ by {user} - {date} - {heure}' }
        }]
    }
};

const DEFAULT_LEVELS = {
    enabled: false,
    channelId: null,     // salon du message de niveau (vide = salon du message)
    message: 'GG {user}, tu passes niveau **{level}** !',
    xpMin: 15,
    xpMax: 25,
    cooldown: 60,        // secondes entre deux gains d'XP
    rewards: []          // [{ level, roleId }]
};

const DEFAULT_MODERATION = {
    autoSanctions: true,
    dmUser: true,        // prévenir le membre en message privé
    // Paliers : à N infractions (avertissements), sanction automatique. hours = 0 : définitif (ban) ou sans objet
    tiers: [
        { count: 5, action: 'mute', hours: 24 },
        { count: 10, action: 'mute', hours: 168 },
        { count: 15, action: 'ban', hours: 720 },
        { count: 20, action: 'ban', hours: 0 }
    ]
};

// Sécurité (anti-raid). Tout est désactivé par défaut : le propriétaire active les modules dans /panel (section Sécurité).
const DEFAULT_SECURITY = {
    whitelist: [],       // membres exemptés (le propriétaire du serveur et le bot le sont toujours)
    raidmode: false,     // invitations désactivées
    joinLimit: 10,       // arrivées en quelques secondes avant le mode raid automatique
    modules: {
        antibot: false, antiwebhook: false, antiban: false, antichannel: false, antirole: false, antiguild: false,
        antiperm: false, antispam: false, antijoin: false, antilink: false, antiinvite: false
    },
    exceptions: { antispam: [], antilink: [], antiinvite: [] }   // salons exemptés
};

function save(guildId) {
    database.saveGuildSettings(guildId, data[guildId]);
}

module.exports = {
    DEFAULT_WELCOME,
    DEFAULT_LOGS,
    DEFAULT_ANNOUNCE,
    DEFAULT_RULES,
    DEFAULT_LEVELS,
    DEFAULT_MODERATION,
    DEFAULT_SECURITY,

    get(guildId) {
        const g = data[guildId] || {};
        return {
            language: g.language || null,   // 'fr' | 'en' | null (automatique)
            welcome: { ...DEFAULT_WELCOME, ...(g.welcome || {}) },
            announce: { ...DEFAULT_ANNOUNCE, ...(g.announce || {}) },
            rules: { ...DEFAULT_RULES, ...(g.rules || {}) },
            levels: { ...DEFAULT_LEVELS, ...(g.levels || {}) },
            moderation: { ...DEFAULT_MODERATION, ...(g.moderation || {}) },
            security: {
                ...DEFAULT_SECURITY,
                ...(g.security || {}),
                modules: { ...DEFAULT_SECURITY.modules, ...(g.security?.modules || {}) },
                exceptions: { ...DEFAULT_SECURITY.exceptions, ...(g.security?.exceptions || {}) }
            },
            logs: {
                ...DEFAULT_LOGS,
                ...(g.logs || {}),
                categories: { ...DEFAULT_LOGS.categories, ...(g.logs?.categories || {}) }
            }
        };
    },

    setWelcome(guildId, welcome) {
        data[guildId] = { ...(data[guildId] || {}), welcome: { ...DEFAULT_WELCOME, ...welcome } };
        save(guildId);
    },

    setLogs(guildId, logs) {
        data[guildId] = {
            ...(data[guildId] || {}),
            logs: {
                channelId: logs.channelId ?? null,
                categories: { ...DEFAULT_LOGS.categories, ...(logs.categories || {}) }
            }
        };
        save(guildId);
    },

    setAnnounce(guildId, announce) {
        data[guildId] = { ...(data[guildId] || {}), announce: { ...DEFAULT_ANNOUNCE, ...announce } };
        save(guildId);
    },

    setRules(guildId, rules) {
        data[guildId] = { ...(data[guildId] || {}), rules: { ...DEFAULT_RULES, ...rules } };
        save(guildId);
    },

    setLevels(guildId, levels) {
        data[guildId] = { ...(data[guildId] || {}), levels: { ...DEFAULT_LEVELS, ...levels } };
        save(guildId);
    },

    setSecurity(guildId, security) {
        data[guildId] = { ...(data[guildId] || {}), security: { ...DEFAULT_SECURITY, ...security } };
        save(guildId);
    },

    setLanguage(guildId, language) {
        data[guildId] = { ...(data[guildId] || {}), language };
        save(guildId);
    },

    setModeration(guildId, moderation) {
        data[guildId] = { ...(data[guildId] || {}), moderation: { ...DEFAULT_MODERATION, ...moderation } };
        save(guildId);
    }
};
