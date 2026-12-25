// Découpe le texte « options » d'un sondage en liste de choix.
//   - vide                      -> Oui / Non
//   - « oui non peut-être »     -> 1 mot = 1 choix
//   - « "très bien" "pas mal" » -> les guillemets regroupent plusieurs mots
//   - « Très bien | Pas mal »   -> avec | (ou , ou ;) chaque morceau est un choix, espaces compris
const unquote = (s) => s.trim().replace(/^["“«]\s*/, '').replace(/\s*["”»]$/, '').trim();

function parseOptions(raw) {
    const s = String(raw ?? '').trim();
    if (!s) return ['Oui', 'Non'];
    for (const sep of [/\|/, /[;,\n]/]) {
        if (sep.test(s)) return s.split(new RegExp(sep.source, 'g')).map(unquote).filter(Boolean);
    }
    const out = [];
    const re = /"([^"]+)"|“([^”]+)”|«\s*([^»]+?)\s*»|(\S+)/g;
    let m;
    while ((m = re.exec(s))) out.push((m[1] ?? m[2] ?? m[3] ?? m[4]).trim());
    return out.filter(Boolean);
}

module.exports = { parseOptions };
