# lyvas-bot

Bot Discord (discord.js v14) : modération, niveaux, giveaways, sondages, bienvenue, logs, tickets, sécurité anti-raid.
Toutes les données sont dans Supabase.

## Installation
1. `npm install`
2. Copie `.env.example` en `.env` et remplis-le (token du bot, URL Supabase, clé **service_role**).
3. Crée la base : exécute `supabase/schema.sql` dans le SQL Editor de Supabase, ou laisse Claude le faire avec `claude-supabase-setup.md`.
4. Portail développeur Discord > Bot > active les intents « Server Members » et « Message Content ».
5. `npm start`

Au premier démarrage, les anciens fichiers `data/*.json` sont importés automatiquement dans Supabase.

## Structure
```
src/
  index.js          démarrage (base -> client -> commandes/événements -> connexion)
  config/           réglages (config/index.js)
  core/             client Discord, chargeur de commandes/événements, arrêt propre
  database/         Supabase : client, chargement/écriture différée, réglages par serveur, stockages
  services/         logique métier : moderation, tickets, security, levels, giveaways, polls, welcome, logs...
  lib/              petits utilitaires sans état (durées, messages, carte de bienvenue...)
  commands/<catégorie>/*.js   une commande slash par fichier (réglages : uniquement /panel)
  panel/            sections du panneau /panel (sécurité, règlement, giveaways, sondages, embed, outils communs)
  events/<groupe>/*.js        un événement par fichier : { name, once, execute(...args, client) }
  assets/           polices et image de la carte de bienvenue
supabase/schema.sql tables Supabase
data/               anciens JSON (import unique au premier démarrage)
```
Ajouter une commande ou un événement = créer un fichier dans le bon dossier, rien d'autre à brancher.

## Console développeur (/dev-stats)
Remplace l'ancien dashboard web. Dans `.env` : `DEV_DISCORD_IDS` (ton ID Discord) et `DEV_GUILD_ID` (ton serveur support).
- La commande n'est enregistrée que sur `DEV_GUILD_ID`, jamais en global, et n'apparaît pas dans `/help`.
- Le contrôle d'accès est refait à chaque exécution et à chaque clic de bouton : un autre compte reçoit « Commande réservée au développeur ».
- Réponse éphémère (toi seul la vois). Vues : Aperçu (chiffres clés, ajouts/retraits sur 14 jours, top serveurs), Serveurs, Sécurité ; bouton Actualiser.
- Une commande réservée au dev = `devOnly: true` dans son fichier (dossier `src/commands/dev/`).

## Tickets
La section Tickets de `/panel` (salon, catégorie, rôle staff, transcripts facultatifs, textes) publie le panneau « Open a ticket ».
Parcours : bouton -> choix de catégorie (Report / Question / Other) -> salon du ticket -> Close -> transcript (Yes / No) envoyé dans le salon de logs.

## Panneau de contrôle : `/panel`
**Tout se règle depuis `/panel`** (il n'y a plus de commandes de réglage séparées). La commande est réservée aux administrateurs : elle est masquée aux autres, et chaque clic revérifie la permission. Elle ouvre un message privé avec un menu pour passer d'une section à l'autre :

| Section | Réglages |
|---|---|
| 🏠 Accueil | résumé de tout |
| 🌐 Langue | Français, English, automatique |
| 🛡️ Sécurité | 11 protections, liste blanche, salons exemptés, mode raid, limite anti-join |
| 📋 Logs | salon et types d'événements |
| 👋 Bienvenue | activer, salon, rôle automatique, textes, essai |
| 📈 Niveaux | activer, salon, XP et délai, message, récompenses de rôles |
| ⚖️ Sanctions | paliers automatiques, MP, ajout et retrait de paliers |
| 📜 Règlement | salon, rôle « J'accepte », publication FR / EN (avec bouton de traduction) |
| 🎫 Tickets | salon, catégorie, rôle staff, transcripts, textes, publication |
| 🎉 Giveaways | lancer, terminer, retirer au sort |
| 📊 Sondages | créer (`oui non`, `"deux mots"`, `A \| B`, vide = Oui / Non), terminer |
| ✉️ Embed | envoyer un message mis en forme dans un salon |

Dans la section Sécurité, seul le propriétaire du serveur modifie les protections (le mode raid reste accessible aux administrateurs).
Le code des sections est dans `src/commands/settings/panel.js` et `src/panel/`.

## Autres commandes
Modération (`/warn`, `/warnings`, `/unwarn`, `/mute`, `/unmute`, `/kick`, `/ban`, `/unban`, `/clear`), niveaux (`/rank`, `/leaderboard`), `/ticket-close`, `/help` et `/ping`.

## Sécurité
Les protections sont désactivées par défaut : le propriétaire les active dans `/panel` (section Sécurité).
Le bot a besoin de « Voir les logs du serveur » pour identifier l'auteur des actions.
Seuils (nombre d'actions avant sanction, anti-spam...) : `security` dans `src/config/index.js`.

## Langues (FR / EN)
Une langue par serveur : section Langue de `/panel` (Français, English ou Auto). Les textes sont dans `src/locales/fr.js` et `en.js`
(même clé dans les deux fichiers), utilisés avec `t(lang, 'cle')` de `src/lib/i18n.js`.
`/help` est public ; seul celui qui l'a tapé peut changer de catégorie.
