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
                && !p.getString("site", "").isEmpty() && "cariste".equals(p.getString("role", ""));
    }

    /** Enregistre ce que l'app web a dans sa mémoire locale. */
    static void recopier(Context c, JSONObject o) {
        if (o.optString("jeton").isEmpty()) return;
        SharedPreferences.Editor e = prefs(c).edit();
        for (String k : new String[]{"jeton", "chat", "site", "role"}) e.putString(k, o.optString(k));
        e.putString("acquis", o.optString("acquis")).apply();
    }

    static synchronized void marquerVus(Context c, List<Camion> l) {
        Set<String> s = new HashSet<>(prefs(c).getStringSet("vus", new HashSet<>()));
        for (Camion x : l) s.add(x.cle);
        prefs(c).edit().putStringSet("vus", s).apply();
    }

    /** Camions du site, pas encore chargés ni vus, d'après le message épinglé. Null si la liste est illisible. */
    static List<Camion> aVoir(Context c, JSONObject chat) {
        SharedPreferences p = prefs(c);
        JSONObject m = chat.optJSONObject("pinned_message");
        if (m == null) return null;
        JSONObject de = m.optJSONObject("from");
        String texte = m.optString("text"), bot = p.getString("jeton", "").split(":")[0];
        if (de == null || !String.valueOf(de.optLong("id")).equals(bot) || !texte.startsWith(TITRE)) return null;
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
            if (x.length > 4 && x[4].matches("\\d+ balles")) continue;
            String cle = x[0] + "|" + x[1] + "|" + x[2] + "|" + x[3];
            if (connus.contains(cle)) continue;
            String prevu = x.length > 5 ? " - " + x[5].replaceAll("\\D", "") + " balles" : "";
            r.add(new Camion(cle, x[1], x[2] + prevu));
        }
        return r;
    }
}
