const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt, reasonOpt, T } = require('../../lib/modCommand');
const mod = require('../../services/moderation');
const { parseMinutes } = require('../../lib/duration');

module.exports = make({
    name: 'ban', description: 'Bannit un membre (définitif ou temporaire)', perm: PermissionFlagsBits.BanMembers,
    options: [
        userOpt('Le membre ou l\'utilisateur à bannir'),
        { name: 'duree', description: 'Durée (ex : 7j, 30j). Vide = définitif', type: T.String, required: false },
        reasonOpt,
        { name: 'purge', description: 'Supprimer ses messages des X derniers jours (0 à 7)', type: T.Integer, required: false, min_value: 0, max_value: 7 }
    ],
    run: async (i) => {
        const raw = i.options.getString('duree');
        const minutes = raw ? parseMinutes(raw) : 0;
        if (raw && !minutes) return 'Durée invalide. Exemples : `7j`, `30j`.';
        const user = i.options.getUser('membre');
        await mod.ban(i.guild, user, i.user.id, minutes, i.options.getString('raison'), { deleteDays: i.options.getInteger('purge') || 0 });
        return `${user.tag} est banni (${mod.humanDuration(minutes)}).`;
    }
});
