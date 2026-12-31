#!/bin/bash
# Essai sur Android virtuel : téléphone en veille, un camion arrive, l'écran doit se réveiller
P=fr.cprrecyclage.quai; R=$PWD/resultats/android-${API:-34}; mkdir -p $R; cd essai
printf 'CAMIONS À CHARGER\n(aucun)' > liste.txt
python3 telegram.py >/dev/null 2>&1 & T=$!
dire(){ echo "$*" | tee -a $R/journal.txt; }
haut(){ adb shell dumpsys activity activities | grep -m1 -E "topResumedActivity|mResumedActivity" | grep -oE "$P/[.A-Za-z]+|[a-z.]+/[.A-Za-z]+" | head -1; }
reveil(){ adb shell dumpsys power | grep -m1 -oE "mWakefulness=[A-Za-z]+"; }
vibre(){ adb shell dumpsys audio > $R/audio.txt; (adb shell dumpsys vibrator_manager; adb shell dumpsys vibrator) > $R/vibreur.txt 2>&1; echo "$(grep -cE 'AudioPlaybackConfiguration.*state:started.*USAGE_ALARM' $R/audio.txt) piste, vibration $(grep -A3 mCurrentVibration $R/vibreur.txt | grep -cE 'status: running|mStatus=RUNNING|opPkg'  | sed 's/^[1-9].*/oui/;s/^0/non/')"; }
adb install -r -g ../sortie/quai-essai.apk >/dev/null && dire "installation ok, Android $(adb shell getprop ro.build.version.release)"
adb shell dumpsys deviceidle whitelist +$P >/dev/null
cat > quai.xml <<X
<?xml version='1.0' encoding='utf-8' standalone='yes' ?>
<map><string name="jeton">42:ESSAI</string><string name="chat">-1</string><string name="site">BRAILLE</string><string name="role">cariste</string><string name="nom">KARIM</string><boolean name="verre" value="false" /><string name="acquis">[]</string><string name="api">http://10.0.2.2:8080</string></map>
X
adb push quai.xml /data/local/tmp/ >/dev/null; adb shell "run-as $P mkdir -p shared_prefs; cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"
adb shell wm size 480x960; adb shell wm density 213; adb shell locksettings set-pin 1234 >/dev/null; for x in CAMERA POST_NOTIFICATIONS; do adb shell pm grant $P android.permission.$x 2>/dev/null; done
adb logcat -c; adb shell am start -W -n $P/.MainActivity | grep -E "Status|Total"; sleep 12
adb exec-out screencap -p > $R/1-app.png; dire "app ouverte : $(haut)"
pip install -q websocket-client --break-system-packages 2>/dev/null || pip install -q websocket-client; timeout 300 python3 doublon.py > $R/doublon.txt 2>&1; adb shell am force-stop $P; adb shell "cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"; adb shell input keyevent WAKEUP; timeout 20 adb shell am start -n $P/.MainActivity >/dev/null; sleep 8
adb shell input keyevent HOME; sleep 2; adb shell input keyevent SLEEP; sleep 14
dire "en veille : $(reveil), service : $(adb shell dumpsys activity services $P | grep -c isForeground=true)"
printf 'CAMIONS À CHARGER\nLUSSAC | ZZ-999-ZZ | Carton | 24/12 12:00\nBRAILLE | VR-222-RR | Verre | 24/12 11:30\nBRAILLE | BB-333-BB | Écrit couleur | 24/12 11:40 | 0 balles\nBRAILLE | VV-111-VV | Carton | 24/12 11:00 | 20 balles' > liste.txt; sleep 14
dire "autre site, deja charge, ou verre pour un autre agent : $(reveil) (doit rester en veille)"
printf 'CAMIONS À CHARGER\nLUSSAC | ZZ-999-ZZ | Carton | 24/12 12:00\nBRAILLE | AB-123-CD | Carton | 24/12 12:01 | - | 30 prévues' > liste.txt; sleep 16
dire "nouveau camion : $(reveil), ecran : $(haut), son : $(vibre)"
adb exec-out screencap -p > $R/2-alerte.png; cp $R/audio.txt $R/audio-alerte.txt; cp $R/vibreur.txt $R/vibreur-alerte.txt; sleep 12; dire "12 s plus tard : son $(vibre), ecran $(haut)"
adb shell uiautomator dump /sdcard/u.xml >/dev/null; B=$(adb shell cat /sdcard/u.xml | grep -oE 'text="VU"[^>]*bounds="\[[0-9,]+\]\[[0-9,]+\]"' | grep -oE '[0-9]+' | tail -4 | tr '\n' ' '); set -- $B
B="$((($1+$3)/2)) $((($2+$4)/2))"; adb shell input tap $B; sleep 6; dire "liste partagee apres VU : $(tail -1 liste.txt)";  dire "apres VU : son $(vibre), ecran $(haut), verrouille : $(adb shell dumpsys window | grep -m1 -oE "mDreamingLockscreen=[a-z]+|isKeyguardShowing=[a-z]+")"; adb exec-out screencap -p > $R/3-apres-vu.png
adb shell input keyevent HOME; sleep 1; adb shell input keyevent SLEEP; sleep 26; dire "20 s apres VU : $(reveil) (ne doit pas resonner)"
printf 'CAMIONS À CHARGER\nBRAILLE | EF-456-GH | Plastique | 24/12 12:05' > liste.txt; sleep 16; dire "2e camion : $(reveil), ecran $(haut), son $(vibre)"
printf 'CAMIONS À CHARGER\nBRAILLE | EF-456-GH | Plastique | 24/12 12:05 | - | - | VU ALI' > liste.txt; sleep 14; dire "VU par un collegue : son $(vibre), ecran $(haut)"
printf 'CAMIONS À CHARGER\n(aucun)' > liste.txt; sleep 14; dire "camion retire : son $(vibre), ecran $(haut)"
# Déconnexion de 20 h : session qui finit pendant la veille, puis nouveau camion
adb shell am force-stop $P; sed "s#</map>#<long name=\"fin\" value=\"$(( ($(adb shell date +%s | tr -d '\r')+60)*1000 ))\" /></map>#" quai.xml > fin.xml; adb push fin.xml /data/local/tmp/quai.xml >/dev/null; adb shell "cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"
adb shell am start -W -n $P/.MainActivity >/dev/null; sleep 8; adb shell input keyevent HOME; sleep 2; adb shell input keyevent SLEEP; sleep 8; dire "avant la fin : service $(adb shell dumpsys activity services $P | grep -c isForeground=true)"
sleep 60; dire "apres la fin : service $(adb shell dumpsys activity services $P | grep -c isForeground=true)"; printf 'CAMIONS À CHARGER\nBRAILLE | GH-789-IJ | Carton | 24/12 20:30' > liste.txt; sleep 16; dire "camion apres la fin : $(reveil) (doit rester en veille)"
# Mécanicien : verre d'un autre site, seul le verre le réveille, son VU est noté à part
adb shell am force-stop $P; printf 'CAMIONS À CHARGER\nBRAILLE | AA-111-AA | Carton | 28/12 10:00' > liste.txt; sed 's#<string name="site">BRAILLE#<string name="site">LUSSAC#;s#</map>#<boolean name="meca" value="true" /></map>#' quai.xml > meca.xml; adb push meca.xml /data/local/tmp/quai.xml >/dev/null; adb shell "cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"
adb shell input keyevent WAKEUP; sleep 1; timeout 20 adb shell am start -n $P/.MainActivity >/dev/null; sleep 8; adb shell input keyevent HOME; sleep 2; adb shell input keyevent SLEEP; sleep 14; dire "mecanicien, carton : $(reveil) (doit rester en veille)"
printf 'CAMIONS À CHARGER\nBRAILLE | VR-222-RR | Verre | 28/12 10:05' > liste.txt; sleep 16; dire "mecanicien, verre : $(reveil), ecran $(haut), son $(vibre)"; adb exec-out screencap -p > $R/5-coquilles.png
adb shell input tap $B; sleep 6; dire "liste apres VU : $(tail -1 liste.txt), son $(vibre)"
# Agent « Verre » connecté à LUSSAC : le carton de BRAILLE ne sonne pas, le verre de BRAILLE sonne
adb shell am force-stop $P; printf 'CAMIONS À CHARGER\nBRAILLE | AA-111-AA | Carton | 28/12 10:00' > liste.txt; sed 's#<string name="site">BRAILLE#<string name="site">LUSSAC#;s#name="verre" value="false"#name="verre" value="true"#;s#</map>#<boolean name="partout" value="true" /></map>#' quai.xml > verre.xml; adb push verre.xml /data/local/tmp/quai.xml >/dev/null; adb shell "cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"
adb shell input keyevent WAKEUP; sleep 1; timeout 20 adb shell am start -n $P/.MainActivity >/dev/null; sleep 8; adb shell input keyevent HOME; sleep 2; adb shell input keyevent SLEEP; sleep 14; dire "verre a LUSSAC, carton BRAILLE : $(reveil) (doit rester en veille)"
printf 'CAMIONS À CHARGER\nBRAILLE | VS-444-SS | Verre | 28/12 10:15' > liste.txt; sleep 16; dire "verre a LUSSAC, verre BRAILLE : $(reveil), ecran $(haut), son $(vibre)"; adb shell input tap $B; sleep 6; dire "liste apres VU : $(tail -1 liste.txt)"
# Brochure : BRAILLE sans être désigné ne sonne pas ; désigné et connecté à LUSSAC, sonne
profil(){ adb shell am force-stop $P; printf 'CAMIONS À CHARGER\nLUSSAC | AA-111-AA | Verre | 31/12 10:00' > liste.txt; adb push $1 /data/local/tmp/quai.xml >/dev/null; adb shell "cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"; adb shell input keyevent WAKEUP; sleep 1; timeout 20 adb shell am start -n $P/.MainActivity >/dev/null; sleep 8; adb shell input keyevent HOME; sleep 2; adb shell input keyevent SLEEP; sleep 14; printf 'CAMIONS À CHARGER\nBRAILLE | BR-555-CH | Brochure | 31/12 10:05' > liste.txt; sleep 16; }
sed 's#</map>#<boolean name="brochure" value="false" /></map>#' quai.xml > br1.xml; profil br1.xml; dire "brochure, BRAILLE non designe : $(reveil) (doit rester en veille)"
sed 's#<string name="site">BRAILLE#<string name="site">LUSSAC#;s#</map>#<boolean name="brochure" value="true" /><boolean name="brochurePartout" value="true" /></map>#' quai.xml > br2.xml; profil br2.xml; dire "brochure, designe a LUSSAC : $(reveil), ecran $(haut), son $(vibre)"; adb shell input tap $B; sleep 6; dire "liste apres VU : $(tail -1 liste.txt)"
# Chauffeur de la cour : un camion ne sonne pas, une demande sonne avec son propre titre
adb shell am force-stop $P; printf 'CAMIONS À CHARGER\nBRAILLE | AA-111-AA | Carton | 29/12 10:00' > liste.txt; sed 's#<string name="site">BRAILLE#<string name="site">COUR#' quai.xml > cour.xml; adb push cour.xml /data/local/tmp/quai.xml >/dev/null; adb shell "cat /data/local/tmp/quai.xml | run-as $P sh -c 'cat > shared_prefs/quai.xml'"
adb shell input keyevent WAKEUP; sleep 1; timeout 20 adb shell am start -n $P/.MainActivity >/dev/null; sleep 8; adb shell input keyevent HOME; sleep 2; adb shell input keyevent SLEEP; sleep 14; dire "cour, camion : $(reveil) (doit rester en veille)"
printf 'CAMIONS À CHARGER\nBRAILLE | AA-111-AA | Carton | 29/12 10:00\nCOUR | VIDAGE POLYSTYRÈNE | Cour | 29/12 10:05' > liste.txt; sleep 16; adb exec-out screencap -p > $R/6-cour.png; adb shell uiautomator dump /sdcard/u.xml >/dev/null; dire "cour, demande : $(reveil), ecran $(haut), son $(vibre), textes $(adb shell cat /sdcard/u.xml | grep -oE 'text="[^"]+"' | tr '\n' ' ')"; adb shell input tap $B; sleep 6; dire "liste apres VU : $(tail -1 liste.txt), son $(vibre)"
adb shell input keyevent WAKEUP; timeout 20 adb shell locksettings clear --old 1234 >/dev/null; timeout 10 adb shell wm dismiss-keyguard; adb shell input keyevent HOME; sleep 2; adb shell input swipe 240 800 240 200 200; sleep 3; adb exec-out screencap -p > $R/4-applis.png
adb logcat -d | grep -E "AndroidRuntime|FATAL" | head -40 > $R/erreurs.txt; dire "plantages : $(grep -c FATAL $R/erreurs.txt)"
kill $T; exit 0
