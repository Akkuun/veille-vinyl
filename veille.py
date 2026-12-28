#!/usr/bin/env python3
"""Veille vinyle jeux video / anime : prepare la page et envoie son lien. Voir README.md."""
import argparse, datetime as dt, html, json, os, re, secrets, shutil, subprocess, sys, time
import urllib.error, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ICI = Path(__file__).resolve().parent
UA = "VinylWatch/0.1"


def env(nom):
    if os.environ.get(nom):
        return os.environ[nom]
    f = Path.home() / ".config/veille-vinyl/env"
    if f.exists():
        for l in f.read_text().splitlines():
            if l.startswith(nom + "="):
                return l.split("=", 1)[1].strip()


def listes(nom):
    """Liste privee, jamais publiee en clair : variable NOM ou ~/.config/veille-vinyl/nom.txt.
    Un titre par ligne ; une ligne "[backlog]" ouvre une section, "#" commente."""
    f = Path.home() / f".config/veille-vinyl/{nom}.txt"
    texte = os.environ.get(nom.upper()) or (f.read_text() if f.exists() else "")
    res, section = {}, ""
    for l in map(str.strip, texte.splitlines()):
        if m := re.fullmatch(r"\[(\w+)\]", l):
            section = m[1].lower()
        elif l and not l.startswith("#"):
            res.setdefault(section, []).append(l)
    return res


def http(url, data=None, entetes=None):
    r = urllib.request.Request(url, data=data, headers={"User-Agent": UA, **(entetes or {})})
    with urllib.request.urlopen(r, timeout=25) as rep:
        return rep.read().decode("utf-8", "replace")


def item(source, titre, url, **k):
    base = dict(texte="", label="", image="", prix="", stock=True, precommande=False, ordre=0, strict=False)
    return {**base, "source": source, "titre": titre.strip(), "url": url, **k}


# --- Discogs : seulement collection et wantlist --------------------------------
def discogs(chemin, **q):
    jeton = env("DISCOGS_TOKEN")
    if not jeton:
        raise RuntimeError("DISCOGS_TOKEN absent")
    url = f"https://api.discogs.com{chemin}?{urllib.parse.urlencode({**q, 'per_page': 100})}"
    for essai in range(3):
        try:
            time.sleep(1.05)  # limite Discogs : 60 requetes/min
            return json.loads(http(url, entetes={"Authorization": "Discogs token=" + jeton}))
        except urllib.error.HTTPError as e:
            if e.code != 429 or essai == 2:
                raise
            time.sleep(20)


def discogs_pages(chemin, champ, maxi=10, **q):
    res, page = [], 1
    while True:
        d = discogs(chemin, page=page, **q)
        res += d[champ]
        if page >= min(d["pagination"]["pages"], maxi):
            return res
        page += 1


# --- boutiques lisibles sans acces special --------------------------------------
def lire_wayo(t):
    res = []
    for b in re.findall(r'<article class="product-miniature.*?</article>', t, re.S):
        m = re.search(r'product-title"><a href="([^"]+)">(.*?)</a>', b, re.S)
        if not m or not re.search(r"vinyl|\blp\b", m[2], re.I):
            continue
        img, prix = re.search(r'src = "([^"]+)"', b), re.search(r'class="price">([^<]+)', b)
        texte = re.sub(r"<[^>]+>", " ", b)
        res.append(item("Wayô Records", html.unescape(m[2]), m[1], label="Wayô Records", texte=html.unescape(texte), image=img[1] if img else "",
                        prix=re.sub(r"^€([\d,]*)\.(\d\d)$", r"\1,\2 €", html.unescape(prix[1]).strip()) if prix else "",
                        stock=False if re.search(r"out.of.stock|sold out", texte, re.I) else True,
                        precommande=bool(re.search(r"pre-?order", texte, re.I)),
                        ordre=int(re.search(r'data-id-product="(\d+)', b)[1])))
    return res


def src_wayo(auj):
    b = "https://www.wayorecords.com/en/"
    return lire_wayo(http(b + "new-products")) + lire_wayo(http(b + "73-video-game-music-vinyl"))


def lire_bandai(t):
    res = []
    for b in re.findall(r"<article class=\"card.*?</article>", t, re.S):
        a = re.search(r'<a href="([^"]+)" class="card-figure__link" aria-label="(.*?)"', b, re.S)
        champ = lambda n: html.unescape((re.search(rf'class="{n}" value="([^"]*)"', b) or ["", ""])[1]).strip()
        # Le libelle complet est suivi du prix : "JEU - OFFICIAL VINYL, 39,99 €" ou "..., Was: 39,99 €"
        titre = re.split(r",\s*(?:Was|Now|MSRP|\d)", html.unescape(a[2]))[0].strip() if a else ""
        if not a or not re.search(r"vinyl|\blp\b|\d+lp\b", titre + a[2] + a[1], re.I):
            continue
        img = re.search(r'<img src="([^"]+)"', b)
        res.append(item("Bandai Namco Store", titre, a[1], label="Bandai Namco",
                        image=html.unescape(img[1]) if img else "", prix=champ("product_price"),
                        stock=False if re.search(r"out of stock|sold out|rupture|épuisé", b, re.I) else True,
                        precommande=bool(re.search(r"pre-?order now|précommand", b, re.I)),
                        ordre=int(re.search(r'product-id="(\d+)', b)[1])))
    return res


