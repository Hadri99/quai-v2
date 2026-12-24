package fr.cprrecyclage.quai;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Reprend la surveillance après un redémarrage du téléphone ou une mise à jour. */
public class DemarrageReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if ((Intent.ACTION_BOOT_COMPLETED.equals(a) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) && Etat.configure(c)) VeilleService.lancer(c, null);
    }
}
