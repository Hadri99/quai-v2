package fr.cprrecyclage.quai;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/** Surveille la liste des camions quand l'app n'est pas à l'écran, et alerte jusqu'à VU. */
public class VeilleService extends Service {
    static final String VU = "fr.cprrecyclage.quai.VU", ARRET = "fr.cprrecyclage.quai.ARRET", VISIBLE = "fr.cprrecyclage.quai.VISIBLE";
    private static final int ID_VEILLE = 1, ID_ALERTE = 2;
    static volatile List<Etat.Camion> enCours = new ArrayList<>();
    private final Sonnerie sonnerie = new Sonnerie();
    private volatile Thread fil;
    private PowerManager.WakeLock verrou;

    static void lancer(Context c, String action) {
        Intent i = new Intent(c, VeilleService.class).setAction(action);
        try { c.startForegroundService(i); } catch (Exception ignore) { }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() {
        NotificationManager n = getSystemService(NotificationManager.class);
        n.createNotificationChannel(new NotificationChannel("veille", "Surveillance des camions", NotificationManager.IMPORTANCE_LOW));
        NotificationChannel a = new NotificationChannel("alerte", "Nouveau camion", NotificationManager.IMPORTANCE_HIGH);
        a.setSound(null, null); a.enableVibration(false); a.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        n.createNotificationChannel(a);
        verrou = getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "quai:veille");
        verrou.setReferenceCounted(false);
    }

    @Override public int onStartCommand(Intent i, int drapeaux, int id) {
        Notification n = new Notification.Builder(this, "veille").setSmallIcon(R.drawable.ic_notif).setContentTitle("Alertes camions actives")
                .setContentText("Le téléphone peut rester en veille").setOngoing(true).setContentIntent(ouvrirApp())
                .addAction(new Notification.Action.Builder(null, "ARRÊTER", service(ARRET, 3)).build()).build();
        if (Build.VERSION.SDK_INT >= 34) startForeground(ID_VEILLE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(ID_VEILLE, n);
        String action = i == null ? null : i.getAction();
        if (VU.equals(action)) { Etat.marquerVus(this, enCours); finAlerte(); reveiller(); }
        if (VISIBLE.equals(action)) finAlerte();
        if (action == null) reveiller(); // app quittée : vérifie tout de suite, sans attendre le prochain tour
        if (ARRET.equals(action) || !Etat.configure(this)) { finAlerte(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); return START_NOT_STICKY; }
        if (fil == null) { verrou.acquire(); fil = new Thread(this::surveiller, "veille"); fil.start(); }
        return START_STICKY;
    }

    @Override public void onDestroy() {
        Thread f = fil; fil = null;
        if (f != null) f.interrupt();
        finAlerte();
        if (verrou != null && verrou.isHeld()) verrou.release();
    }

    private void surveiller() {
        while (fil == Thread.currentThread()) {
            long pause = 10000;
            try { direVus(); } catch (InterruptedException e) { return; } catch (Exception e) { pause = 5000; }
            if (!Etat.configure(this)) {
                new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> { finAlerte(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); });
                return;
            }
            if (!Etat.appVisible) {
                try {
                    List<Etat.Camion> l = Etat.aVoir(this, chat());
                    if (l != null && !Etat.appVisible) { if (l.isEmpty()) finAlerte(); else alerter(l); }
                } catch (InterruptedException e) { return; } catch (Exception e) { pause = 20000; }
            }
            synchronized (signal) {
                if (!reveille) try { signal.wait(pause); } catch (InterruptedException e) { return; }
                reveille = false;
            }
        }
    }

    private final Object signal = new Object();
    private boolean reveille;
    private void reveiller() { synchronized (signal) { reveille = true; signal.notifyAll(); } }

