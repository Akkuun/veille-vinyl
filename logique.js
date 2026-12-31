// Tri, filtrage et memoire des nouveautes. Utilise par la page et par test_logique.js.
const plat = s => (s || "").normalize("NFKD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Une parenthese qui decrit l'edition est ignoree ; "Vol. 2" est garde car c'est un autre album.
const EDITION = /edition|vinyl|variant|\blps?\b|\dx?lp|sound ?t?rack|score|gram\b|box ?set|exclusive|re-?issue|collector|version cd|^\W*(cd|\d+["”″])\W*$/i;
const sansEdition = t => (t || "").replace(/[([]([^()[\]]*)[)\]]/g, (tout, x) => EDITION.test(x) ? " " + (x.match(/\bvol(ume|\.)? ?\d+/i)?.[0] || "") + " " : tout);
const BRUIT = /\b(the vinyl collection|vinyl collection|complete sound collection|official vinyl|arcade sega saturn soundtrack|(the )?(complete |definitive |official |full )?(original )?(game |video ?game |motion picture |series )?(soundtracks?|ost|score)( from the (animated|original|netflix) series)?|vinyle?s?|\d* ?x ?\d*lps?|\d*lps?|double|triple|complete|collector|deluxe|limited|exclusive|standard|essential|box ?set|re ?issue|\d+ gram|(\d+(st|nd|rd|th) anniversary )?edition|out now|on|cd|available to pre order|pre order)\b/g;
const ROMAIN = { ii: 2, iii: 3, iv: 4, vi: 6, vii: 7, viii: 8, ix: 9, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16 };
const cle = t => { const p = plat(t); return plat(sansEdition(t)).replace(BRUIT, " ").replace(/\band\b/g, " ").replace(/\bvolume\b/g, "vol").replace(/\b[ivx]{2,4}\b/g, x => ROMAIN[x] || x).replace(/\s+/g, " ").trim().replace(/ the$/, "") || p; };
// Titre court affiche sur une carte qui regroupe plusieurs editions.
const nomCourt = t => sansEdition(t).replace(/\s+/g, " ").trim().replace(/[\s:–-]*((the )?(official |original |complete )?((video )?game )?(vinyl|soundtrack|\d*x?lp|deluxe|box ?set|reissue)\b[\s:–-]*)+$/i, "").trim() || t;
const artiste = a => plat(a.replace(/\s*\(\d+\)|\*/g, ""));
const contient = (texte, mot) => ` ${texte} `.includes(` ${mot} `);
const compte = l => { const m = new Map; for (const x of l.flat()) m.set(artiste(x), (m.get(artiste(x)) || 0) + 1); return m; };

function preparerProfil(p) {
  const artistes = compte(p.artistes); artistes.delete("various");
  const b = p.backloggd || {}, liste = l => [...new Set((l || []).map(cle).filter(Boolean))];
  return { priorites: liste(p.priorites), souhaits: liste(b.wishlist), backlog: liste(b.backlog), collection: liste(b.collection), joues: liste(b.joues),
    titres: new Set(p.titres.map(cle)), veux: new Set(p.veux.map(cle)), licences: p.licences.map(plat), artistes, labels: compte(p.labels) };
}

// Un jeu au nom d'un seul mot ("Control") doit ouvrir le titre, sinon il matcherait n'importe quoi.
const vise = (c, liste) => liste.some(m => m.includes(" ") ? contient(c, m) : c === m || c.startsWith(m + " "));

// Une edition ("exclusive", "boxset"...) d'un disque possede est aussi masquee, sauf s'il est dans la wantlist.
function noter(d, p) {
  if (!p) return { score: 0, raison: "" };
  const c = cle(d.titre), titre = plat(d.titre), texte = plat(d.titre + " " + (d.texte || ""));
  if (p.priorites.some(m => contient(c, m))) return { score: 400, raison: "Dans tes priorités" };
  if (p.veux.has(c)) return { score: 300, raison: "Dans ta wantlist Discogs" };
  if (p.titres.has(c)) return null;
  if (vise(c, p.souhaits)) return { score: 200, raison: "Dans ta wishlist Backloggd" };
  if (vise(c, p.backlog)) return { score: 150, raison: "Dans ton backlog Backloggd" };
  let score = 0; const r = [];
  if (vise(c, p.collection)) return { score: 120, raison: "Dans ta collection Backloggd" };
  if (vise(c, p.joues)) { score += 40; r.push("Tu y as joué (Backloggd)"); }
  const lic = p.licences.find(l => contient(titre, l)) || [...p.titres].find(m => m.length >= 10 && contient(c, m));
  if (lic) { score += 30; r.push("Univers que tu aimes : " + lic.replace(/(^| )\p{L}/gu, x => x.toUpperCase())); }
  for (const [a, n] of p.artistes) if (a.includes(" ") && contient(texte, a)) { score += 20 + 5 * Math.min(n, 4); r.push(a.replace(/(^| )\p{L}/gu, x => x.toUpperCase()) + " est dans ta collection"); }
  const n = p.labels.get(artiste(d.label || "")) || 0;
  if (n) { score += 3 + 2 * Math.min(n, 4); r.push(`Tu as déjà des disques ${d.label}`); }
  return { score, raison: r.slice(0, 2).join(" · ") };
}

const OBJET = /soft vinyl|sofubi|figure|coaster|slipmat|poster|tank top|shirt|slipcase|gift wrap|cleaning kit|vinyl brush|record stocking|\(cd\)|\bcd$|hoodie|sticker|\bframe|\btote|\bpin\b|record (bag|sleeve)|gift card|b-stock|cassette/i;
const DISQUE = /vinyl|\b(x?\d*x?lp)s?\b|\brecord\b|\b(7|10|12)["”]/i;
const THEME = /video ?games?|\banime\b|manga|\bnintendo|playstation|konami|capcom|sega\b|ghibli/i;

function lireProduit(p, b) {
  const tags = (p.tags || []).join(" | "), cols = (p.collections || []).map(c => c.handle + " " + c.title).join(" | ");
  const texte = (p.description?.html || p.description?.plain || "").replace(/<[^>]+>/g, " ");
  if (OBJET.test(p.title) || !(DISQUE.test([p.title, tags, cols].join(" | ")) || (p.categories || []).some(c => /me-3-4$/.test(c.value)))) return null;
  // Boutiques generalistes. Black Screen marque "distro" ses imports, tous genres confondus.
  const theme = THEME.test([p.title, tags, cols].join(" | ")) || (p.tags || []).some(t => /^(game|anime)$/i.test(t));
  // Hors theme : cache par la page, sauf si le titre est dans les priorites ou la wantlist.
  const horsTheme = !theme && (b.filtrer === true || (b.filtrer === "distro" && (p.tags || []).includes("distro")));
  // Prix de la version la moins chere encore en stock, pas d'une version epuisee.
  const enStock = (p.variants || []).filter(v => v.availability?.available);
  const m = enStock.map(v => v.price).filter(x => x?.currency).sort((a, b) => a.amount - b.amount)[0] || p.price_range?.min, prix = m ? new Intl.NumberFormat("fr-FR", { style: "currency", currency: m.currency }) : null;
  // Laced met 300 $ sur les disques Devolver vendus par une boutique exterieure : ce n'est pas un vrai prix.
  const externe = !!b.externe && (p.tags || []).includes(b.externe.tag) && m?.amount === b.externe.prix;
  return { id: p.id, horsTheme, externe, titre: p.title, url: p.url, texte, label: b.nom, source: b.nom, image: p.media?.find(x => x.type === "image")?.url || "",
    prix: m && !externe ? prix.format(m.amount / 10 ** prix.resolvedOptions().maximumFractionDigits) : "",
    stock: enStock.length > 0, ordre: +(p.id.match(/\d+$/) || [0])[0],
    // Les tags "preorder" restent apres la sortie : seuls le rayon et le texte de la fiche comptent.
    precommande: /pre-?order/i.test(p.title) || (/this is a pre-?order/i.test(texte) || /(^|\| )pre-?order/i.test(cols)) && !/\barrived\b/i.test(tags) };
}

// Date de mise en ligne estimee : { id: "2026-12-08" }. Les adresses d'images Shopify portent leur date d'ajout (?v=secondes).
// Une image remplacee ou reprise d'une autre fiche fausse la date : les identifiants etant croissants, elle est bornee par les voisins.
function datesEnLigne(produits) {
  const num = p => +(p.id.match(/\d+$/) || [0])[0], mediane = l => l.length >= 5 ? [...l].sort((a, b) => a - b)[l.length >> 1] : null;
  const l = produits.map(p => ({ id: p.id, n: num(p), v: +(/[?&]v=(\d{10})\b/.exec(p.media?.[0]?.url || "")?.[1] || Infinity) }))
    .filter(x => x.v < Infinity).sort((a, b) => a.n - b.n);
  return Object.fromEntries(l.map((x, i) => {
    const avant = mediane(l.slice(Math.max(0, i - 15), i).map(y => y.v)), apres = mediane(l.slice(i + 1, i + 16).map(y => y.v));
    return [x.id, new Date(Math.min(Math.max(x.v, avant ?? 0), apres ?? Infinity) * 1000).toISOString().slice(0, 10)];
  }));
}

// memoire = { sources: {nom: 2}, vus: {id: date d'arrivee}, epuises: {id: 1 | 2}, retours: {id: 1} }.
// Premier passage d'une boutique : point de depart, seule la date de mise en ligne compte. Ensuite, arrivee = nouveau disque ou retour en stock.
// epuises vaut 2 si le disque n'a jamais ete vu en stock : sa mise en vente sera une nouveaute, pas un reassort.
// sources vaut 1 dans les memoires d'avant le suivi des ruptures : a reprendre comme un premier passage, car plus de fiches sont lues.
function marquer(disques, sourcesOk, memoire, jour) {
  const { sources, vus } = memoire, epuises = memoire.epuises ||= {}, retours = memoire.retours ||= {};
  for (const d of disques) {
    const id = d.id || d.url, connu = id in vus;
    if (d.stock === false) {
      if (!connu) vus[id] = sources[d.source] === 2 ? jour : "";
      epuises[id] ||= !connu && sources[d.source] === 2 ? 2 : 1;
    } else if (!connu) vus[id] = sources[d.source] === 2 ? jour : "";
    else if (epuises[id]) {
      vus[id] = jour;
      if (epuises[id] === 1) retours[id] = 1;
      delete epuises[id];
    }
    d.vu = vus[id] || d.enLigne || ""; // point de depart : date de mise en ligne, si la boutique la donne
    d.nouveau = d.vu === jour;
    d.type = d.precommande ? "Précommande" : retours[id] ? "Réassort" : "Nouveauté";
  }
  for (const s of sourcesOk) sources[s] = 2;
  return memoire;
}

// "€39.99", "39,99 €", "42,00 $US" -> [devise, nombre]. Les devises ne sont pas converties : elles sont comparees a part.
const montant = d => { const p = (d.prix || "").replace(/\s/g, ""), m = p.match(/\d+(?:[.,]\d{2}(?!\d))?/); return m ? [p.replace(/[\d.,]/g, ""), +m[0].replace(",", ".")] : ["", Infinity]; };
const moinsCher = (a, b) => { const [d, x] = montant(a), [e, y] = montant(b); return d === e ? (x === y ? 0 : x - y) : (!d - !e) || (e === "€") - (d === "€") || d.localeCompare(e); };

// Une carte par album : toutes les editions, toutes boutiques confondues, euros d'abord puis prix croissant.
function regrouper(disques) {
  const g = new Map;
  for (const d of disques) { const c = cle(d.titre); g.has(c) ? g.get(c).push(d) : g.set(c, [d]); }
  return [...g.values()].map(v => {
    v.sort(moinsCher);
    const tete = v.reduce((a, b) => b.score > a.score ? b : a);
    return { des: [...new Map(v.filter(d => montant(d)[0]).reverse().map(d => [montant(d)[0], d.prix])).values()].reverse().join(" ou "), titre: v.length > 1 ? v.map(d => nomCourt(d.titre)).reduce((a, b) => b.length < a.length ? b : a) : v[0].titre, versions: v, score: tete.score, raison: tete.raison, image: (v.find(d => d.image) || v[0]).image,
      nouveau: v.some(d => d.nouveau), vu: v.map(d => d.vu || "").sort().at(-1), precommande: v.some(d => d.precommande), ordre: Math.max(...v.map(d => d.ordre)) };
  }).sort((a, b) => b.score - a.score || b.nouveau - a.nouveau || b.ordre - a.ordre);
}

// --- Licences masquees. Une licence est un debut de titre normalise ("persona", "final fantasy").
const VIDES = new Set("the a an of from in on to for my your la le les de du and with is it music sound songs best piano collections super new vol part x".split(" "));
const utiles = mots => mots.filter(m => !VIDES.has(m) && !/^\d+$/.test(m)).length;

// Du plus large au plus precis : [{ nom, n }], avec le nombre d'albums touches. "choix" est celui applique en un clic.
function licences(titre, titres) {
  const cles = titres.map(cle), mots = cle(titre).split(" "), compter = nom => cles.filter(c => vise(c, [nom])).length;
  const l = [];
  for (let i = 1; i <= mots.length; i++) {
    const nom = mots.slice(0, i).join(" ");
    if (i < mots.length && (!utiles(mots.slice(0, i)) || VIDES.has(mots[i - 1]))) continue;
    l.push({ nom, n: compter(nom), utiles: utiles(mots.slice(0, i)), suite: /^\d+$/.test(mots[i] || "") });
  }
  // "Persona 5 ..." -> "persona" ; sinon le plus court debut d'au moins deux vrais mots partage par un autre album.
  const choix = l.find(x => x.suite) || l.find(x => x.utiles >= 2 && x.n >= 2) || l.at(-1);
  // Un mot seul partage par hasard ("dragon") reste propose, mais n'est jamais applique d'office.
  return { choix: choix.nom, options: l.filter((x, i) => x === choix || i === l.length - 1 || x.n > (l[i + 1]?.n ?? 0)).map(({ nom, n }) => ({ nom, n })) };
}
const estMasque = (titre, masques) => vise(cle(titre), masques);

// Les fiches "boutique exterieure" sont inutiles quand la vraie boutique, avec le vrai prix, a repondu pour le meme album.
const sansDoublons = l => { const vrais = new Set(l.filter(d => !d.externe).map(d => cle(d.titre))); return l.filter(d => !d.externe || !vrais.has(cle(d.titre))); };

// Arrivees d'une boutique depuis une date, epuisees comprises : une precommande peut partir en quelques heures. Une carte par album, la plus recente d'abord.
const arrivees = (disques, source, depuis) => regrouper(disques.filter(d => d.source === source && (d.vu ? d.vu >= depuis : d.dernier)))
  .sort((a, b) => b.vu.localeCompare(a.vu) || b.score - a.score || b.ordre - a.ordre);

if (typeof module !== "undefined") module.exports = { plat, cle, preparerProfil, noter, lireProduit, marquer, regrouper, nomCourt, licences, estMasque, sansDoublons, arrivees, datesEnLigne };
