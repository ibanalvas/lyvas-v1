// Français : langue de référence. Les descriptions des commandes sont lues directement dans leurs fichiers.
module.exports = {
    // --- Général
    'err.unknown': 'Commande inconnue.',
    'err.generic': 'Une erreur est survenue.',
    'err.dev_only': 'Commande réservée au développeur.',
    'rules.not_configured': 'Le bouton n\'est plus configuré.',
    'rules.already': 'Tu as déjà accepté le règlement.',
    'rules.accepted': 'Règlement accepté, bienvenue !',

    // --- Mention du bot
    'mention.title': '**Utilisez-moi en commandes Slash ! Pour commencer, voici /help**',
    'mention.support': '> - Lien vers mon serveur [Discord]({url}) pour avoir de l\'aide.',
    'mention.invite': '> - Lien pour m\'[ajouter]({url}) sur tes serveurs.',
    'mention.delete': '*CE MESSAGE SE SUPPRIMERA DANS 10 SECONDES*',

    // --- /langue
    'lang.current': 'Langue du serveur : **{lang}**{auto}',
    'lang.auto_suffix': ' (automatique)',
    'lang.set': 'Langue du serveur : **{lang}**.',
    'lang.auto': 'Langue automatique : **{lang}** (selon la langue du serveur).',

    // --- /help
    'help.author': '{bot} · Centre d\'aide',
    'help.intro': 'Modération, sécurité anti-raid, niveaux, tickets, giveaways… **{count} commandes** à ta disposition.',
    'help.pick': '👇 **Choisis une catégorie** dans le menu ci-dessous pour voir les commandes, leurs arguments et les permissions nécessaires.',
    'help.start.title': '🚀 Pour bien démarrer',
    'help.start.panel': '`/panel` · **tout configurer au même endroit** : sécurité, logs, bienvenue, niveaux, sanctions, règlement, tickets, giveaways, sondages, embeds',
    'help.read.title': '📖 Comment lire l\'aide',
    'help.read.body': '`<argument>` obligatoire · `[argument]` facultatif\n🔑 permission nécessaire pour utiliser la commande\nLes noms d\'arguments sont ceux affichés par Discord.',
    'help.footer.home': 'Tape /help à tout moment · {count} commandes',
    'help.footer.cat': '<obligatoire> [facultatif] · 🔑 permission nécessaire',
    'help.placeholder': '📂 Choisis une catégorie…',
    'help.home.label': 'Accueil',
    'help.home.desc': 'Vue d\'ensemble des catégories',
    'help.btn.support': 'Serveur de support',
    'help.btn.invite': 'Inviter le bot',
    'help.btn.tutorial': 'Tutoriel',
    'help.not_yours': 'Ce menu appartient à {user}. Tape `/help` pour avoir le tien.',

    // --- Catégories de /help
    'cat.moderation.label': 'Modération', 'cat.moderation.desc': 'Sanctionner et nettoyer',
    'cat.securite.label': 'Sécurité', 'cat.securite.desc': 'Anti-raid et paliers de sanctions',
    'cat.niveaux.label': 'Niveaux', 'cat.niveaux.desc': 'XP, classement et récompenses',
    'cat.animations.label': 'Animations', 'cat.animations.desc': 'Giveaways, sondages et embeds',
    'cat.serveur.label': 'Panneau', 'cat.serveur.desc': 'Tous les réglages du bot',
    'cat.tickets.label': 'Tickets', 'cat.tickets.desc': 'Fermer un ticket',
    'cat.utilitaire.label': 'Utilitaire', 'cat.utilitaire.desc': 'Aide et latence du bot',
    'cat.autres.label': 'Autres', 'cat.autres.desc': 'Autres commandes',

    // --- Permissions
    'perm.administrator': 'Administrateur',
    'perm.manage_guild': 'Gérer le serveur',
    'perm.manage_messages': 'Gérer les messages',
    'perm.moderate_members': 'Exclure temporairement des membres',
    'perm.kick_members': 'Expulser des membres',
    'perm.ban_members': 'Bannir des membres'
};
