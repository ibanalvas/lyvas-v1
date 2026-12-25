const { ApplicationCommandType, PermissionFlagsBits, ChannelType, StringSelectMenuBuilder } = require('discord.js');
const guildConfig = require('../../database/guildConfig');
const sec = require('../../services/security');
const mod = require('../../services/moderation');
const polls = require('../../services/polls');
const giveaways = require('../../services/giveaways');
const tickets = require('../../services/tickets');
const { CATEGORY_META, NEED_IN_LOG_CHANNEL } = require('../../services/logger');
const { sendWelcome, assignableRole, NEED_IN_CHANNEL } = require('../../services/welcome');
const { LANGUAGES, guildLang } = require('../../lib/i18n');
const { parseMinutes } = require('../../lib/duration');
const { navRow } = require('../../lib/panelNav');
const securite = require('../../panel/securite');
const reglement = require('../../panel/reglement');
const animations = require('../../panel/animations');
const {
    EPHEMERAL, TEXT_TYPES, LOG_TYPES, TextInputStyle, ButtonStyle,
    row, clip, onoff, ch, rl, button, toggleButton, channelMenu, roleMenu, input, modal, embed, draftOf
} = require('../../panel/ui');

// /panel : LE point d'entrée du bot. Un message (éphémère) avec un menu pour passer d'une section à l'autre :
// accueil, langue, sécurité, logs, bienvenue, niveaux, sanctions, règlement, tickets, giveaways, sondages, embed.
// Réservé aux administrateurs : la commande est masquée aux autres ET chaque clic revérifie la permission.
// (Les sections vivent ici et dans src/panel/ ; il n'y a plus de commandes de réglage séparées.)

const tierText = (t) => `${t.count} infractions → ${t.action === 'ban' ? 'ban' : 'mute'} ${mod.humanDuration(t.hours * 60)}`;

// ----- Sections

function homeView(guild) {
    const cfg = guildConfig.get(guild.id);
    const s = sec.settings(guild);
    const secActive = sec.MODULES.filter((m) => s.modules[m.key]).length;
    const logsActive = CATEGORY_META.filter((c) => cfg.logs.categories[c.key]).length;
    const tk = tickets.config(guild.id);
    const rules = cfg.rules;
    const lang = cfg.language ? LANGUAGES[cfg.language] : `Automatique (${LANGUAGES[guildLang(guild)]})`;
    const running = giveaways.list(guild.id).filter((g) => !g.ended).length;
    const openPolls = polls.list(guild.id).filter((p) => !p.ended).length;
    const field = (name, value) => ({ name, value, inline: true });
    return {
        embeds: [embed('🎛️ Panneau de contrôle', `Réglages de **${guild.name}**. Choisis une section dans le menu ci-dessous pour la modifier.`, {
            fields: [
                field('🌐 Langue', lang),
                field('🛡️ Sécurité', `${secActive}/${sec.MODULES.length} protections${s.raidmode ? ' · 🚨 **mode raid**' : ''}`),
                field('📋 Logs', cfg.logs.channelId ? `${ch(cfg.logs.channelId)} · ${logsActive}/${CATEGORY_META.length} types` : '⚫ Désactivés'),
                field('👋 Bienvenue', `${onoff(cfg.welcome.enabled)}${cfg.welcome.channelId ? ` · ${ch(cfg.welcome.channelId)}` : ''}`),
                field('📈 Niveaux', `${onoff(cfg.levels.enabled)} · ${cfg.levels.rewards.length} récompense(s)`),
                field('⚖️ Sanctions', `${onoff(cfg.moderation.autoSanctions)} · ${cfg.moderation.tiers.length} palier(s)`),
                field('📜 Règlement', rules.messageId ? `Publié dans ${ch(rules.channelId)}` : 'Non publié'),
                field('🎫 Tickets', tk ? `Panneau dans ${ch(tk.panelChannelId)}` : 'Non configuré'),
                field('🎉 Animations', `${running} giveaway(s) · ${openPolls} sondage(s) en cours`)
            ]
        })],
        components: [row(button('panel:refresh', 'Actualiser', ButtonStyle.Secondary, '🔄')), navRow('home')]
    };
}

