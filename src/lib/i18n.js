// Traductions FR / EN. Une langue par serveur (réglage « language », section Langue de /panel).
// Sans réglage : anglais si la langue préférée du serveur (serveurs Communauté) est l'anglais, sinon français.
//
//   const { t, guildLang } = require('../lib/i18n');
//   const lang = guildLang(interaction.guild);
//   t(lang, 'err.generic');                      // texte simple
//   t(lang, 'help.intro', { count: 12 });        // {count} remplacé
//
// Ajouter un texte : même clé dans src/locales/fr.js ET src/locales/en.js.
// Ajouter une langue : créer src/locales/<code>.js et l'ajouter à LANGUAGES ci-dessous.

const LOCALES = { fr: require('../locales/fr'), en: require('../locales/en') };
const LANGUAGES = { fr: 'Français', en: 'English' };
const DEFAULT = 'fr';

// Langue d'un serveur (objet Guild). Hors serveur : français.
function guildLang(guild) {
    if (!guild) return DEFAULT;
    let set = null;
    try { set = require('../database/guildConfig').get(guild.id).language; } catch { /* base pas prête */ }
    if (LOCALES[set]) return set;
    return String(guild.preferredLocale || '').toLowerCase().startsWith('en') ? 'en' : DEFAULT;
}

const fill = (text, vars) => String(text).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? String(vars[k]) : m));

// Texte traduit ; repli sur le français, puis sur la clé elle-même.
function t(lang, key, vars) {
    return fill(LOCALES[lang]?.[key] ?? LOCALES[DEFAULT][key] ?? key, vars);
}

// Texte traduit s'il existe, sinon `fallback` (utilisé pour les descriptions des commandes, écrites en français dans leur fichier).
function tOr(lang, key, fallback) {
    if (lang === DEFAULT) return fallback;
    return LOCALES[lang]?.[key] ?? fallback;
}

module.exports = { t, tOr, guildLang, LANGUAGES, LOCALES, DEFAULT };
