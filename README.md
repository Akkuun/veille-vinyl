# Veille vinyle

- `python3 veille.py` : lit la collection Discogs et les boutiques simples, puis génère `site/`.
- `python3 veille.py --annoncer` : envoie sur Discord le lien `site_url` (une fois la page en ligne).
- `python3 test_veille.py` et `node --test test_logique.js` : tests.

Les boutiques Shopify sont interrogées en direct par la page, à l'ouverture (accès catalogue UCP officiel) : leurs
conditions limitent la conservation des prix à 10 minutes et interdisent la collecte automatisée et la republication.
Le navigateur retient les identifiants déjà vus, et les résultats 10 minutes au plus. Le profil de goûts est chiffré ; la clé est dans le lien Discord.
`fiche_url` est la fiche publique demandée par cet accès (`profil.json`), servie par jsDelivr car GitHub Pages n'envoie pas l'en-tête
`Cache-Control: public` exigé.

Secrets, en variables d'environnement ou dans `~/.config/veille-vinyl/env` : `DISCOGS_TOKEN`, `DISCORD_WEBHOOK`, `PAGE_KEY`.

Listes privées, à côté du fichier `env` ou en variables `PRIORITES`, `LICENCES` et `BACKLOGGD` : `priorites.txt`, `licences.txt` (un titre par ligne) et
`backloggd.txt` (sections `[wishlist]`, `[backlog]`, `[collection]`, `[joues]`). Backloggd bloque les robots : cette liste se remplit à la main.

`.github/workflows/veille.yml` publie la page et envoie le lien chaque jour vers 18 h (Paris). Après un changement de liste,
mettre à jour le secret GitHub du même nom.
