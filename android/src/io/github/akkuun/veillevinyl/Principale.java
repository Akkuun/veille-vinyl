package io.github.akkuun.veillevinyl;

import android.app.*;
import android.content.*;
import android.net.Uri;
import android.os.*;
import android.text.InputType;
import android.webkit.*;
import android.widget.*;
import java.util.regex.*;

/** Affiche la page GitHub Pages. La cle vient du lien Discord, colle ou partage vers l'appli. */
public class Principale extends Activity {
    static final String HOTE = "akkuun.github.io", CHEMIN = "/veille-vinyl/", PAGE = "https://" + HOTE + CHEMIN;
    static final Pattern CLE = Pattern.compile("(?<![0-9a-f])[0-9a-f]{64}(?![0-9a-f])");
    static final long PERIME = 10 * 60 * 1000;
    private WebView web;
    private AlertDialog demande;
    private long charge; // 0 : a recharger au prochain retour

    @Override protected void onCreate(Bundle etat) {
        super.onCreate(etat);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOTE.equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith(CHEMIN)) return false;
                if ("https".equals(u.getScheme()))
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
                    catch (ActivityNotFoundException e) { Toast.makeText(Principale.this, "Aucun navigateur trouvé", Toast.LENGTH_LONG).show(); }
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (!r.isForMainFrame()) return;
                charge = 0;
                v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'><style>:root{color-scheme:light dark}body{font:18px system-ui;padding:2rem}a{color:#d0532f}</style>"
                        + "<h2>Pas de connexion</h2><p>La page n’a pas pu être chargée.</p><p><a href='" + PAGE + "'>Réessayer</a></p>", "text/html", "utf-8", null);
            }
        });
        setContentView(web);
        Rappel.programmer(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != 0)
            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
        else confirmer();
        if (!recevoir(getIntent()) && !Rappel.prefs(this).getBoolean("cle", false)) demanderCle();
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); recevoir(i); }

    // Relance la recherche si la page date de plus de 10 minutes.
    @Override protected void onStart() {
        super.onStart();
        if (charge == 0 || SystemClock.elapsedRealtime() - charge > PERIME) ouvrir("");
    }

    @Override protected void onDestroy() { if (demande != null) demande.dismiss(); web.destroy(); super.onDestroy(); }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (r.length > 0 && r[0] == 0) confirmer();
        else if (r.length > 0) Toast.makeText(this, "Sans notifications, pas de rappel à 8 h", Toast.LENGTH_LONG).show();
    }

    private void confirmer() {
        if (Rappel.prefs(this).getBoolean("confirme", false)) return;
        Rappel.prefs(this).edit().putBoolean("confirme", true).apply();
        Rappel.notifier(this, "Rappel activé", "Tu recevras une notification chaque jour à 8 h.");
    }

    private void ouvrir(String cle) {
        charge = SystemClock.elapsedRealtime();
        // Une adresse qui ne differe que par le # ne recharge pas la page : le parametre force le chargement.
        web.loadUrl(PAGE + "?t=" + System.currentTimeMillis() + (cle.isEmpty() ? "" : "#" + cle));
    }

    private boolean recevoir(Intent i) {
        if (i == null || !Intent.ACTION_SEND.equals(i.getAction())) return false;
        return enregistrer(i.getStringExtra(Intent.EXTRA_TEXT));
    }

    private boolean enregistrer(String texte) {
        Matcher m = CLE.matcher(texte == null ? "" : texte);
        if (!m.find()) { Toast.makeText(this, "Pas de clé dans ce texte : copie le lien complet depuis Discord", Toast.LENGTH_LONG).show(); return false; }
        Rappel.prefs(this).edit().putBoolean("cle", true).apply();
        if (demande != null) { demande.dismiss(); demande = null; }
        ouvrir(m.group());
        return true;
    }

    private void demanderCle() {
        EditText champ = new EditText(this);
        champ.setHint(PAGE + "#…");
        champ.setSingleLine();
        champ.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        FrameLayout cadre = new FrameLayout(this);
        int m = Math.round(20 * getResources().getDisplayMetrics().density);
        cadre.setPadding(m, 0, m, 0);
        cadre.addView(champ);
        demande = new AlertDialog.Builder(this).setTitle("Colle ton lien Discord")
                .setMessage("Il contient la clé du tri selon tes goûts. Elle reste sur ce téléphone.")
                .setView(cadre).setNegativeButton("Plus tard", null)
                .setPositiveButton("Valider", (d, w) -> { if (!enregistrer(champ.getText().toString())) demanderCle(); }).show();
    }
}
