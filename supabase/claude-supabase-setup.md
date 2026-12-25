# Configurer Supabase automatiquement avec Claude

Ce fichier sert à demander à Claude (claude.ai) de créer le projet Supabase du bot, d'y installer les tables et de te donner les informations pour ton `.env`.

## Ce que tu dois faire

1. Sur claude.ai, va dans **Paramètres > Connecteurs**, ajoute **Supabase** et connecte ton compte Supabase (crée-en un gratuit sur https://supabase.com si besoin).
2. Ouvre une nouvelle conversation, joins ce fichier **et** `supabase/schema.sql`, puis envoie le message ci-dessous.

## Message à envoyer à Claude

```
Utilise le connecteur Supabase pour préparer la base de mon bot Discord :

1. Liste mes organisations Supabase et demande-moi laquelle utiliser.
2. Crée un projet nommé "bot-discord" dans la région eu-west-3 (Paris), sauf si je précise une autre région.
   Si le projet coûte quelque chose, annonce-moi le prix et attends mon accord. Ne crée rien sans mon accord.
3. Attends que le projet soit actif (statut ACTIVE_HEALTHY).
4. Applique le contenu COMPLET du fichier supabase/schema.sql que je t'ai joint, avec apply_migration,
   sans le modifier.
5. Vérifie avec list_tables que les tables bot_stores, bot_guild_settings, bot_guilds et bot_guild_events existent.
6. Donne-moi l'URL du projet (SUPABASE_URL).
7. Dis-moi où trouver ma clé secrète (SUPABASE_SERVICE_ROLE_KEY). Tu ne peux pas la récupérer toi-même,
   donc donne-moi le lien direct vers la page des clés API de MON projet.
   Ne me demande jamais de te coller cette clé dans le chat.
```

## Ce que Claude te renverra

- Le projet `bot-discord` créé et les tables installées.
- Ton `SUPABASE_URL`, de la forme `https://xxxxxxxx.supabase.co`.
- Le lien vers la page des clés API de ton projet.

## Ce que tu dois faire toi-même (Claude ne peut pas le faire)

La clé secrète n'est accessible ni par Claude ni par le connecteur, et c'est voulu : elle donne un accès total à ta base.

1. Ouvre le lien donné par Claude (ou Supabase > ton projet > **Project Settings > API Keys**).
2. Copie la clé **secrète** (elle commence par `sb_secret_`, ou la clé `service_role` dans l'onglet des anciennes clés).
   N'utilise pas la clé `sb_publishable_` : le bot ne marcherait pas.
3. Colle-la dans ton `.env`.

## Ton fichier .env

```dotenv
# --- Supabase ---
SUPABASE_URL=https://xxxxxxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_xxxxxxxxxxxxxxxx
```

Ajoute aussi `DISCORD_TOKEN` (Developer Portal > Bot > Reset Token), puis lance `npm install` et `npm start`.
Tu dois voir `[DB] Supabase connecté` dans la console.

## Sécurité

- Ne colle jamais la clé secrète ni le token Discord dans une conversation, un message Discord ou GitHub.
- Le fichier `.env` ne doit jamais être partagé ni envoyé sur GitHub (il est déjà dans `.gitignore`).
- Si une clé a fuité, régénère-la tout de suite dans Supabase (API Keys) ou Discord (Reset Token).
