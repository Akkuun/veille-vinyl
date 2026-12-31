# Veille vinyle

- `python3 veille.py` : lit la collection Discogs et les boutiques simples, puis génère `site/`.
- `python3 veille.py --annoncer` : envoie sur Discord le lien `site_url` (une fois la page en ligne).
- `python3 test_veille.py` et `node --test test_logique.js` : tests.

La page a une section par boutique, avec ses arrivées des 90 derniers jours, même épuisées : précommandes, réassorts et nouveautés déjà en stock.
Avant la première visite, la date vient de la boutique (images Shopify, fiches Lost in Cult) ; Bandai et Wayô n'en donnent pas, la page montre leurs 5 derniers ajouts.
Un réassort est un disque vu épuisé lors d'une visite, puis de nouveau en stock : la détection dépend donc des visites, appareil par appareil.

Les boutiques Shopify sont interrogées en direct par la page, à l'ouverture (accès catalogue UCP officiel) : leurs
conditions limitent la conservation des prix à 10 minutes et interdisent la collecte automatisée et la republication.
Le navigateur retient les identifiants déjà vus (date d'arrivée, épuisé ou non), et les résultats 10 minutes au plus. Le profil de goûts est chiffré ; la clé est dans le lien Discord.
`fiche_url` est la fiche publique demandée par cet accès (`profil.json`), servie par jsDelivr car GitHub Pages n'envoie pas l'en-tête
`Cache-Control: public` exigé.

Secrets, en variables d'environnement ou dans `~/.config/veille-vinyl/env` : `DISCOGS_TOKEN`, `DISCORD_WEBHOOK`, `PAGE_KEY`.

Listes privées, à côté du fichier `env` ou en variables `PRIORITES`, `LICENCES` et `BACKLOGGD` : `priorites.txt`, `licences.txt` (un titre par ligne) et
`backloggd.txt` (sections `[wishlist]`, `[backlog]`, `[collection]`, `[joues]`). Backloggd bloque les robots : cette liste se remplit à la main.

`.github/workflows/veille.yml` publie la page et envoie le lien chaque jour vers 8 h (Paris). Après un changement de liste,
mettre à jour le secret GitHub du même nom.

## Appli Android

`android/` : ouvre la page et affiche une notification chaque jour à 8 h. Pour publier une version :
`git tag android-v0.3 && git push origin android-v0.3`. `.github/workflows/android.yml` construit l'APK, la signe et crée la release.
Le numéro doit augmenter à chaque fois (mineur de 0 à 99). En local : `android/construire.sh 0.3 3`.

La clé de signature est dans `~/.config/veille-vinyl/android.keystore` (mot de passe dans `android.keystore.pass`) et dans les secrets
`ANDROID_KEYSTORE` (base64) et `ANDROID_KEYSTORE_PASS`. Sans elle, plus de mise à jour possible sans désinstaller l'appli.