function langView(guild) {
    const current = guildConfig.get(guild.id).language;
    const pick = (value, label, emoji) => button(`panel:lang:${value}`, label, (current ?? 'auto') === value ? ButtonStyle.Primary : ButtonStyle.Secondary, emoji);
    return {
        embeds: [embed('🌐 Langue du bot', `Langue actuelle : **${current ? LANGUAGES[current] : `Automatique (${LANGUAGES[guildLang(guild)]})`}**\n\nElle s'applique aux messages et à \`/help\`. « Automatique » suit la langue du serveur.`)],
        components: [row(pick('fr', 'Français', '🇫🇷'), pick('en', 'English', '🇬🇧'), pick('auto', 'Automatique', '🌍')), navRow('langue')]
    };
}

function logsView(guild) {
    const logs = guildConfig.get(guild.id).logs;
    const lines = CATEGORY_META.map((c) => `${logs.categories[c.key] ? '✅' : '⛔'} **${c.label}** · ${c.hint}`);
    const cats = new StringSelectMenuBuilder().setCustomId('panel:logs:cats').setPlaceholder('📋 Types d\'événements enregistrés')
        .setMinValues(0).setMaxValues(CATEGORY_META.length)
        .addOptions(CATEGORY_META.map((c) => ({ label: c.label, value: c.key, description: clip(c.hint, 100), default: !!logs.categories[c.key] })));
    return {
        embeds: [embed('📋 Journal des événements', `📍 **Salon** : ${logs.channelId ? ch(logs.channelId) : '*aucun : logs désactivés*'}\n\n${lines.join('\n')}`)],
        components: [
            channelMenu(guild, 'panel:logs:ch', '📍 Salon des logs (retire la sélection pour désactiver)', LOG_TYPES, logs.channelId),
            row(cats),
            row(button('panel:logs:all', 'Tout activer', ButtonStyle.Success, '✅'), button('panel:logs:none', 'Tout couper', ButtonStyle.Danger, '⛔')),
            navRow('logs')
        ]
    };
}

function welcomeView(guild) {
    const w = guildConfig.get(guild.id).welcome;
    return {
        embeds: [embed('👋 Message de bienvenue', null, {
            fields: [
                { name: 'État', value: onoff(w.enabled), inline: true },
                { name: 'Salon', value: ch(w.channelId), inline: true },
                { name: 'Rôle automatique', value: rl(w.roleId), inline: true },
                { name: 'Titre de la carte', value: clip(w.cardTitle, 200) },
                { name: 'Message', value: clip(w.message, 900) + '\n*Variables : {user} {username} {server} {count}*' }
            ]
        })],
        components: [
            row(toggleButton('panel:wel:toggle', 'Bienvenue', w.enabled), button('panel:wel:txt', 'Modifier les textes', ButtonStyle.Primary, '✏️'), button('panel:wel:test', 'Envoyer un test', ButtonStyle.Secondary, '🧪')),
            channelMenu(guild, 'panel:wel:ch', '📍 Salon de bienvenue', TEXT_TYPES, w.channelId),
            roleMenu(guild, 'panel:wel:role', '🏷️ Rôle donné aux nouveaux membres (facultatif)', w.roleId),
            navRow('welcome')
        ]
    };
}

