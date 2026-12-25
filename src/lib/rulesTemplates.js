// Modèles de règlement chargeables depuis le panel (variables : {server} {bot} {site} {user} {date} {heure})
const FR = {
    content: '',
    embeds: [{
        description: [
            '📖 **Règles**',
            'Pour que chaque membre du serveur Discord puisse échanger avec la communauté de manière **respectueuse**, il est important de suivre ces règles.',
            '',
            '**Le respect est essentiel.**',
            '```',
            '1. Vos commentaires doivent rester respectueux.',
            '2. Votre langage doit être approprié.',
            '3. Votre profil doit respecter les règles.',
            '4. Toute forme de harcèlement écrit ou oral est interdite.',
            '5. Toute forme de discrimination sera sanctionnée.',
            '```',
            '',
            '**Il est d\'usage de :**',
            '```',
            '1. Respecter les CGU de Discord',
            '2. Respecter le sujet de chaque salon',
            '3. Éviter les sujets polémiques (politique, religion, etc.)',
            '4. Ne pas faire de publicité ni partager de contenu violent ou pornographique',
            '5. Ne pas spammer, flooder, troller ni mentionner inutilement',
            '6. Ne pas partager d\'informations personnelles',
            '```',
            '',
            '**Paliers de sanctions**',
            'Selon le nombre d\'infractions commises, des **sanctions supplémentaires** peuvent être appliquées :',
            '```',
            '- 5 infractions ➜ mute de 24 heures',
            '- 10 infractions ➜ mute de 7 jours',
            '- 15 infractions ➜ ban de 30 jours',
            '- 20 infractions ➜ ban définitif',
            '```',
            '',
            'Notre équipe se réserve le droit de sanctionner tout comportement inapproprié, même s\'il n\'est pas expressément mentionné dans le règlement.',
            'Pour tout litige, merci d\'ouvrir un ticket ou de remplir le formulaire de demande de déban en cas de bannissement.'
        ].join('\n'),
        color: '#5865f2'
    }]
};

const EN = {
    content: '',
    embeds: [{
        description: [
            '📖 **Rules**',
            'In order for each member of the Discord server to interact with the community in a **respectful** manner, it is important to follow these rules.',
            '',
            '**Respect is essential.**',
            '```',
            '1. Your comments must remain respectful.',
            '2. Your language must be appropriate.',
            '3. Your profile must comply with the rules.',
            '4. Any form of written or verbal harassment is prohibited.',
            '5. Any form of discrimination will be penalized.',
            '```',
            '',
            '**It is common practice to :**',
            '```',
            '1. Respect the Discord ToS',
            '2. Respect the topic of each channel',
            '3. Avoid controversial topics (politics, religion, etc.)',
            '4. No advertising or violent/pornographic content',
            '5. Do not spam, flood, troll, or mention unnecessarily',
            '6. Do not share personal information',
            '```',
            '',
            '**Sanctions tiers**',
            'Depending on the number of infractions committed, **additional sanctions** may be applied :',
            '```',
            '- 5 infractions ➜ 24 hours mute',
            '- 10 infractions ➜ 7 days mute',
            '- 15 infractions ➜ 30 days ban',
            '- 20 infractions ➜ Permanent ban',
            '```',
            '',
            'Our team reserves the right to sanction any inappropriate behavior, even if it is not specifically mentioned in the rules.',
            'For any disputes, please open a ticket or fill out the unban request form in case of a ban.'
        ].join('\n'),
        color: '#5865f2'
    }]
};

module.exports = { fr: FR, en: EN };
