const { ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');

// Navigation commune du panneau /panel : un menu en bas de chaque section pour passer de l'une à l'autre.
// La section Sécurité (src/panel/securite.js) ajoute ce menu en dernière rangée : isHub() détecte qu'elle est affichée dans /panel.

const SECTIONS = [
    { key: 'home', emoji: '🏠', label: 'Accueil', hint: 'Vue d\'ensemble de tous les réglages' },
    { key: 'langue', emoji: '🌐', label: 'Langue', hint: 'Français, English ou automatique' },
    { key: 'securite', emoji: '🛡️', label: 'Sécurité', hint: 'Anti-raid, liste blanche, mode raid' },
    { key: 'logs', emoji: '📋', label: 'Logs', hint: 'Salon et types d\'événements enregistrés' },
    { key: 'welcome', emoji: '👋', label: 'Bienvenue', hint: 'Message, salon et rôle automatique' },
    { key: 'niveaux', emoji: '📈', label: 'Niveaux', hint: 'XP, message et récompenses de rôles' },
    { key: 'sanctions', emoji: '⚖️', label: 'Sanctions', hint: 'Paliers automatiques d\'avertissements' },
    { key: 'reglement', emoji: '📜', label: 'Règlement', hint: 'Salon, rôle « J\'accepte » et publication' },
    { key: 'tickets', emoji: '🎫', label: 'Tickets', hint: 'Publier le panneau de tickets' },
    { key: 'giveaways', emoji: '🎉', label: 'Giveaways', hint: 'Lancer, terminer et retirer au sort' },
    { key: 'sondages', emoji: '📊', label: 'Sondages', hint: 'Créer et terminer des sondages' },
    { key: 'embed', emoji: '✉️', label: 'Embed', hint: 'Envoyer un message mis en forme' }
];

const navRow = (current) => new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId('panel:nav').setPlaceholder('🧭 Aller à une autre section…')
        .addOptions(SECTIONS.map((s) => ({ label: s.label, value: s.key, description: s.hint, emoji: { name: s.emoji }, default: s.key === current })))
);

const isHub = (interaction) => !!interaction.message?.components?.some((r) => r.components?.some((c) => c.customId === 'panel:nav'));

module.exports = { SECTIONS, navRow, isHub };