def src_bandai(auj):
    return lire_bandai(http("https://store.bandainamcoent.eu/fr/merchandise/products/vinyls/"))


def lire_milan(t):
    res = []
    for e in ET.fromstring(t.strip()).iter("item"):
        titre = e.findtext("title") or ""
        corps = " ".join(x.text or "" for x in e)
        if not re.search(r"\bvinyl|\b\d?lp\b", corps, re.I):
            continue
        img = re.search(r'<img[^>]+src="([^"]+)"', corps)
        theme = re.search(r"\banime\b|video ?game|manga|ghibli|hisaishi", corps, re.I)
        res.append(item("Milan Records", html.unescape(titre), e.findtext("link"), label="Milan", texte=re.sub(r"<[^>]+>", " ", corps),
                        image=img[1] if img else "", strict=not theme,
                        precommande=bool(re.search(r"pre-?order", corps, re.I))))
    return res


def src_milan(auj):
    return lire_milan(http("https://www.milanrecords.com/feed/"))


SOURCES = {"Wayô Records": src_wayo, "Bandai Namco Store": src_bandai, "Milan Records": src_milan}
# Milan : un flux sans vinyle est normal, pas une panne.
VIDE_OK = {"Milan Records"}


def collecter(auj):
    def un(nom):
        try:
            r = SOURCES[nom](auj)
            if not r and nom not in VIDE_OK:
                raise RuntimeError("aucun vinyle lu, la page a sans doute changé")
            return nom, r, None
        except Exception as e:
            return nom, [], f"{type(e).__name__}: {e}"[:200]
    with ThreadPoolExecutor(3) as ex:
        res = list(ex.map(un, SOURCES))
    return {n: r for n, r, e in res if not e}, {n: e for n, r, e in res if e}


# --- page --------------------------------------------------------------------
def profil(collection, wantlist, licences):
    infos, veux = ([x["basic_information"] for x in l] for l in (collection, wantlist))
    return {"titres": [i["title"] for i in infos], "veux": [i["title"] for i in veux], "licences": licences,
            "artistes": [[a["name"] for a in i["artists"]] for i in infos],
            "labels": [[l["name"] for l in i["labels"]] for i in infos]}


def chiffrer(objet, cle_hex):
    """AES-256-CBC via openssl ; la page dechiffre avec la cle presente dans le lien Discord."""
    iv = secrets.token_hex(16)
    brut = subprocess.run(["openssl", "enc", "-aes-256-cbc", "-K", cle_hex, "-iv", iv],
                          input=json.dumps(objet).encode(), capture_output=True, check=True).stdout
    return {"iv": iv, "data": brut.hex()}


def ecrire_site(donnees, dossier):
    dossier.mkdir(exist_ok=True)
    brut = json.dumps(donnees, ensure_ascii=False).replace("<", "\\u003c")
    (dossier / "index.html").write_text((ICI / "modele.html").read_text().replace("/*DONNEES*/null", brut))
    for f in ("logique.js", "profil.json"):
        shutil.copy(ICI / f, dossier / f)


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument("--annoncer", action="store_true", help="envoie sur Discord le lien de la page deja en ligne")
    annoncer = a.parse_args().annoncer
    cfg, k = json.loads((ICI / "config.json").read_text()), env("PAGE_KEY")
    if not re.fullmatch(r"[0-9a-f]{64}", k or ""):
        sys.exit("PAGE_KEY absente ou invalide (64 caractères hexadécimaux).")
    if annoncer:
        webhook, url = env("DISCORD_WEBHOOK"), cfg["site_url"]
        if not webhook or not url:
            sys.exit("Il manque DISCORD_WEBHOOK ou site_url (config.json).")
        jour = dt.date.today().strftime("%d/%m/%Y")
        msg = {"content": f"🎵 **Ta veille vinyle du {jour}**\n👉 [Voir les précommandes]({url}#{k})", "allowed_mentions": {"parse": []}}
        http(webhook, json.dumps(msg).encode(), {"Content-Type": "application/json"})
        print("lien envoyé")
        return
    u = "/users/" + urllib.parse.quote(discogs("/oauth/identity")["username"])
    p = profil(discogs_pages(u + "/collection/folders/0/releases", "releases", 50),
               discogs_pages(u + "/wants", "wants", 50), listes("licences").get("", []))
    p["priorites"], p["backloggd"] = listes("priorites").get("", []), listes("backloggd")
    print(f"priorités: {len(p['priorites'])}, Backloggd: { {s: len(t) for s, t in p['backloggd'].items()} }")
    ok, pannes = collecter(dt.date.today())
    for n in SOURCES:
        print(f"{n}: " + (f"{len(ok[n])} vinyles" if n in ok else "PANNE " + pannes[n]))
    ecrire_site({"maj": dt.date.today().isoformat(), "fixes": ok, "pannes": list(pannes), "boutiques": cfg["boutiques"],
                 "fiche": cfg["fiche_url"], "profil": chiffrer(p, k), "raccourcis": cfg["raccourcis"]}, ICI / "site")
    print("page générée")


if __name__ == "__main__":
    main()
