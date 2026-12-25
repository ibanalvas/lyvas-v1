const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt, reasonOpt, T } = require('../../lib/modCommand');
const mod = require('../../services/moderation');
const { parseMinutes } = require('../../lib/duration');

module.exports = make({
    name: 'mute', description: 'Réduit un membre au silence (timeout)', perm: PermissionFlagsBits.ModerateMembers,
    options: [userOpt(), { name: 'duree', description: 'Durée (ex : 10m, 2h, 3j), 28 jours maximum', type: T.String, required: true }, reasonOpt],
    run: async (i) => {
        const minutes = parseMinutes(i.options.getString('duree'));
        if (!minutes) return 'Durée invalide. Exemples : `10m`, `2h`, `3j`.';
        if (minutes > mod.MAX_TIMEOUT_MIN) return 'Discord limite les mutes à 28 jours.';
        const user = i.options.getUser('membre');
        await mod.mute(i.guild, user, i.user.id, minutes, i.options.getString('raison'));
        return `${user} est en mute pour ${mod.humanDuration(minutes)}.`;
    }
});