function levelsView(guild) {
    const l = guildConfig.get(guild.id).levels;
    const rewards = l.rewards.length ? l.rewards.map((r) => `niveau ${r.level} → ${rl(r.roleId)}`).join('\n') : '*aucune*';
    const components = [
        row(toggleButton('panel:lvl:toggle', 'Niveaux', l.enabled), button('panel:lvl:xp', 'XP et délai', ButtonStyle.Primary, '⚙️'), button('panel:lvl:msg', 'Message', ButtonStyle.Primary, '✏️')),
        channelMenu(guild, 'panel:lvl:ch', '📍 Salon des messages de niveau (vide = salon du message)', TEXT_TYPES, l.channelId),
        roleMenu(guild, 'panel:lvl:add', '➕ Ajouter une récompense : choisis le rôle', null)
    ];
    if (l.rewards.length) {
        components.push(row(new StringSelectMenuBuilder().setCustomId('panel:lvl:rm').setPlaceholder('🗑️ Retirer une récompense')
            .addOptions(l.rewards.slice(0, 25).map((r) => ({ label: clip(`Niveau ${r.level} → ${guild.roles.cache.get(r.roleId)?.name ?? 'rôle supprimé'}`, 100), value: `${r.level}:${r.roleId}` })))));
    }
    components.push(navRow('niveaux'));
    return {
        embeds: [embed('📈 Système de niveaux', null, {
            fields: [
                { name: 'État', value: onoff(l.enabled), inline: true },
                { name: 'Salon', value: l.channelId ? ch(l.channelId) : 'Salon du message', inline: true },
                { name: 'XP', value: `${l.xpMin} à ${l.xpMax} par message, toutes les ${l.cooldown} s`, inline: true },
                { name: 'Message', value: clip(l.message, 300) + '\n*Variables : {user} {level} {server}*' },
                { name: 'Récompenses', value: clip(rewards, 1000) }
            ]
        })],
        components
    };
}

function sanctionsView(guild) {
    const m = guildConfig.get(guild.id).moderation;
    const components = [row(
        toggleButton('panel:mod:auto', 'Paliers auto', m.autoSanctions),
        toggleButton('panel:mod:dm', 'MP au membre', m.dmUser),
        button('panel:mod:add', 'Ajouter / modifier un palier', ButtonStyle.Primary, '➕')
    )];
    if (m.tiers.length) {
        components.push(row(new StringSelectMenuBuilder().setCustomId('panel:mod:rm').setPlaceholder('🗑️ Retirer un palier')
            .addOptions(m.tiers.slice(0, 25).map((t) => ({ label: clip(tierText(t), 100), value: String(t.count) })))));
    }
    components.push(navRow('sanctions'));
    return {
        embeds: [embed('⚖️ Sanctions automatiques', `Paliers : **${m.autoSanctions ? 'activés' : 'désactivés'}** · message privé au membre : **${m.dmUser ? 'oui' : 'non'}**\n\nQuand un membre atteint un nombre d'avertissements, la sanction s'applique toute seule.\n\n${m.tiers.length ? m.tiers.map((t) => `• ${tierText(t)}`).join('\n') : '*Aucun palier.*'}`)],
        components
    };
}

function rulesView(guild) {
    const r = guildConfig.get(guild.id).rules;
    const link = r.messageId && r.channelId ? `https://discord.com/channels/${guild.id}/${r.channelId}/${r.messageId}` : null;
    return {
        embeds: [embed('📜 Règlement', 'Choisis le salon et, si tu veux, le rôle du bouton « J\'accepte », puis publie le règlement dans la langue voulue. Le bouton de traduction est ajouté automatiquement.', {
            fields: [
                { name: 'Salon', value: ch(r.channelId), inline: true },
                { name: 'Rôle « J\'accepte »', value: rl(r.acceptRoleId), inline: true },
                { name: 'Message publié', value: link ? `[Voir le message](${link})` : '*pas encore publié*', inline: true }
            ]
        })],
        components: [
            channelMenu(guild, 'panel:rul:ch', '📍 Salon du règlement', TEXT_TYPES, r.channelId),
            roleMenu(guild, 'panel:rul:role', '✅ Rôle du bouton « J\'accepte » (facultatif)', r.acceptRoleId),
            row(button('panel:rul:pub:fr', 'Publier / mettre à jour en français', ButtonStyle.Primary, '🇫🇷'), button('panel:rul:pub:en', 'Publish / update in English', ButtonStyle.Primary, '🇬🇧')),
            navRow('reglement')
        ]
    };
}

