const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt, reasonOpt } = require('../../lib/modCommand');
const mod = require('../../services/moderation');

module.exports = make({
    name: 'kick', description: 'Expulse un membre', perm: PermissionFlagsBits.KickMembers,
    options: [userOpt(), reasonOpt],
    run: async (i) => {
        const user = i.options.getUser('membre');
        await mod.kick(i.guild, user, i.user.id, i.options.getString('raison'));
        return `${user.tag} a été expulsé.`;
    }
});
