const { ApplicationCommandType, ApplicationCommandOptionType: T } = require('discord.js');

// Fabrique une commande de modération : réponse visible du modérateur seul, erreurs en clair
function make({ name, description, perm, options, run }) {
    return {
        name, description, options,
        type: ApplicationCommandType.ChatInput,
        defaultMemberPermissions: perm,
        dmPermission: false,
        execute: async (client, interaction) => {
            await interaction.deferReply({ ephemeral: true });
            try {
                await interaction.editReply(await run(interaction, client));
            } catch (e) {
                if (!e.code) console.log(`[MODERATION] /${name} : ${e.message}`);
                const missing = e.code === 50013 ? 'Il me manque une permission, ou mon rôle est trop bas.' : null;
                await interaction.editReply(missing || e.message || 'Une erreur est survenue.').catch(() => {});
            }
        }
    };
}

const userOpt = (description = 'Le membre') => ({ name: 'membre', description, type: T.User, required: true });
const reasonOpt = { name: 'raison', description: 'Raison de la sanction', type: T.String, required: false, max_length: 400 };

module.exports = { make, userOpt, reasonOpt, T };
