// Routeur d'interactions : commandes slash, autocomplétion, tickets, panneau /panel (réglages, formulaires), sondages, giveaways, règlement.
const tickets = require('../../services/tickets');
const { t, guildLang } = require('../../lib/i18n');

async function runCommand(interaction, client) {
    const cmd = client.slashCommands.get(interaction.commandName);
    if (!cmd) return interaction.reply({ content: t(guildLang(interaction.guild), 'err.unknown'), ephemeral: true });
    if (cmd.devOnly && !require('../../config').dev_ids.includes(interaction.user.id)) {
        return interaction.reply({ content: t(guildLang(interaction.guild), 'err.dev_only'), ephemeral: true });
    }
    interaction.member = interaction.guild?.members.cache.get(interaction.user.id) ?? interaction.member;
    console.log(`[SLASH COMMANDS] /${cmd.name} a été exécuté`.bold.white);
    await cmd.execute(client, interaction);
}

async function acceptRules(interaction) {
    const { rules } = require('../../database/guildConfig').get(interaction.guildId);
    const lang = guildLang(interaction.guild);
    if (!rules.acceptRoleId) return interaction.reply({ content: t(lang, 'rules.not_configured'), ephemeral: true });
    if (interaction.member.roles.cache.has(rules.acceptRoleId)) return interaction.reply({ content: t(lang, 'rules.already'), ephemeral: true });
    await require('../../services/welcome').assignRole(interaction.member, rules.acceptRoleId);
    await interaction.reply({ content: t(lang, 'rules.accepted'), ephemeral: true });
}

// Autocomplétion : la commande expose autocomplete(client, interaction) ; en cas d'erreur, liste vide
async function runAutocomplete(interaction, client) {
    try {
        await client.slashCommands.get(interaction.commandName)?.autocomplete?.(client, interaction);
    } catch (e) {
        console.log(`[AUTOCOMPLETE] /${interaction.commandName} : ${e.message}`);
        if (!interaction.responded) interaction.respond([]).catch(() => {});
    }
}

async function route(interaction, client) {
    if (interaction.isChatInputCommand()) return runCommand(interaction, client);
    if (interaction.isAutocomplete()) return runAutocomplete(interaction, client);
    if (!interaction.inGuild()) return;

    const id = interaction.customId ?? '';
    if (id.startsWith('ticket:')) return tickets.handle(interaction);
    if (id.startsWith('devstats:')) return client.slashCommands.get('dev-stats').component(client, interaction);
    if (id.startsWith('help:')) return client.slashCommands.get('help').component(client, interaction);
    if (id.startsWith('panel:')) return client.slashCommands.get('panel').component(client, interaction);
    if (id.startsWith('sec:')) return require('../../panel/securite').component(client, interaction);
    if (id.startsWith('rules_translate:')) return require('../../panel/reglement').component(client, interaction);
    if (interaction.isButton()) {
        if (id.startsWith('poll:')) return require('../../services/polls').handleButton(interaction);
        if (id.startsWith('gwadm:')) return require('../../services/giveaways').handleAdmin(client, interaction);
        if (id.startsWith('gw:')) return require('../../services/giveaways').handleButton(interaction);
        if (id === 'rules_accept') return acceptRules(interaction);
    }
}

module.exports = {
    name: 'interactionCreate',
    once: false,
    execute: async (interaction, client) => {
        try {
            await route(interaction, client);
        } catch (e) {
            console.log(`[INTERACTION] ${interaction.commandName ?? interaction.customId} : ${e.message}`);
            if (interaction.isAutocomplete()) return;
            const msg = { content: t(guildLang(interaction.guild), 'err.generic'), ephemeral: true };
            (interaction.deferred || interaction.replied ? interaction.followUp(msg) : interaction.reply(msg)).catch(() => {});
        }
    }
};
