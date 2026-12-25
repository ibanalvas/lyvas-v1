require('dotenv').config();

module.exports = {
    token: process.env.DISCORD_TOKEN || "your-token",   // à mettre dans le fichier .env
    client_id: "888146772856283158",   // Identifiant d'application (portail développeur)

    // Développeur(s) autorisé(s) à utiliser /dev-stats : identifiants Discord séparés par des virgules (.env).
    // Vide = personne. Aucune commande développeur ne répond à un autre compte.
    dev_ids: (process.env.DEV_DISCORD_IDS || "").split(",").map((s) => s.trim()).filter(Boolean),

    // Serveur (ton serveur support) où les commandes développeur sont enregistrées. Elles n'existent pas ailleurs.
    dev_guild_id: process.env.DEV_GUILD_ID || "",

    // Salon (de ton serveur support) où le bot annonce quand il est ajouté / retiré d'un serveur.
    // Laisse vide pour désactiver ces annonces.
    guild_log_channel_id: process.env.GUILD_LOG_CHANNEL_ID || "",

    // Permissions demandées dans le lien d'invitation du bouton « Invite le bot »
    invite_permissions: "2147609656",

    // Lien affiché en haut du MP de remerciement (nom du bot cliquable)
    author_url: "https://youtube.com/@ibanalvas/",

    // Seuils de l'anti-raid (modifiables ici)
    security: {
        massActionThreshold: 5,         // actions identiques d'un même membre avant sanction (bans, salons, rôles)
        massActionWindowMs: 10 * 60e3,  // ... dans cette durée
        spamMessages: 5,                // messages avant sanction de l'anti-spam
        spamWindowMs: 5000,             // ... dans cette durée
        joinWindowMs: 5000              // durée de comptage des arrivées (anti-join)
    },

    // Statuts qui tournent (activité "Regarde")
    // Variables disponibles : {servers} {members} {ping}
    statuses: [
        "{servers} serveurs",
        "{members} membres",
        "Ping : {ping}ms"
    ],

    // Délai entre chaque changement de statut (en secondes, 15 minimum conseillé)
    status_interval: 15,

    // Liens affichés quand on mentionne le bot (laisse vide pour masquer la ligne)
    links: {
        support: "https://discord.gg/6zXfSR7gn5",   // invitation de ton serveur d'aide, ex. https://discord.gg/xxxxxx
        tutorial: "https://youtube.com/@ibanalvas"   // lien du tutoriel du bot (vide = le bouton « Tutoriel du bot » est masqué)
    }
}
