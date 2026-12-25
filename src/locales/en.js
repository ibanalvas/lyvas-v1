// English. Same keys as fr.js, plus « cmd.* » : descriptions of commands and subcommands shown by /help.
module.exports = {
    // --- General
    'err.unknown': 'Unknown command.',
    'err.generic': 'Something went wrong.',
    'err.dev_only': 'Developer-only command.',
    'rules.not_configured': 'This button is no longer set up.',
    'rules.already': 'You have already accepted the rules.',
    'rules.accepted': 'Rules accepted, welcome!',

    // --- Bot mention
    'mention.title': '**Use me with Slash commands! To get started, try /help**',
    'mention.support': '> - Link to my [Discord]({url}) server if you need help.',
    'mention.invite': '> - Link to [add me]({url}) to your servers.',
    'mention.delete': '*THIS MESSAGE WILL BE DELETED IN 10 SECONDS*',

    // --- /langue
    'lang.current': 'Server language: **{lang}**{auto}',
    'lang.auto_suffix': ' (automatic)',
    'lang.set': 'Server language: **{lang}**.',
    'lang.auto': 'Automatic language: **{lang}** (based on the server\'s language).',

    // --- /help
    'help.author': '{bot} · Help center',
    'help.intro': 'Moderation, anti-raid security, levels, tickets, giveaways… **{count} commands** at your disposal.',
    'help.pick': '👇 **Pick a category** in the menu below to see the commands, their arguments and the permissions they need.',
    'help.start.title': '🚀 Getting started',
    'help.start.panel': '`/panel` · **configure everything in one place**: security, logs, welcome, levels, sanctions, rules, tickets, giveaways, polls, embeds',
    'help.read.title': '📖 How to read the help',
    'help.read.body': '`<argument>` required · `[argument]` optional\n🔑 permission needed to use the command\nArgument names are shown as they appear in Discord.',
    'help.footer.home': 'Type /help any time · {count} commands',
    'help.footer.cat': '<required> [optional] · 🔑 permission needed',
    'help.placeholder': '📂 Pick a category…',
    'help.home.label': 'Home',
    'help.home.desc': 'Overview of the categories',
    'help.btn.support': 'Support server',
    'help.btn.invite': 'Invite the bot',
    'help.btn.tutorial': 'Tutorial',
    'help.not_yours': 'This menu belongs to {user}. Type `/help` to get your own.',

    // --- /help categories
    'cat.moderation.label': 'Moderation', 'cat.moderation.desc': 'Sanction and clean up',
    'cat.securite.label': 'Security', 'cat.securite.desc': 'Anti-raid and sanction tiers',
    'cat.niveaux.label': 'Levels', 'cat.niveaux.desc': 'XP, leaderboard and rewards',
    'cat.animations.label': 'Fun', 'cat.animations.desc': 'Giveaways, polls and embeds',
    'cat.serveur.label': 'Panel', 'cat.serveur.desc': 'Every bot setting',
    'cat.tickets.label': 'Tickets', 'cat.tickets.desc': 'Close a ticket',
    'cat.utilitaire.label': 'Utility', 'cat.utilitaire.desc': 'Help and bot latency',
    'cat.autres.label': 'Other', 'cat.autres.desc': 'Other commands',

    // --- Permissions
    'perm.administrator': 'Administrator',
    'perm.manage_guild': 'Manage Server',
    'perm.manage_messages': 'Manage Messages',
    'perm.moderate_members': 'Timeout Members',
    'perm.kick_members': 'Kick Members',
    'perm.ban_members': 'Ban Members',

    // --- Command descriptions (key = cmd.<command>[.<subcommand>[.<subcommand>]])
    'cmd.warn': 'Warn a member',
    'cmd.warnings': 'Show a member\'s warnings',
    'cmd.unwarn': 'Remove a warning',
    'cmd.mute': 'Silence a member (timeout)',
    'cmd.unmute': 'End a member\'s mute',
    'cmd.kick': 'Kick a member',
    'cmd.ban': 'Ban a member (permanent or temporary)',
    'cmd.unban': 'Unban a user',
    'cmd.clear': 'Delete recent messages from the channel',

    'cmd.panel': 'Open the bot control panel: every setting in one place (administrators)',

    'cmd.rank': 'Show your level and XP',
    'cmd.leaderboard': 'Top 10 most active members',



    'cmd.ticket-close': 'Close the ticket you are writing in',

    'cmd.help': 'Show the interactive help',
    'cmd.ping': 'Replies with Pong'
};
