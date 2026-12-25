-- Schéma Supabase du bot. À exécuter une fois dans : Supabase > SQL Editor.
-- Sans danger si relancé (create ... if not exists).
-- Le bot utilise la clé service_role (qui contourne la RLS). La RLS est activée sans aucune policy :
-- la clé publique (anon / sb_publishable_…) ne peut donc ni lire ni écrire ces tables.

-- Stockages du bot : niveaux, tickets, giveaways, sondages, modération (1 ligne par stockage)
create table if not exists public.bot_stores (
    name        text primary key,
    data        jsonb not null default '{}'::jsonb,
    updated_at  timestamptz not null default now()
);

-- Réglages de chaque serveur : bienvenue, logs, règlement, niveaux, sanctions, annonces
create table if not exists public.bot_guild_settings (
    guild_id    text primary key,
    config      jsonb not null default '{}'::jsonb,
    updated_at  timestamptz not null default now()
);

-- Serveurs où le bot est (ou a été) présent
create table if not exists public.bot_guilds (
    guild_id      text primary key,
    name          text,
    member_count  integer,
    owner_id      text,
    icon_url      text,
    inviter_id    text,        -- personne qui a ajouté le bot
    inviter_tag   text,
    inviter_source text,       -- 'audit' (journal d'audit) ou 'owner' (repli : propriétaire du serveur)
    dm_sent       boolean not null default false,
    active        boolean not null default true,
    joined_at     timestamptz not null default now(),
    left_at       timestamptz,
    updated_at    timestamptz not null default now()
);

-- Historique des ajouts / retraits du bot
create table if not exists public.bot_guild_events (
    id            bigint generated always as identity primary key,
    type          text not null check (type in ('join', 'leave')),
    guild_id      text not null,
    guild_name    text,
    member_count  integer,
    owner_id      text,
    inviter_id    text,
    dm_sent       boolean,
    created_at    timestamptz not null default now()
);
create index if not exists bot_guild_events_guild_idx on public.bot_guild_events (guild_id, created_at desc);

alter table public.bot_stores         enable row level security;
alter table public.bot_guild_settings enable row level security;
alter table public.bot_guilds         enable row level security;
alter table public.bot_guild_events   enable row level security;

revoke all on public.bot_stores, public.bot_guild_settings, public.bot_guilds, public.bot_guild_events from anon, authenticated;

-- Historique des actions de l'anti-raid (sanctions, annulations, mode raid)
create table if not exists public.bot_security_events (
    id           bigint generated always as identity primary key,
    guild_id     text not null,
    module       text not null,        -- antibot, antiban, antispam...
    executor_id  text,                 -- auteur de l'action sanctionnée
    target_id    text,
    action       text not null,
    detail       text,
    created_at   timestamptz not null default now()
);
create index if not exists bot_security_events_guild_idx on public.bot_security_events (guild_id, created_at desc);
alter table public.bot_security_events enable row level security;
revoke all on public.bot_security_events from anon, authenticated;
