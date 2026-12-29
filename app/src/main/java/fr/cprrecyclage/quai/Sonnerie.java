package fr.cprrecyclage.quai;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** Le même carillon que l'app web (3 notes montantes), en boucle, sur le volume « Alarme ». */
final class Sonnerie {
    private static final int HZ = 22050;
    private AudioTrack piste;
    private Vibrator vibreur;

    synchronized boolean active() { return vibreur != null; }

    synchronized void demarrer(Context c) {
        if (vibreur != null) return;
        vibreur = (Vibrator) c.getSystemService(Context.VIBRATOR_SERVICE);
        AudioAttributes alarme = new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        try { vibreur.vibrate(VibrationEffect.createWaveform(new long[]{0, 300, 150, 300, 150, 300, 2400}, 0), alarme); } catch (Exception ignore) { }
        try {
            short[] s = Etat.prefs(c).getString("site", "").equals("COUR") ? marimba() : carillon();
            piste = new AudioTrack.Builder().setAudioAttributes(alarme)
                    .setAudioFormat(new AudioFormat.Builder().setSampleRate(HZ).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                    .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(s.length * 2).build();
            piste.write(s, 0, s.length);
            piste.setLoopPoints(0, s.length, -1);
            piste.play();
        } catch (Exception ignore) { piste = null; }
    }

    synchronized void arreter() {
        if (vibreur != null) { vibreur.cancel(); vibreur = null; }
        if (piste != null) { try { piste.pause(); piste.release(); } catch (Exception ignore) { } piste = null; }
    }

    private static short[] carillon() {
        double[] f = {784, 988, 1319};
        double[] m = new double[(int) (HZ * 3.6)];
        for (int n = 0; n < 9; n++) {
            double debut = n / 3 + (n % 3) * .17, duree = n % 3 == 2 ? .5 : .16;
            for (int i = 0; i < duree * HZ; i++) {
                int k = (int) (debut * HZ) + i;
                double t = (double) i / HZ, env = Math.min(1, t / .015) * Math.pow(.001, t / duree);
                for (int h = 1; h <= 2; h++) m[k] += (h == 1 ? .8 : .35) * env * 2 / Math.PI * Math.asin(Math.sin(2 * Math.PI * f[n % 3] * h * t));
            }
        }
        short[] s = new short[m.length];
        for (int i = 0; i < m.length; i++) s[i] = (short) (Math.max(-1, Math.min(1, m[i] * 1.1)) * 32000);
        return s;
    }

    /** Marimba, pour le profil Cour seulement : quatre notes de bois qui montent, deux fois par cycle de 3,6 s. Adoucie par tanh, sans écrêtage. */
    private static short[] marimba() {
        double[] f = {523, 659, 784, 1047};
        double[][] h = {{1, 1, 1}, {4, .22, .35}, {10, .05, .15}};
        double[] m = new double[(int) (HZ * 3.6)];
        for (int n = 0; n < 8; n++) for (double[] p : h) {
            int debut = (int) ((n / 4 * 1.8 + n % 4 * .17) * HZ);
            double duree = .7 * p[2];
            for (int i = 0; i < duree * HZ && debut + i < m.length; i++) {
                double t = (double) i / HZ;
                m[debut + i] += p[1] * Math.min(1, t / .012) * Math.pow(.0001, t / duree) * Math.sin(2 * Math.PI * f[n % 4] * p[0] * t);
            }
        }
        short[] s = new short[m.length];
        for (int i = 0; i < m.length; i++) s[i] = (short) (Math.tanh(m[i] * 1.3) * 32000);
        return s;
    }
}
