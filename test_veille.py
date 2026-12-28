import json, subprocess, unittest, unittest.mock
import veille as v

class T(unittest.TestCase):
    def test_bandai_titres(self):
        c = lambda label: f'<article class="card" product-id="1"><a href="https://b/fr/x-vinyl/" class="card-figure__link" aria-label="{label}"></article>'
        l = v.lire_bandai(c("CODE VEIN II - OFFICIAL VINYL,     Was: 39,99 €,  Now") + c("ELDEN RING - OFFICIAL VINYL, 39,99 €\n"))
        self.assertEqual([i["titre"] for i in l], ["CODE VEIN II - OFFICIAL VINYL", "ELDEN RING - OFFICIAL VINYL"])
    def test_listes(self):
        with unittest.mock.patch.dict("os.environ", {"BACKLOGGD": "[wishlist]\nHades II\n# note\n\n[backlog]\nOkami"}):
            self.assertEqual(v.listes("backloggd"), {"wishlist": ["Hades II"], "backlog": ["Okami"]})
    def test_chiffrement(self):
        k = "ab" * 32; c = v.chiffrer({"a": "é"}, k)
        r = subprocess.run(["openssl", "enc", "-d", "-aes-256-cbc", "-K", k, "-iv", c["iv"]], input=bytes.fromhex(c["data"]), capture_output=True, check=True)
        self.assertEqual(json.loads(r.stdout), {"a": "é"})

unittest.main()
