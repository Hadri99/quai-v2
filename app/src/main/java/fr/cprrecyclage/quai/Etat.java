package fr.cprrecyclage.quai;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Réglages recopiés de l'app web (jamais écrits dans le code) et camions déjà vus. */
final class Etat {
    static final String[] SITES = {"BRAILLE", "LUSSAC"};
    static final String TITRE = "CAMIONS À CHARGER";
    /** Vrai quand l'app web est à l'écran : elle alerte elle-même. */
    static volatile boolean appVisible = false;

    static final class Camion {
        final String cle, immat, detail;
        Camion(String cle, String immat, String detail) { this.cle = cle; this.immat = immat; this.detail = detail; }
    }

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("quai", Context.MODE_PRIVATE); }

    static boolean configure(Context c) {
        SharedPreferences p = prefs(c);
        return !p.getString("jeton", "").isEmpty() && !p.getString("chat", "").isEmpty()
                && !p.getString("site", "").isEmpty() && "cariste".equals(p.getString("role", "")) && !finie(p);
    }

    /** Déconnexion de 20 h : heure de fin calculée par l'app web à la connexion. */
    private static boolean finie(SharedPreferences p) { long f = p.getLong("fin", 0); return f > 0 && System.currentTimeMillis() >= f; }

    /** Enregistre ce que l'app web a dans sa mémoire locale. */
    static void recopier(Context c, JSONObject o) {
        if (o.optString("jeton").isEmpty()) return;
        SharedPreferences.Editor e = prefs(c).edit();
        for (String k : new String[]{"jeton", "chat", "site", "role", "nom"}) e.putString(k, o.optString(k));
        e.putBoolean("verre", o.optBoolean("verre", true)).putLong("fin", o.optLong("fin")).putString("acquis", o.optString("acquis")).apply();
    }

    static synchronized void marquerVus(Context c, List<Camion> l) {
        Set<String> s = new HashSet<>(prefs(c).getStringSet("vus", new HashSet<>()));
        Set<String> d = aDire(c);
        for (Camion x : l) { s.add(x.cle); d.add(x.cle); }
        prefs(c).edit().putStringSet("vus", s).putStringSet("aDire", d).apply();
    }

    /** VU donnés sur ce téléphone, pas encore inscrits dans la liste partagée. */
    static synchronized Set<String> aDire(Context c) { return new HashSet<>(prefs(c).getStringSet("aDire", new HashSet<>())); }
    static synchronized void dits(Context c, Set<String> faits) {
        Set<String> d = aDire(c); d.removeAll(faits);
        prefs(c).edit().putStringSet("aDire", d).apply();
    }

    /** Message épinglé du bot, ou null si la liste est illisible. */
    static JSONObject epingle(Context c, JSONObject chat) {
        JSONObject m = chat.optJSONObject("pinned_message"), de = m == null ? null : m.optJSONObject("from");
        String bot = prefs(c).getString("jeton", "").split(":")[0];
        return de != null && String.valueOf(de.optLong("id")).equals(bot) && m.optString("text").startsWith(TITRE) ? m : null;
    }

    /** Inscrit « VU PRÉNOM » sur les lignes concernées. Le premier VU est gardé. Même format que commun.js. */
    static String avecVu(String texte, Set<String> cles, String nom) {
        String[] l = texte.split("\\r?\\n");
        for (int i = 1; i < l.length; i++) {
            String[] x = l[i].split(" \\| ");
            if (x.length < 4 || x.length > 6 || !cles.contains(x[0] + "|" + x[1] + "|" + x[2] + "|" + x[3])) continue;
            if (x.length > 4 && x[4].matches("\\d+ balles")) continue;
            StringBuilder s = new StringBuilder(l[i]);
            for (int n = x.length; n < 6; n++) s.append(" | -");
            l[i] = s.append(" | VU ").append(nom.isEmpty() ? "OUI" : nom).toString();
        }
        return String.join("\n", l);
    }

    /** Camions du site, pas encore chargés ni vus, d'après le message épinglé. Null si la liste est illisible. */
    static List<Camion> aVoir(Context c, JSONObject chat) {
        SharedPreferences p = prefs(c);
        JSONObject m = epingle(c, chat);
        if (m == null) return null;
        String texte = m.optString("text");
        Set<String> connus = new HashSet<>(p.getStringSet("vus", new HashSet<>()));
        try {
            JSONArray a = new JSONArray(p.getString("acquis", ""));
            for (int i = 0; i < a.length(); i++) connus.add(a.getString(i));
        } catch (Exception ignore) { }
        List<Camion> r = new ArrayList<>();
        String[] lignes = texte.split("\\r?\\n");
        for (int i = 1; i < lignes.length; i++) {
            String[] x = lignes[i].split(" \\| ");
            if (x.length < 4 || !x[0].equals(p.getString("site", ""))) continue;
            if (x.length > 4 && x[4].matches("\\d+ balles") || x.length > 6 && x[6].startsWith("VU ")) continue;
            // Le verre ne sonne que chez les agents désignés côté exploitation
            if (x[2].equals("Verre") && !p.getBoolean("verre", true)) continue;
            String cle = x[0] + "|" + x[1] + "|" + x[2] + "|" + x[3];
            if (connus.contains(cle)) continue;
            String prevu = x.length > 5 && x[5].matches("\\d+ .*") ? " - " + x[5].replaceAll("\\D", "") + " balles" : "";
            r.add(new Camion(cle, x[1], x[2] + prevu));
        }
        return r;
    }
}
