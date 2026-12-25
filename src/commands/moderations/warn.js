const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt, reasonOpt } = require('../../lib/modCommand');
const mod = require('../../services/moderation');

module.exports = make({
    name: 'warn', description: 'Avertit un membre', perm: PermissionFlagsBits.ModerateMembers,
    options: [userOpt(), reasonOpt],
    run: async (i) => {
        const user = i.options.getUser('membre');
        const { total, sanction } = await mod.warn(i.guild, user, i.user.id, i.options.getString('raison'));
        let text = `${user} averti. Total : **${total}** avertissement${total > 1 ? 's' : ''}.`;
        if (sanction) text += `\nPalier atteint : ${sanction.type === 'ban' ? 'bannissement' : 'mute'} (${mod.humanDuration(sanction.minutes)}).`;
        return text;
    }
});
