package fr.cprrecyclage.quai;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONTokener;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Affiche l'app web telle quelle. */
public class MainActivity extends Activity {
    private static final String HOTE = "hadri99.github.io", ACCUEIL = "https://" + HOTE + "/quai-v2/";
    private WebView web;
    private PermissionRequest enAttente;
    private boolean chargee, batterieDemandee, ecranDemande;
    private final Handler horloge = new Handler(Looper.getMainLooper());
    private final Runnable recopie = new Runnable() { @Override public void run() { recopier(); horloge.postDelayed(this, 5000); } };

    private static boolean interne(Uri u) { return "https".equals(u.getScheme()) && HOTE.equals(u.getHost()) && String.valueOf(u.getPath()).startsWith("/quai-v2/"); }

    @SuppressLint("SetJavaScriptEnabled")
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                if (interne(r.getUrl())) return false;
                try { startActivity(new Intent(Intent.ACTION_VIEW, r.getUrl())); } catch (Exception ignore) { }
                return true;
            }
            @Override public void onPageFinished(WebView v, String url) {
                chargee = interne(Uri.parse(url));
                if (chargee) { js("try{activerSon()}catch(e){}"); transmettreVus(); }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onPermissionRequest(PermissionRequest r) {
                boolean camera = r.getResources().length == 1 && PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r.getResources()[0]);
                if (!camera || !HOTE.equals(r.getOrigin().getHost())) { r.deny(); return; }
                if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) r.grant(r.getResources());
                else { enAttente = r; requestPermissions(new String[]{Manifest.permission.CAMERA}, 2); }
            }
        });
        setContentView(web);
        web.loadUrl(ACCUEIL);
        List<String> l = new ArrayList<>();
        if (checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) l.add(Manifest.permission.CAMERA);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) l.add(Manifest.permission.POST_NOTIFICATIONS);
        if (!l.isEmpty()) requestPermissions(l.toArray(new String[0]), 1);
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (enAttente != null) {
            if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) enAttente.grant(enAttente.getResources()); else enAttente.deny();
            enAttente = null;
        }
    }

    @Override protected void onResume() {
        super.onResume();
        Etat.appVisible = true;
        web.onResume();
        if (chargee) transmettreVus();
        horloge.postDelayed(recopie, 1500);
        if (Etat.configure(this)) { VeilleService.lancer(this, VeilleService.VISIBLE); verifierReglages(); }
    }

    @Override protected void onPause() {
        horloge.removeCallbacks(recopie);
        recopier();
        Etat.appVisible = false;
        if (Etat.configure(this)) VeilleService.lancer(this, null);
        super.onPause();
    }

    @Override protected void onDestroy() { horloge.removeCallbacksAndMessages(null); web.destroy(); super.onDestroy(); }

    @Override public void onBackPressed() { moveTaskToBack(true); }

    private void js(String code) { web.evaluateJavascript(code, null); }

    /** L'app web garde les réglages ; le service en a besoin quand elle n'est plus à l'écran. */
    private void recopier() {
        if (!chargee) return;
        web.evaluateJavascript("(()=>{const l=k=>localStorage.getItem(k)||'',s=l('site');return JSON.stringify({jeton:l('jeton'),chat:l('chat'),site:s,role:l('role'),nom:l('nom'),verre:l('voit_verre')!=='0',meca:l('est_meca')==='1',brochure:l('voit_brochure')!=='0',brochurePartout:l('est_brochure')==='1',partout:l('est_verre')==='1',fin:Number(l('fin_session'))||0,acquis:l(l('cle_acquis')||'acquis_'+s)})})()", v -> {
            try {
                boolean avant = Etat.configure(this);
                Etat.recopier(this, new JSONObject((String) new JSONTokener(v).nextValue()));
                if (!avant && Etat.configure(this) && Etat.appVisible) { VeilleService.lancer(this, VeilleService.VISIBLE); verifierReglages(); }
            } catch (Exception ignore) { }
        });
    }

    /** Reporte dans l'app web les camions validés sur l'écran d'alerte. */
    private void transmettreVus() {
        Set<String> vus = Etat.prefs(this).getStringSet("vus", new HashSet<>());
        if (vus.isEmpty()) return;
        js("(()=>{try{const v=" + new JSONArray(vus) + ",s=localStorage.getItem('site'),k='acquis_'+s,a=new Set(JSON.parse(localStorage.getItem(k)||'[]'));"
                + "v.filter(x=>x.startsWith(s+'|')||!x.startsWith('COQ~')&&['Verre','Brochure'].includes(x.split('|')[2])).forEach(x=>a.add(x));localStorage.setItem(k,JSON.stringify([...a]));"
                + "const q=v.filter(x=>x.startsWith('COQ~')).map(x=>x.slice(4));if(q.length)localStorage.setItem('acquis_MECA',JSON.stringify([...new Set([...JSON.parse(localStorage.getItem('acquis_MECA')||'[]'),...q])]));alertes()}catch(e){}})()");
        // Garde seulement les plus récents ; l'app web les connaît désormais
        if (vus.size() > 200) Etat.prefs(this).edit().putStringSet("vus", new HashSet<>()).apply();
    }

    private void verifierReglages() {
        if (isFinishing()) return;
        if (!batterieDemandee && !getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(getPackageName())) {
            batterieDemandee = true;
            demander("Batterie", "Pour être alerté en veille, autorisez l'app à fonctionner sans restriction de batterie.", new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName())));
        } else if (!ecranDemande && Build.VERSION.SDK_INT >= 34 && !getSystemService(NotificationManager.class).canUseFullScreenIntent()) {
            ecranDemande = true;
            demander("Écran d'alerte", "Autorisez l'affichage en plein écran pour que l'alerte jaune réveille le téléphone.", new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, Uri.parse("package:" + getPackageName())));
        }
    }

    private void demander(String titre, String texte, Intent i) {
        new AlertDialog.Builder(this).setTitle(titre).setMessage(texte).setNegativeButton("Plus tard", null)
                .setPositiveButton("Régler", (d, w) -> { try { startActivity(i); } catch (Exception e) { startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))); } }).show();
    }
}