function ticketsView(guild, ctx) {
    const d = draftOf(guild, ctx.userId);
    const ready = d.channel && d.category && d.role;
    const tk = tickets.config(guild.id);
    return {
        embeds: [embed('🎫 Panneau de tickets', 'Choisis le salon du panneau, la catégorie où seront créés les tickets et le rôle du staff (le salon des transcripts est facultatif), puis publie le panneau.', {
            fields: [
                { name: 'Salon du panneau', value: ch(d.channel), inline: true },
                { name: 'Catégorie', value: d.category ? `<#${d.category}>` : '*aucune*', inline: true },
                { name: 'Rôle du staff', value: rl(d.role), inline: true },
                { name: 'Transcripts', value: ch(d.logs), inline: true },
                { name: 'Textes du panneau', value: d.title || d.description ? `**${clip(d.title || 'Support Discord', 100)}**${d.description ? `\n${clip(d.description, 200)}` : ''}` : '*par défaut*', inline: true },
                { name: 'Panneau actuel', value: tk ? `Publié dans ${ch(tk.panelChannelId)}` : '*aucun*', inline: true }
            ]
        })],
        components: [
            channelMenu(guild, 'panel:tk:ch', '📍 Salon du panneau', TEXT_TYPES, d.channel),
            channelMenu(guild, 'panel:tk:cat', '📁 Catégorie des tickets', [ChannelType.GuildCategory], d.category),
            roleMenu(guild, 'panel:tk:role', '👮 Rôle du staff', d.role),
            channelMenu(guild, 'panel:tk:logs', '🗒️ Salon des transcripts (facultatif)', LOG_TYPES, d.logs),
            row(button('panel:tk:pub', 'Publier le panneau', ready ? ButtonStyle.Success : ButtonStyle.Secondary, '📤'), button('panel:tk:txt', 'Textes du panneau', ButtonStyle.Primary, '✏️'), button('panel:home', 'Accueil', ButtonStyle.Secondary, '🏠'))
        ]
    };
}

function view(guild, key, ctx) {
    switch (key) {
        case 'giveaways': return animations.giveawaysView(guild, ctx, navRow);
        case 'sondages': return animations.pollsView(guild, ctx, navRow);
        case 'embed': return animations.embedView(guild, ctx, navRow);
        case 'langue': return langView(guild);
        case 'securite': return securite.mainPanel(guild, true);
        case 'logs': return logsView(guild);
        case 'welcome': return welcomeView(guild);
        case 'niveaux': return levelsView(guild);
        case 'sanctions': return sanctionsView(guild);
        case 'reglement': return rulesView(guild);
        case 'tickets': return ticketsView(guild, ctx);
        default: return homeView(guild);
    }
}

// ----- Clics, menus et formulaires

