// Tâches périodiques : fin des sondages et giveaways, fin des bannissements temporaires
module.exports = (client) => {
    let running = false;
    const tick = async () => {
        if (running) return;
        running = true;
        try {
            await require('./polls').sweep(client);
            await require('./giveaways').sweep(client);
            await require('./moderation').sweep(client);
        } catch (e) {
            console.log(`[SCHEDULER] ${e.message}`);
        } finally { running = false; }
    };
    setInterval(tick, 15000).unref?.();
    tick();
};
