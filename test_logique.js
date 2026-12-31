const test = require("node:test"), eq = require("node:assert").strictEqual, L = require("./logique.js");
const P = L.preparerProfil({ titres: ["Elden Ring", "Dark Souls (The Original Soundtrack)", "Alter Ego"], veux: ["Hollow Knight"], licences: ["Zelda"],
  artistes: [["Various"], ["Motoi Sakuraba"], ["Lisa (154)"]], labels: [["Bandai Namco"], ["X"], ["Y"]] });
const n = (titre, texte) => L.noter({ titre, texte }, P);
test("cle", () => { eq(L.cle("Hollow Knight (Deluxe Double Vinyl)"), "hollow knight"); eq(L.cle("Hollow Knight Vinyl Soundtrack"), "hollow knight"); eq(L.cle("UNDERTALE Complete Vinyl Soundtrack Box Set"), L.cle("Undertale Complete OST")); eq(L.cle("Celeste: Complete Sound Collection"), L.cle("Celeste Vinyl Soundtrack")); eq(L.cle("Bloodborne X2LP Boxset"), "bloodborne"); eq(!!L.cle("ハウルの動く城"), true); eq(!!L.cle("Original Soundtrack"), true); });
test("notes", () => { eq(n("Elden Ring - Official Vinyl"), null); eq(n("Hollow Knight LP").score, 300); eq(n("Bidule").score, 0); eq(n("Alter Ego 2").score, 0);
  for (const s of [n("Elden Ring Nightreign"), n("Zelda Best Of"), n("Truc", "by Motoi Sakuraba!")]) eq(s.score >= 20 && s.score < 100, true); eq(L.noter({ titre: "Elden Ring" }, null).score, 0); });
const p = (title, k = {}) => ({ id: "gid://shopify/Product/12", title, url: "https://x", variants: [{ availability: { available: true } }], price_range: { min: { amount: 4200, currency: "EUR" } }, ...k });
test("produit", () => { const b = { nom: "B" }, d = L.lireProduit(p("Jeu 2xLP"), b); eq(d.prix.replace(/\s/g, " "), "42,00 €"); eq(d.stock, true); eq(d.ordre, 12);
  eq(L.lireProduit(p("Jeu 2xLP", { price_range: { min: { amount: 4200, currency: "JPY" } } }), b).prix.replace(/[^\d]/g, ""), "4200");
  eq(L.lireProduit(p("Godzilla Soft Vinyl Figure"), b), null); eq(L.lireProduit(p("Mug"), b), null); eq(L.lireProduit(p("Film LP"), { nom: "M", filtrer: true }).horsTheme, true);
  eq(L.lireProduit(p("Jeu LP", { tags: ["interest_Video Games"] }), { nom: "M", filtrer: true }).horsTheme, false);
  const c = [{ handle: "pre-order", title: "x" }]; eq(L.lireProduit(p("J LP", { tags: ["preorder", "in-stock"] }), b).precommande, false); eq(L.lireProduit(p("J LP", { collections: c }), b).precommande, true); eq(L.lireProduit(p("J LP", { collections: c, tags: ["Arrived"] }), b).precommande, false);
  eq(!!L.lireProduit(p("DATA001: Streets of Rage", { categories: [{ value: "gid://shopify/TaxonomyCategory/me-3-4" }] }), b), true); });
test("distro", () => { const b = { nom: "BSR", filtrer: "distro" }, f = tags => !L.lireProduit(p("Album LP", { tags }), b).horsTheme;
  eq(f(["distro", "City Pop"]), false); eq(f(["distro", "Anime"]), true); eq(f([]), true); });
test("nouveautes", () => { const m = { sources: {}, vus: {} }, d = (id, source = "A") => ({ id, source }), go = (l, s, j) => { L.marquer(l, s, m, j); return l.filter(x => x.nouveau).map(x => x.id).join(); };
  eq(go([d(1)], ["A"], "j1"), ""); eq(go([d(1), d(2)], ["A"], "j2"), "2"); eq(go([d(1), d(2)], ["A"], "j2"), "2"); eq(go([d(1), d(2), d(3, "B")], ["A", "B"], "j3"), ""); eq(go([d(4, "B")], ["B"], "j4"), "4"); });

