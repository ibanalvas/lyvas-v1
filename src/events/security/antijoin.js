const config = require('../../config');
const sec = require('../../services/security');

// Trop d'arrivées d'un coup : mode raid (invitations désactivées).
module.exports = {
    name: 'guildMemberAdd',
    once: false,
    execute: async (member, client) => {
        const guild = member.guild;
        if (member.user.bot || !sec.isActive(guild, 'antijoin') || sec.settings(guild).raidmode) return;

        const key = `join:${guild.id}`;
        const joins = sec.hit(key, config.security.joinWindowMs, member.id);
        if (joins.length < sec.settings(guild).joinLimit) return;
        sec.reset(key);

        await sec.setRaidMode(guild, true, null, `${joins.length} arrivées en ${config.security.joinWindowMs / 1000}s`);
    }
};
