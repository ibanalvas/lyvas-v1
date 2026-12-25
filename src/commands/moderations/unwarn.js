const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt, T } = require('../../lib/modCommand');
const mod = require('../../services/moderation');

module.exports = make({
    name: 'unwarn', description: 'Retire un avertissement', perm: PermissionFlagsBits.ModerateMembers,
    options: [userOpt(), { name: 'dossier', description: 'Numéro du dossier (voir /warnings)', type: T.Integer, required: true, min_value: 1 }],
    run: async (i) => {
        const user = i.options.getUser('membre');
        mod.unwarn(i.guild, user.id, i.options.getInteger('dossier'), i.user.id);
        return `Avertissement retiré pour ${user}. Il en reste ${mod.activeWarns(i.guildId, user.id).length}.`;
    }
});
