import json, subprocess, unittest, unittest.mock
import veille as v

class T(unittest.TestCase):
    def test_bandai_titres(self):
        c = lambda label: f'<article class="card" product-id="1"><a href="https://b/fr/x-vinyl/" class="card-figure__link" aria-label="{label}"></article>'
        l = v.lire_bandai(c("CODE VEIN II - OFFICIAL VINYL,     Was: 39,99 €,  Now") + c("ELDEN RING - OFFICIAL VINYL, 39,99 €\n"))
        self.assertEqual([i["titre"] for i in l], ["CODE VEIN II - OFFICIAL VINYL", "ELDEN RING - OFFICIAL VINYL"])
    def test_lost_in_cult(self):
        c = lambda i, slug, nom, bouton: f'<div class="product-list-item" data-product-id="{i}"><a href=/shop/p/{slug} aria-label="{nom}"><img data-src="https://i/a.png"></a><div>£59.99</div><span>{bouton}</span></div>'
        t = c("6a8c0e54999bdb186380b62f", "dispatch", "Dispatch: The Album", "Pre-Order") + c("632ddad4f07e6552c88b4260", "ant-vinyl", "ANT", "Sold Out")
        a, b = v.lire_lostincult(t, True)
        self.assertEqual((a["enLigne"][:7], a["prix"], a["precommande"], a["stock"], b["stock"]), ("2026-08", "£59.99", True, True, False))
        self.assertEqual([i["titre"] for i in v.lire_lostincult(t)], ["ANT"])
    def test_derniers(self):
        l = v.derniers([v.item("B", str(n), f"u{n}", ordre=n) for n in range(8)])
        self.assertEqual([i["ordre"] for i in l if i["dernier"]], [3, 4, 5, 6, 7])
    def test_listes(self):
        with unittest.mock.patch.dict("os.environ", {"BACKLOGGD": "[wishlist]\nHades II\n# note\n\n[backlog]\nOkami"}):
            self.assertEqual(v.listes("backloggd"), {"wishlist": ["Hades II"], "backlog": ["Okami"]})
    def test_chiffrement(self):
        k = "ab" * 32; c = v.chiffrer({"a": "é"}, k)
        r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-K", k, "-iv", c["iv"]], input=bytes.fromhex(c["data"]), capture_output=True, check=True)
        self.assertEqual(json.loads(r.stdout), {"a": "é"})

unittest.main()
