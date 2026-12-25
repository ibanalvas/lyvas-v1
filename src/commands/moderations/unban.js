const { PermissionFlagsBits } = require('discord.js');
const { make, reasonOpt, T } = require('../../lib/modCommand');
const mod = require('../../services/moderation');

module.exports = make({
    name: 'unban', description: 'Lève le bannissement d\'un utilisateur', perm: PermissionFlagsBits.BanMembers,
    options: [{ name: 'id', description: 'Identifiant de l\'utilisateur banni', type: T.String, required: true }, reasonOpt],
    run: async (i) => {
        const id = i.options.getString('id').trim();
        if (!/^\d{17,20}$/.test(id)) return 'Identifiant invalide (17 à 20 chiffres).';
        await mod.unban(i.guild, id, i.user.id, i.options.getString('raison'));
        return `<@${id}> est débanni.`;
    }
});
