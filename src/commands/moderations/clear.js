const { PermissionFlagsBits } = require('discord.js');
const { make, T } = require('../../lib/modCommand');

module.exports = make({
    name: 'clear', description: 'Supprime des messages récents du salon', perm: PermissionFlagsBits.ManageMessages,
    options: [
        { name: 'nombre', description: 'Nombre de messages (1 à 100)', type: T.Integer, required: true, min_value: 1, max_value: 100 },
        { name: 'membre', description: 'Ne supprimer que les messages de ce membre', type: T.User, required: false }
    ],
    run: async (i) => {
        const n = i.options.getInteger('nombre');
        const only = i.options.getUser('membre');
        let msgs = await i.channel.messages.fetch({ limit: 100 });
        if (only) msgs = msgs.filter((m) => m.author.id === only.id);
        const picked = [...msgs.values()].slice(0, n);
        const done = await i.channel.bulkDelete(picked, true); // ignore les messages de plus de 14 jours
        return `${done.size} message${done.size > 1 ? 's' : ''} supprimé${done.size > 1 ? 's' : ''}.`;
    }
});
