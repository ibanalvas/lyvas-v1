const { PermissionFlagsBits } = require('discord.js');
const { make, userOpt } = require('../../lib/modCommand');
const mod = require('../../services/moderation');

module.exports = make({
    name: 'warnings', description: 'Affiche les avertissements d\'un membre', perm: PermissionFlagsBits.ModerateMembers,
    options: [userOpt()],
    run: async (i) => {
        const user = i.options.getUser('membre');
        const list = mod.activeWarns(i.guildId, user.id);
        if (!list.length) return `${user.tag} n'a aucun avertissement.`;
        const lines = list.slice(-10).map((w) => `#${w.id} · <t:${Math.floor(w.at / 1000)}:d> · ${w.reason}`);
        return `**${user.tag}** : ${list.length} avertissement${list.length > 1 ? 's' : ''}\n${lines.join('\n')}`.slice(0, 1900);
    }
});