test("regroupement", () => { const m = (a, b) => L.cle(a) === L.cle(b);
  for (const [a, b] of [["Halo 3 (Exclusive Edition Deluxe Triple Vinyl)", "Halo 3 (Original Soundtrack)"], ["Blasphemous II (Original Soundtrack) [Box Set]", "Blasphemous 2: The Original Game Soundtrack (Deluxe X4LP Boxset)"],
    ["ARC Raiders 2xLP (180 Gram Edition)", "ARC Raiders 2xLP (Split Spectrum iam8bit Exclusive Edition)"], ["LIMBO (Original Soundtrack) [10\"]", "LIMBO Vinyl"], ["Persona 5 Vinyl Soundtrack - The Essential Edition 4xLP", "Persona 5 - The Deluxe Edition (Original Soundtrack) [Box Set]"]]) eq(m(a, b), true, a);
  for (const [a, b] of [["Lupin III (Original Soundtrack Vol. 1)", "Lupin III (Original Soundtrack Vol. 2)"], ["Halo 2 LP", "Halo 3 LP"], ["Hollow Knight LP", "Hollow Knight Piano Collections LP"], ["Porco Rosso (Image Album)", "Porco Rosso (Original Soundtrack)"]]) eq(m(a, b), false, a);
  const g = L.regrouper([{ titre: "Halo 3 (Deluxe Triple Vinyl)", prix: "50,00 €", score: 0, ordre: 1 }, { titre: "Halo 3 (Original Soundtrack)", prix: "€39.99", score: 0, ordre: 2 }]);
  eq(g.length, 1); eq(g[0].titre, "Halo 3"); eq(g[0].versions[0].prix, "€39.99");
  const h = L.regrouper(["155,00 $US", "149,00 €", "", "42,00 $US", "48,00 €"].map(prix => ({ titre: "X LP", prix, score: 0, ordre: 0 })))[0]; eq(h.des, "48,00 € ou 42,00 $US"); eq(h.versions.at(-1).prix, ""); });
test("priorites et Backloggd", () => { const q = L.preparerProfil({ titres: ["Okami"], veux: [], licences: [], artistes: [], labels: [], priorites: ["Final Fantasy VII", "okami"], backloggd: { wishlist: ["Control"], backlog: ["Outer Wilds"], joues: ["Celeste"], collection: ["Beyond Good & Evil"] } });
  const s = titre => L.noter({ titre }, q)?.score; eq(s("FINAL FANTASY 7 Revelation LP"), 400); eq(s("Okami LP"), 400); eq(s("Control (Deluxe Vinyl)"), 200); eq(s("Out of Control LP"), 0); eq(s("Outer Wilds 2xLP"), 150); eq(s("Celeste LP"), 40); eq(s("Beyond Good and Evil (Vinyl)"), 120); });
test("epuise", () => { const x = L.lireProduit(p("J LP", { variants: [{ availability: { available: false }, price: { amount: 1000, currency: "EUR" } }, { availability: { available: true }, price: { amount: 3000, currency: "EUR" } }] }), { nom: "B" }); eq(x.prix.slice(0, 5), "30,00"); eq(L.lireProduit(p("J LP", { variants: [{ availability: { available: false } }] }), { nom: "B" }).stock, false); });

test("boutique exterieure", () => { const b = { nom: "L", externe: { tag: "devolver", prix: 30000 } }, f = (amount, tags) => { const d = L.lireProduit(p("J LP", { tags, price_range: { min: { amount, currency: "USD" } } }), b); return [d.externe, !!d.prix].join(); };
  eq(f(30000, ["devolver"]), "true,false"); eq(f(4200, ["devolver"]), "false,true"); eq(f(30000, ["god-of-war"]), "false,true"); });

