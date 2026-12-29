package fr.cprrecyclage.quai;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.lang.ref.WeakReference;
import java.util.List;

/** Écran jaune qui s'affiche par-dessus la veille, jusqu'à VU. */
public class AlerteActivity extends Activity {
    private static WeakReference<AlerteActivity> ouverte = new WeakReference<>(null);
    private TextView titre, immat, detail;
    private ValueAnimator flash;

    static void actualiser() { AlerteActivity a = ouverte.get(); if (a != null) a.runOnUiThread(a::remplir); }

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        WindowManager.LayoutParams w = getWindow().getAttributes(); w.screenBrightness = 1f; getWindow().setAttributes(w);
        int d = (int) getResources().getDisplayMetrics().density;
        LinearLayout v = new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL); v.setGravity(Gravity.CENTER); v.setPadding(20 * d, 20 * d, 20 * d, 20 * d);
        titre = texte(26); immat = texte(52); detail = texte(26);
        v.addView(titre); v.addView(immat); v.addView(detail);
        Button vu = new Button(this);
        vu.setText("VU"); vu.setTextSize(56); vu.setTypeface(Typeface.DEFAULT_BOLD); vu.setTextColor(Color.WHITE);
        android.graphics.drawable.GradientDrawable f = new android.graphics.drawable.GradientDrawable(); f.setColor(0xff137a3a); f.setCornerRadius(16 * d); vu.setBackground(f);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 180 * d); p.topMargin = 40 * d;
        v.addView(vu, p);
        vu.setOnClickListener(x -> {
            VeilleService.lancer(this, VeilleService.VU);
            if (!getSystemService(KeyguardManager.class).isKeyguardLocked()) startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            finishAndRemoveTask();
        });
        setContentView(v);
        // Une pulsation par seconde pendant 3 s, puis toutes les 2 s : visible sans être stressant
        flash = ValueAnimator.ofArgb(0xffffd24a, 0xfffff3cf, 0xffffd24a);
        flash.setDuration(1000); flash.setRepeatCount(ValueAnimator.INFINITE);
        flash.addUpdateListener(a -> v.setBackgroundColor((int) a.getAnimatedValue()));
        v.setBackgroundColor(0xffffd24a); flash.start();
        v.postDelayed(() -> flash.setDuration(2000), 3000);
        ouverte = new WeakReference<>(this);
        remplir();
    }

    private TextView texte(int taille) {
        TextView t = new TextView(this);
        t.setTextSize(taille); t.setTextColor(0xff101418); t.setTypeface(Typeface.DEFAULT_BOLD); t.setGravity(Gravity.CENTER);
        return t;
    }

    private void remplir() {
        List<Etat.Camion> l = VeilleService.enCours;
        if (l.isEmpty()) { finishAndRemoveTask(); return; }
        Etat.Camion c = l.get(l.size() - 1);
        titre.setText(Etat.titre(this, l));
        // Libellés de la cour plus longs qu'une plaque : texte réduit pour garder VU à l'écran
        int n = c.immat.length(); immat.setTextSize(!Etat.cour(c) || n <= 11 ? 52 : n <= 24 ? 36 : 26);
        immat.setText(c.immat); detail.setText(c.detail);
    }

    @Override public void onBackPressed() { /* Seul VU arrête l'alerte */ }

    @Override protected void onDestroy() { if (flash != null) flash.cancel(); if (ouverte.get() == this) ouverte.clear(); super.onDestroy(); }
}
