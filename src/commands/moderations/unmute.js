const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt, reasonOpt } = require('../../lib/modCommand');
const mod = require('../../services/moderation');

module.exports = make({
    name: 'unmute', description: 'Met fin au mute d\'un membre', perm: PermissionFlagsBits.ModerateMembers,
    options: [userOpt(), reasonOpt],
    run: async (i) => {
        const user = i.options.getUser('membre');
        await mod.unmute(i.guild, user, i.user.id, i.options.getString('raison'));
        return `Mute levé pour ${user}.`;
    }
});