test("licences", () => { const T = ["Persona 5 Tactica 4xLP", "Persona 3 Reload 4xLP", "Persona 5 Royal LP", "FINAL FANTASY XIV Vinyl", "Final Fantasy IX (Vinyl)", "Final Symphony II", "Dragon Ball Super Vol. 1", "Dragon Ball Z - Best Collection", "Dragon Slayer LP", "The King of Fighters '96", "The King of Fighters '97", "Rust (Deluxe Vinyl)", "Super Mario RPG", "Super Mario World", "Super Hexagon EP"];
  const c = t => L.licences(t, T).choix; eq(c(T[0]), "persona"); eq(c(T[3]), "final fantasy"); eq(c(T[6]), "dragon ball"); eq(c(T[9]), "the king of fighters"); eq(c(T[11]), "rust"); eq(c(T[14]), "super hexagon ep");
  eq(L.licences(T[0], T).options.map(o => o.nom + o.n).join(), "persona3,persona 51,persona 5 tactica1".replace("51", "52"));
  eq(L.estMasque("Persona 4 LP", ["persona"]), true); eq(L.estMasque("Trust LP", ["rust"]), false); eq(L.estMasque("Rust Never Sleeps", ["rust"]), true); eq(L.estMasque("Final Symphony II", ["final fantasy"]), false); });

test("sans doublons", () => { const l = [{ titre: "Inscryption (Deluxe Triple Vinyl)", externe: true }, { titre: "Inscryption 3xLP" }, { titre: "Loop Hero LP", externe: true }]; eq(L.sansDoublons(l).map(d => d.titre).join(), "Inscryption 3xLP,Loop Hero LP"); });

test("reassorts", () => { const m = { sources: {}, vus: {} }, go = (stock, j, id = 1, k = {}) => { const d = { id, source: "A", stock, ...k }; L.marquer([d], ["A"], m, j); return d.vu + " " + d.type; };
  eq(go(true, "j1"), " Nouveauté"); eq(go(false, "j2"), " Nouveauté"); eq(go(true, "j3"), "j3 Réassort"); eq(go(true, "j4"), "j3 Réassort"); eq(go(false, "j5"), "j3 Réassort"); eq(go(true, "j6"), "j6 Réassort");
  eq(go(false, "j6", 2), "j6 Nouveauté"); eq(go(true, "j7", 2), "j7 Nouveauté"); eq(go(true, "j7", 3, { precommande: true }), "j7 Précommande");
  const v = { sources: { A: 1 }, vus: {} }, d = stock => { const x = { id: 9, source: "A", stock }; L.marquer([x], ["A"], v, "j1"); return x.type; }; d(false); eq(d(true), "Réassort"); });

test("arrivees par boutique", () => { const l = [["A LP", "2026-12-27"], ["B LP", "2026-12-28"], ["A (Deluxe Vinyl)", "2026-12-28"], ["C LP", "2026-11-01"], ["D LP", ""], ["E LP", "", { dernier: true }], ["F LP", "2026-12-29", { source: "Y" }], ["G LP", "2026-12-29"]]
    .map(([titre, vu, k], ordre) => ({ titre, vu, prix: "", score: 0, ordre, source: "X", ...k }));
  eq(L.arrivees(l, "X", "2026-12-01").map(g => g.titre + g.versions.length).join(), "G LP1,A2,B LP1,E LP1"); });

test("date de mise en ligne", () => { const j = n => 1790000000 + n * 86400, f = (id, ...v) => ({ id: "gid://shopify/Product/" + id, media: v.map(x => ({ url: "https://cdn.shopify.com/a.png?v=" + x })) });
  const l = Array.from({ length: 30 }, (_, i) => f(100 + i, j(i))); l[10] = f(110, j(300)); l[25] = f(125, j(-900));
  const d = L.datesEnLigne([...l, f(200)]), jour = n => new Date(j(n) * 1000).toISOString().slice(0, 10), g = n => d["gid://shopify/Product/" + n];
  eq(g(105), jour(5)); eq(g(110) < jour(30), true); eq(g(125) > jour(10), true); eq(g(129), jour(29)); eq(g(200), undefined);
  const x = { id: 1, source: "A", enLigne: "2026-12-08" }; L.marquer([x], ["A"], { sources: {}, vus: {} }, "2026-12-31"); eq(x.vu, "2026-12-08"); });
