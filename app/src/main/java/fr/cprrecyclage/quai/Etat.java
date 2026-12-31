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
        e.putBoolean("meca", o.optBoolean("meca")).putBoolean("partout", o.optBoolean("partout")).putBoolean("verre", o.optBoolean("verre", true)).putBoolean("brochure", o.optBoolean("brochure", true)).putBoolean("brochurePartout", o.optBoolean("brochurePartout")).putLong("fin", o.optLong("fin")).putString("acquis", o.optString("acquis")).apply();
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

    /** Mécanicien : prévenu pour les coquilles des camions de verre, quel que soit son site. Ses clés sont préfixées COQ~. */
    static boolean cour(Camion c) { return c.cle.startsWith("COUR|"); }

    /** Titre de l'alerte. Les demandes de la cour ne sont pas des camions. */
    static String titre(Context c, List<Camion> l) {
        if (meca(c)) return "INSTALLATION COQUILLES";
        int n = l.size();
        if (n > 0 && cour(l.get(n - 1))) return n > 1 ? n + " NOUVELLES DEMANDES" : "NOUVELLE DEMANDE";
        return n > 1 ? n + " NOUVEAUX CAMIONS" : "NOUVEAU CAMION";
    }

    static boolean meca(Context c) { return prefs(c).getBoolean("meca", false); }

    /** Inscrit « VU PRÉNOM » (champ 7) ou « COQ HEURE PRÉNOM » (champ 9). Le premier est gardé. Même format que commun.js. */
    static String avecVu(String texte, Set<String> cles, String nom) {
        String qui = nom.isEmpty() ? "OUI" : nom, heure = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.FRANCE).format(new java.util.Date());
        String[] l = texte.split("\\r?\\n");
        for (int i = 1; i < l.length; i++) {
            List<String> x = new ArrayList<>(java.util.Arrays.asList(l[i].split(" \\| ")));
            if (x.size() < 4) continue;
            String cle = x.get(0) + "|" + x.get(1) + "|" + x.get(2) + "|" + x.get(3);
            if (x.size() > 4 && x.get(4).matches("\\d+ balles")) continue;
            boolean change = false;
            if (cles.contains(cle)) change = poser(x, 6, "VU ", qui);
            if (cles.contains("COQ~" + cle)) change |= poser(x, 8, "COQ ", heure + " " + qui);
            if (change) l[i] = String.join(" | ", x);
        }
        return String.join("\n", l);
    }

    private static boolean poser(List<String> x, int n, String mot, String valeur) {
        if (x.size() > n && x.get(n).startsWith(mot)) return false;
        while (x.size() <= n) x.add("-");
        x.set(n, mot + valeur);
        return true;
    }

    /** Camions du site, pas encore chargés ni vus, d'après le message épinglé. Null si la liste est illisible. */
    static List<Camion> aVoir(Context c, JSONObject chat) {
        SharedPreferences p = prefs(c);
        JSONObject m = epingle(c, chat);
        if (m == null) return null;
        String texte = m.optString("text");
        boolean meca = meca(c);
        String site = p.getString("site", "");
        Set<String> connus = new HashSet<>();
        for (String v : p.getStringSet("vus", new HashSet<>())) if (v.startsWith("COQ~") == meca) connus.add(meca ? v.substring(4) : v);
        try {
            JSONArray a = new JSONArray(p.getString("acquis", ""));
            for (int i = 0; i < a.length(); i++) connus.add(a.getString(i));
        } catch (Exception ignore) { }
        List<Camion> r = new ArrayList<>();
        String[] lignes = texte.split("\\r?\\n");
        for (int i = 1; i < lignes.length; i++) {
            String[] x = lignes[i].split(" \\| ");
            if (x.length < 4 || !meca && !x[0].equals(site) && !(x[2].equals("Verre") && p.getBoolean("partout", false)) && !(x[2].equals("Brochure") && p.getBoolean("brochurePartout", false))) continue;
            if (x.length > 4 && x[4].matches("\\d+ balles") || !meca && x.length > 6 && x[6].startsWith("VU ")) continue;
            if (meca && (!x[2].equals("Verre") || x.length > 8 && x[8].startsWith("COQ "))) continue;
            // Le verre ne sonne que chez les agents désignés côté exploitation
            if (!meca && x[2].equals("Verre") && !p.getBoolean("verre", true)) continue;
            if (!meca && x[2].equals("Brochure") && !p.getBoolean("brochure", true)) continue;
            String cle = x[0] + "|" + x[1] + "|" + x[2] + "|" + x[3];
            if (connus.contains(cle)) continue;
            String prevu = x.length > 5 && x[5].matches("\\d+ .*") ? " - " + x[5].replaceAll("\\D", "") + " balles" : "";
            r.add(meca ? new Camion("COQ~" + cle, x[1], "Verre - " + x[0]) : new Camion(cle, x[1], (x[2].equals("Cour") ? x[1].equals("CLIENT CPR") ? "Venir au bureau" : "" : x[2]) + (x[0].equals(site) ? "" : " - " + x[0]) + prevu));
        }
        return r;
    }
}
