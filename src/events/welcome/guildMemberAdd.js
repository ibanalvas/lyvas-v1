const guildConfig = require('../../database/guildConfig');
const { sendWelcome, assignRole } = require('../../services/welcome');

module.exports = {
    name: 'guildMemberAdd',
    once: false,
    execute: async (member) => {
        if (member.user.bot) return;

        const { welcome } = guildConfig.get(member.guild.id);

        // Rôle automatique (si un rôle est choisi dans le panel)
        if (welcome.roleId) {
            await assignRole(member, welcome.roleId)
                .catch((e) => console.log(`[WELCOME] ${member.guild.name} : ${e.message}`));
        }

        // Message + carte de bienvenue (si activé et salon choisi)
        if (welcome.enabled && welcome.channelId) {
            await sendWelcome(member, welcome)
                .catch((e) => console.log(`[WELCOME] ${member.guild.name} : ${e.message}`));
        }
    }
}