    /** Un seul VU suffit pour le site : l'inscrit dans la liste partagée, puis relit pour vérifier. */
    private void direVus() throws Exception {
        for (int essai = 0; essai < 6; essai++) {
            Set<String> cles = Etat.aDire(this);
            if (cles.isEmpty()) return;
            JSONObject m = Etat.epingle(this, chat());
            if (m == null) return;
            String avant = m.optString("text"), apres = Etat.avecVu(avant, cles, Etat.prefs(this).getString("nom", ""));
            if (apres.equals(avant)) { Etat.dits(this, cles); return; }
            appeler("editMessageText", "&message_id=" + m.getLong("message_id") + "&text=" + URLEncoder.encode(apres, "UTF-8"));
            Thread.sleep(700 + (long) (Math.random() * 600));
        }
    }

    private JSONObject chat() throws Exception { return appeler("getChat", "").getJSONObject("result"); }

    /** Appelle Telegram ; suit le changement d'identifiant du groupe. */
    private JSONObject appeler(String methode, String champs) throws Exception {
        SharedPreferences p = Etat.prefs(this);
        String base = BuildConfig.DEBUG ? p.getString("api", "https://api.telegram.org") : "https://api.telegram.org";
        String url = base + "/bot" + p.getString("jeton", "") + "/" + methode;
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        try {
            h.setConnectTimeout(15000); h.setReadTimeout(15000);
            h.setDoOutput(true);
            h.getOutputStream().write(("chat_id=" + URLEncoder.encode(p.getString("chat", ""), "UTF-8") + champs).getBytes("UTF-8"));
            int code = h.getResponseCode();
            InputStream f = code < 400 ? h.getInputStream() : h.getErrorStream();
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[8192];
            for (int n; f != null && (n = f.read(b)) > 0; ) o.write(b, 0, n);
            JSONObject j = new JSONObject(o.toString("UTF-8")), q = j.optJSONObject("parameters");
            if (q != null && q.has("migrate_to_chat_id")) p.edit().putString("chat", String.valueOf(q.getLong("migrate_to_chat_id"))).apply();
            if (!j.optBoolean("ok")) { Thread.sleep(q == null ? 0 : Math.min(60, q.optLong("retry_after")) * 1000); throw new java.io.IOException("refus " + code); }
            return j;
        } finally { h.disconnect(); }
    }

    private synchronized void alerter(List<Etat.Camion> l) {
        if (Etat.appVisible) return; // app rouverte entre-temps : c'est la page qui sonne
        boolean pareil = sonnerie.active() && cles(l).equals(cles(enCours));
        enCours = l;
        if (pareil) return;
        Etat.Camion c = l.get(l.size() - 1);
        PendingIntent ecran = PendingIntent.getActivity(this, 1, new Intent(this, AlerteActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(this, "alerte").setSmallIcon(R.drawable.ic_notif).setColor(0xffffd24a).setCategory(Notification.CATEGORY_ALARM)
                .setVisibility(Notification.VISIBILITY_PUBLIC).setContentTitle(Etat.titre(this, l) + " : " + c.immat)
                .setContentText(c.detail).setOngoing(true).setFullScreenIntent(ecran, true).setContentIntent(ecran)
                .addAction(new Notification.Action.Builder(null, "VU", service(VU, 2)).build()).build();
        sonnerie.demarrer(this);
        getSystemService(NotificationManager.class).notify(ID_ALERTE, n);
        AlerteActivity.actualiser();
    }

    private static List<String> cles(List<Etat.Camion> l) { List<String> r = new ArrayList<>(); for (Etat.Camion c : l) r.add(c.cle); return r; }

    private synchronized void finAlerte() {
        enCours = new ArrayList<>();
        sonnerie.arreter();
        getSystemService(NotificationManager.class).cancel(ID_ALERTE);
        AlerteActivity.actualiser();
    }

    private PendingIntent service(String action, int code) {
        return PendingIntent.getForegroundService(this, code, new Intent(this, VeilleService.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    private PendingIntent ouvrirApp() { return PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE); }
}