async function component(client, interaction) {
    const guild = interaction.guild;
    const id = interaction.customId;
    const me = guild.members.me;
    const deny = (content) => interaction.reply({ content, flags: EPHEMERAL });
    const ctx = { userId: interaction.user.id, channelId: interaction.channelId };
    const show = (key) => interaction.update(view(guild, key, ctx));
    const cfg = () => guildConfig.get(guild.id);
    const picked = () => interaction.values?.[0] ?? null;
    const text = (name) => interaction.fields.getTextInputValue(name).trim();

    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return deny('Le panneau est réservé aux membres avec la permission Administrateur.');

    // Navigation
    if (id === 'panel:nav') return show(picked());
    if (id === 'panel:home' || id === 'panel:refresh') return show('home');

    // Giveaways, sondages, embed (src/panel/animations.js)
    if (/^panel:(gw|poll|emb):/.test(id)) {
        const section = id.startsWith('panel:gw:') ? 'giveaways' : id.startsWith('panel:poll:') ? 'sondages' : 'embed';
        return animations.handle(client, interaction, { deny, show, refresh: () => interaction.editReply(view(guild, section, ctx)) });
    }

    // Langue
    if (id.startsWith('panel:lang:')) {
        const value = id.split(':')[2];
        guildConfig.setLanguage(guild.id, value === 'auto' ? null : value);
        return show('langue');
    }

    // Logs
    if (id.startsWith('panel:logs:')) {
        const logs = cfg().logs;
        const save = (patch) => guildConfig.setLogs(guild.id, { channelId: logs.channelId, categories: logs.categories, ...patch });
        if (id === 'panel:logs:ch') {
            const channel = picked() ? guild.channels.cache.get(picked()) : null;
            if (channel && !channel.permissionsFor(me)?.has(NEED_IN_LOG_CHANNEL)) return deny('Je ne peux pas envoyer d\'embeds dans ce salon.');
            save({ channelId: channel?.id ?? null });
        } else if (id === 'panel:logs:cats') {
            save({ categories: Object.fromEntries(CATEGORY_META.map((c) => [c.key, interaction.values.includes(c.key)])) });
        } else {
            save({ categories: Object.fromEntries(CATEGORY_META.map((c) => [c.key, id === 'panel:logs:all'])) });
        }
        return show('logs');
    }

    // Bienvenue
    if (id.startsWith('panel:wel:')) {
        const w = cfg().welcome;
        if (id === 'panel:wel:toggle') {
            if (!w.enabled && !w.channelId) return deny('Choisis d\'abord un salon de bienvenue dans le menu.');
            guildConfig.setWelcome(guild.id, { ...w, enabled: !w.enabled });
            return show('welcome');
        }
        if (id === 'panel:wel:ch') {
            const channel = picked() ? guild.channels.cache.get(picked()) : null;
            if (channel && !channel.permissionsFor(me)?.has(NEED_IN_CHANNEL)) return deny('Je ne peux pas envoyer de messages et de fichiers dans ce salon.');
            guildConfig.setWelcome(guild.id, { ...w, channelId: channel?.id ?? null, enabled: channel ? w.enabled : false });
            return show('welcome');
        }
        if (id === 'panel:wel:role') {
            if (picked() && !assignableRole(guild, me, picked())) return deny('Je ne peux pas attribuer ce rôle : il me faut « Gérer les rôles » et mon rôle doit être placé au-dessus.');
            guildConfig.setWelcome(guild.id, { ...w, roleId: picked() });
            return show('welcome');
        }
        if (id === 'panel:wel:txt') {
            return interaction.showModal(modal('panel:wel:txtmodal', 'Textes de bienvenue',
                input('message', 'Message ({user} {username} {server} {count})', { value: w.message, style: TextInputStyle.Paragraph, max: 500 }),
                input('title', 'Titre de la carte', { value: w.cardTitle, max: 40 })));
        }
        if (id === 'panel:wel:txtmodal') {
            if (!text('message') || !text('title')) return deny('Le message et le titre ne peuvent pas être vides.');
            guildConfig.setWelcome(guild.id, { ...w, message: text('message'), cardTitle: text('title') });
            return show('welcome');
        }
        if (id === 'panel:wel:test') {
            if (!w.channelId) return deny('Choisis d\'abord un salon de bienvenue.');
            await interaction.deferReply({ flags: EPHEMERAL });
            try {
                await sendWelcome(interaction.member, w);
                return interaction.editReply('Message de test envoyé.');
            } catch (e) {
                return interaction.editReply(e.message || 'Envoi impossible.');
            }
        }
    }

    // Niveaux
    if (id.startsWith('panel:lvl:')) {
        const l = cfg().levels;
        const save = (patch) => guildConfig.setLevels(guild.id, { ...l, ...patch });
        if (id === 'panel:lvl:toggle') { save({ enabled: !l.enabled }); return show('niveaux'); }
        if (id === 'panel:lvl:ch') {
            const channel = picked() ? guild.channels.cache.get(picked()) : null;
            if (channel && !channel.permissionsFor(me)?.has(PermissionFlagsBits.ViewChannel | PermissionFlagsBits.SendMessages)) return deny('Je ne peux pas écrire dans ce salon.');
            save({ channelId: channel?.id ?? null });
            return show('niveaux');
        }
        if (id === 'panel:lvl:xp') {
            return interaction.showModal(modal('panel:lvl:xpmodal', 'XP et délai',
                input('xmin', 'XP minimum par message (1 à 500)', { value: l.xpMin, max: 3 }),
                input('xmax', 'XP maximum par message (1 à 500)', { value: l.xpMax, max: 3 }),
                input('delay', 'Secondes entre deux gains (5 à 3600)', { value: l.cooldown, max: 4 })));
        }
        if (id === 'panel:lvl:xpmodal') {
            const [xpMin, xpMax, cooldown] = [text('xmin'), text('xmax'), text('delay')].map(Number);
            if (![xpMin, xpMax].every((n) => Number.isInteger(n) && n >= 1 && n <= 500)) return deny('L\'XP doit être un nombre entier de 1 à 500.');
            if (xpMax < xpMin) return deny('L\'XP maximum doit être supérieur ou égal à l\'XP minimum.');
            if (!Number.isInteger(cooldown) || cooldown < 5 || cooldown > 3600) return deny('Le délai doit être un nombre entier de secondes, de 5 à 3600.');
            save({ xpMin, xpMax, cooldown });
            return show('niveaux');
        }
        if (id === 'panel:lvl:msg') {
            return interaction.showModal(modal('panel:lvl:msgmodal', 'Message de niveau',
                input('message', 'Message ({user} {level} {server})', { value: l.message, style: TextInputStyle.Paragraph, max: 300 })));
        }
        if (id === 'panel:lvl:msgmodal') {
            if (!text('message')) return deny('Le message ne peut pas être vide.');
            save({ message: text('message') });
            return show('niveaux');
        }
        if (id === 'panel:lvl:add') {
            if (!assignableRole(guild, me, picked())) return deny('Je ne peux pas attribuer ce rôle : il me faut « Gérer les rôles » et mon rôle doit être placé au-dessus.');
            if (l.rewards.length >= 25) return deny('25 récompenses maximum.');
            return interaction.showModal(modal(`panel:lvl:rwmodal:${picked()}`, 'Récompense de niveau',
                input('level', 'Niveau à atteindre (1 à 500)', { max: 3, placeholder: '10' })));
        }
        if (id.startsWith('panel:lvl:rwmodal:')) {
            const roleId = id.split(':')[3];
            const level = Number(text('level'));
            if (!Number.isInteger(level) || level < 1 || level > 500) return deny('Le niveau doit être un nombre entier de 1 à 500.');
            if (!assignableRole(guild, me, roleId)) return deny('Je ne peux plus attribuer ce rôle.');
            if (l.rewards.some((r) => r.level === level && r.roleId === roleId)) return deny('Cette récompense existe déjà.');
            if (l.rewards.length >= 25) return deny('25 récompenses maximum.');
            save({ rewards: [...l.rewards, { level, roleId }].sort((a, b) => a.level - b.level) });
            return show('niveaux');
        }
        if (id === 'panel:lvl:rm') {
            const [level, roleId] = picked().split(':');
            save({ rewards: l.rewards.filter((r) => !(String(r.level) === level && r.roleId === roleId)) });
            return show('niveaux');
        }
    }

    // Sanctions
    if (id.startsWith('panel:mod:')) {
        const m = cfg().moderation;
        const save = (patch) => guildConfig.setModeration(guild.id, { ...m, ...patch });
        if (id === 'panel:mod:auto') { save({ autoSanctions: !m.autoSanctions }); return show('sanctions'); }
        if (id === 'panel:mod:dm') { save({ dmUser: !m.dmUser }); return show('sanctions'); }
        if (id === 'panel:mod:rm') { save({ tiers: m.tiers.filter((t) => String(t.count) !== picked()) }); return show('sanctions'); }
        if (id === 'panel:mod:add') {
            return interaction.showModal(modal('panel:mod:addmodal', 'Palier de sanction',
                input('count', 'Nombre d\'infractions (1 à 100)', { max: 3, placeholder: '5' }),
                input('action', 'Sanction : mute ou ban', { max: 4, placeholder: 'mute' }),
                input('duration', 'Durée (24h, 7j… ; vide = ban définitif)', { required: false, max: 10, placeholder: '24h' })));
        }
        if (id === 'panel:mod:addmodal') {
            const count = Number(text('count'));
            const action = text('action').toLowerCase();
            const raw = text('duration');
            if (!Number.isInteger(count) || count < 1 || count > 100) return deny('Le nombre d\'infractions doit être un entier de 1 à 100.');
            if (!['mute', 'ban'].includes(action)) return deny('La sanction doit être `mute` ou `ban`.');
            let hours = 0;
            if (raw) {
                const minutes = parseMinutes(raw);
                if (!minutes) return deny('Durée invalide. Exemples : `24h`, `7j`, `30j`.');
                hours = Math.ceil(minutes / 60);
            }
            if (action === 'mute') {
                if (!hours) return deny('Un mute a besoin d\'une durée (28 jours maximum).');
                if (hours * 60 > mod.MAX_TIMEOUT_MIN) return deny('Discord limite les mutes à 28 jours.');
            }
            const tiers = [...m.tiers.filter((t) => t.count !== count), { count, action, hours }].sort((a, b) => a.count - b.count);
            if (tiers.length > 10) return deny('10 paliers maximum.');
            save({ tiers });
            return show('sanctions');
        }
    }

    // Règlement
    if (id.startsWith('panel:rul:')) {
        const r = cfg().rules;
        if (id === 'panel:rul:ch') {
            const channel = picked() ? guild.channels.cache.get(picked()) : null;
            // Changer de salon : l'ancien message ne peut plus être mis à jour, un nouveau sera publié
            guildConfig.setRules(guild.id, { ...r, channelId: channel?.id ?? null, messageId: channel?.id === r.channelId ? r.messageId : null });
            return show('reglement');
        }
        if (id === 'panel:rul:role') {
            if (picked() && !assignableRole(guild, me, picked())) return deny('Je ne peux pas attribuer ce rôle : il me faut « Gérer les rôles » et mon rôle doit être placé au-dessus.');
            guildConfig.setRules(guild.id, { ...r, acceptRoleId: picked() });
            return show('reglement');
        }
        if (id.startsWith('panel:rul:pub:')) {
            const channel = r.channelId ? guild.channels.cache.get(r.channelId) : null;
            if (!channel) return deny('Choisis d\'abord le salon du règlement dans le menu.');
            await interaction.deferUpdate();
            try {
                const { msg } = await reglement.publish(client, guild, {
                    channel, lang: id.split(':')[3], role: r.acceptRoleId ? guild.roles.cache.get(r.acceptRoleId) ?? null : null,
                    userName: interaction.member?.displayName || interaction.user.username
                });
                await interaction.editReply(view(guild, 'reglement', ctx));
                return interaction.followUp({ content: `Règlement publié : ${msg.url}`, flags: EPHEMERAL });
            } catch (e) {
                return interaction.followUp({ content: e.message || 'Impossible de publier le règlement.', flags: EPHEMERAL });
            }
        }
    }

    // Tickets
    if (id.startsWith('panel:tk:')) {
        const d = draftOf(guild, interaction.user.id);
        const field = { 'panel:tk:ch': 'channel', 'panel:tk:cat': 'category', 'panel:tk:role': 'role', 'panel:tk:logs': 'logs' }[id];
        if (field) { d[field] = picked(); return show('tickets'); }
        if (id === 'panel:tk:txt') {
            return interaction.showModal(modal('panel:tk:txtmodal', 'Textes du panneau de tickets',
                input('title', 'Titre (vide = Support Discord)', { value: d.title, max: 256, required: false }),
                input('description', 'Texte (vide = texte par défaut)', { value: d.description, style: TextInputStyle.Paragraph, max: 1000, required: false })));
        }
        if (id === 'panel:tk:txtmodal') {
            d.title = text('title') || null;
            d.description = text('description') || null;
            return show('tickets');
        }
        if (id === 'panel:tk:pub') {
            const channel = guild.channels.cache.get(d.channel), category = guild.channels.cache.get(d.category), role = guild.roles.cache.get(d.role);
            if (!channel || !category || !role) return deny('Choisis au minimum le salon du panneau, la catégorie et le rôle du staff.');
            await interaction.deferReply({ flags: EPHEMERAL });
            try {
                const r = await tickets.setup(guild, { channel, category, role, logs: d.logs ? guild.channels.cache.get(d.logs) : null, title: d.title, description: d.description });
                return interaction.editReply(`Panneau publié : ${r.url}`);
            } catch (e) {
                return interaction.editReply(e.message || 'Impossible de publier le panneau.');
            }
        }
    }
}

module.exports = {
    name: 'panel',
    description: 'Ouvre le panneau de contrôle du bot : tous les réglages au même endroit (administrateurs)',
    type: ApplicationCommandType.ChatInput,
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
    dmPermission: false,
    execute: async (client, interaction) => {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
            return interaction.reply({ content: 'Cette commande est réservée aux membres avec la permission Administrateur.', flags: EPHEMERAL });
        }
        await interaction.reply({ ...homeView(interaction.guild), flags: EPHEMERAL });
    },
    component,
    view
};
