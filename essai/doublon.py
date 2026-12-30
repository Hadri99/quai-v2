# Vraie page dans la vraie application : combien de cycles de sonnerie joue la page, à l'écran puis derrière l'alerte en veille ?
import json,sys,time,subprocess as S,urllib.request,websocket
P='fr.cprrecyclage.quai'
adb=lambda *a:S.run(['adb',*a],capture_output=True,text=True,timeout=60).stdout.strip()
def js(c):
    t=[x for x in json.load(urllib.request.urlopen('http://127.0.0.1:9222/json',timeout=10)) if 'quai-v2' in x['url']][0]
    w=websocket.create_connection(t['webSocketDebuggerUrl'],timeout=30,suppress_origin=True)
    w.send(json.dumps({'id':1,'method':'Runtime.evaluate','params':{'expression':c,'awaitPromise':True,'returnByValue':True}}))
    while 1:
        r=json.loads(w.recv())
        if r.get('id')==1: w.close();return r['result'].get('result',{}).get('value',r)
alarme=lambda:len([l for l in adb('shell','dumpsys','audio').split('\n') if 'AudioPlaybackConfiguration' in l and 'state:started' in l and 'USAGE_ALARM' in l])
adb('forward','tcp:9222','localabstract:webview_devtools_remote_'+adb('shell','pidof',P))
def liste(t): open('liste.txt','w',encoding='utf8').write('CAMIONS À CHARGER\n'+t)
print('page',js('VERSION'),'| application reconnue',js('enAppli'),'| cachee',js('document.hidden'))
print('son pret',js("(async()=>{window.N=0;const a=carillon;carillon=()=>{N++;return a()};await activerSon();sonne=true;boucle();await attendre(4500);return sonPret()+', a l ecran : '+N+' cycles'})()"))
adb('shell','input','keyevent','SLEEP');time.sleep(3);liste('BRAILLE | DD-222-DD | Carton | 30/12 08:00');js('N=0');time.sleep(16)
print('derriere l alerte : page',js('N'),'cycle, alerte en veille',alarme(),'| cachee',js('document.hidden'),'| sonne demande',js('sonne'))
js("sonne=true;boucle()");time.sleep(5);print('relancee de force : page',js('N'),'cycle')
liste('(aucun)');time.sleep(13);print('camion retire : alerte',alarme())
# Ouvertures et mises en veille rapprochées pendant une alerte : rien ne doit rester sonner quand l'app est à l'écran
print('code retire :',adb('shell','locksettings','clear','--old','1234'));reste=0
haut=lambda:next((l.strip().split(' ')[-2:] for l in adb('shell','dumpsys','activity','activities').split('\n') if 'mResumedActivity' in l or 'topResumedActivity' in l),'')
verrou=lambda:[l.strip() for l in adb('shell','dumpsys','window').split('\n') if 'isKeyguardShowing' in l or 'mDreamingLockscreen' in l][:1]
adb('shell','input','keyevent','WAKEUP');adb('shell','wm','dismiss-keyguard');time.sleep(3);print('deverrouille',verrou())
for k in range(8):
    adb('shell','input','keyevent','HOME');liste(f'BRAILLE | EE-{k}{k}{k}-EE | Carton | 30/12 08:1{k}');time.sleep(8+k*.6);avant=alarme()
    adb('shell','am','start','-n',P+'/.MainActivity');time.sleep(5);n=alarme();reste+=n;print(k,'alerte avant',avant,'apres retour',n,'| page cachee',js('document.hidden'),haut(),verrou())
print('8 retours a l ecran : alertes restees',reste);js('sonne=false');liste('(aucun)');adb('shell','locksettings','set-pin','1234')
