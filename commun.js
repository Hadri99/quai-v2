// Partagé par l'app caristes (index.html) et la page exploitation (exploitation.html)
const $=id=>document.getElementById(id), API='https://api.telegram.org/bot', SITES=['BRAILLE','LUSSAC'], MATIERES=['Carton','Plastique'], TITRE='CAMIONS À CHARGER';
const lire=k=>{try{return localStorage.getItem(k)||''}catch{return''}}, ecrire=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const attendre=ms=>new Promise(r=>setTimeout(r,ms));
let jeton=lire('jeton'), chat=lire('chat');
// Appel Telegram ; gère l'attente imposée et le changement d'identifiant du groupe
async function tg(methode,champs={},{cle=jeton,delai=240000}={}){
 for(let essai=0;essai<4;essai++){
  const f=Object.values(champs).some(Array.isArray)?new FormData():new URLSearchParams();for(const[k,v]of Object.entries(champs))Array.isArray(v)?f.append(k,...v):f.append(k,v);
  if(!('chat_id'in champs)&&methode!=='getUpdates')f.append('chat_id',chat);
  const a=new AbortController(),m=setTimeout(()=>a.abort(),delai);let j;
  try{j=await(await fetch(`${API}${encodeURIComponent(cle)}/${methode}`,{method:'POST',body:f,signal:a.signal})).json()}finally{clearTimeout(m)}
  const q=j.parameters||{};
  if(j.ok)return j;
  if(q.migrate_to_chat_id&&!('chat_id'in champs)){chat=String(q.migrate_to_chat_id);ecrire('chat',chat)}
  else if(j.error_code===429&&q.retry_after<=60)await attendre(q.retry_after*1000+500);
  else return j}
 return{ok:false,description:'Telegram occupé, réessayez'}}
// La liste des camions est un message du bot, épinglé dans le groupe : aucune base de données
const enTexte=l=>TITRE+'\n'+(l.length?l.map(c=>[c.site,c.immat,c.matiere,c.heure,...(c.balles||c.prevu?[c.balles?c.balles+' balles':'-']:[]),...(c.prevu?[c.prevu+' prévues']:[])].join(' | ')).join('\n'):'(aucun)');
const enListe=t=>t.split(/\r?\n/).slice(1).map(x=>x.split(' | ')).filter(x=>x.length>=4&&SITES.includes(x[0])).map(([site,immat,matiere,heure,b,p])=>({site,immat,matiere,heure,balles:parseInt(b)||0,prevu:parseInt(p)||0}));
const cleCamion=c=>[c.site,c.immat,c.matiere,c.heure].join('|');
async function lireListe(){
 for(let i=0;i<2;i++){const avant=chat,j=await tg('getChat',{},{delai:15000});
  if(!j.ok)throw Error(j.error_code===401||j.error_code===404?'cle':'groupe');
  const p=j.result.pinned_message;
  if(p&&p.from&&String(p.from.id)===jeton.split(':')[0]&&(p.text||'').startsWith(TITRE))return{id:p.message_id,liste:enListe(p.text)};
  if(j.result.type==='group')await tg('sendChatAction',{action:'typing'},{delai:15000});
  if(chat===avant)break}
 return{id:0,liste:null}}
// Modifie la liste partagée. f doit donner le même résultat si on la rejoue : on relit après écriture,
// et on recommence si un autre appareil a écrit au même moment.
async function modifierListe(f,secours){
 for(let i=0;i<6;i++){const r=await lireListe();
  if(!r.liste&&!secours)throw Error('Liste des camions introuvable');
  const l=f(r.liste||secours),texte=enTexte(l);
  if(r.liste&&enTexte(r.liste)===texte)return l;
  if(texte.length>4000)throw Error('Liste pleine : retirez des camions chargés');
  let ecrit=false;
  if(r.id){const j=await tg('editMessageText',{message_id:r.id,text:texte});ecrit=j.ok&&i<4}
  if(!ecrit){if(!secours)throw Error('Refus de Telegram');
   const n=await tg('sendMessage',{text:texte,disable_notification:'true'});if(!n.ok)throw Error('Refus de Telegram : vérifiez le groupe');
   const p=await tg('pinChatMessage',{message_id:n.result.message_id,disable_notification:'true'});
   if(!p.ok){await tg('deleteMessage',{message_id:n.result.message_id});throw Error('Nommez le bot administrateur du groupe, avec le droit « Épingler des messages »')}
   if(r.id)await tg('unpinChatMessage',{message_id:r.id})}
  await attendre(700+Math.random()*600)}
 throw Error(secours?'Liste non visible : désépinglez les autres messages du groupe':'Liste occupée, réessayez')}
// --- Première configuration : clé collée, ou lien du QR code
let trouve=null;
const question=g=>{trouve=g;$('alerte').textContent=`Utiliser le groupe « ${g.title} » ?`;$('valider').textContent='OUI, CE GROUPE'};
function demanderCle(t=''){$('debut').hidden=false;$('code').value='';$('alerte').textContent=t;$('valider').textContent='OK';trouve=null}
function configurer(suite){
 $('code').oninput=()=>{trouve=null;$('valider').textContent='OK'};
 $('debut').onsubmit=async e=>{e.preventDefault();const v=$('code').value.trim();
  if(!v){$('alerte').textContent='Collez la clé du bot';return}
  if(trouve){jeton=v;chat=String(trouve.id);ecrire('jeton',jeton);ecrire('chat',chat);trouve=null;$('debut').hidden=true;return suite()}
  $('valider').disabled=true;$('alerte').textContent='Recherche du groupe…';
  try{const j=await tg('getUpdates',{},{cle:v,delai:20000});
   if(!j.ok){$('alerte').textContent='Clé refusée par Telegram';return}
   const g=j.result.map(u=>(u.message||u.my_chat_member||{}).chat).filter(c=>c&&c.type!=='private').pop();
   g?question(g):$('alerte').textContent='Groupe introuvable : écrivez /start dans le groupe, puis OK'
  }catch{$('alerte').textContent='Pas de réseau'}finally{$('valider').disabled=false}};
 const h=new URLSearchParams(location.hash.slice(1)),k=h.get('cle'),c=h.get('chat');
 if(k&&c){history.replaceState(null,'',location.pathname);
  if(k!==jeton||c!==chat){demanderCle('Vérification…');$('code').value=k;
   tg('getChat',{chat_id:c},{cle:k,delai:20000}).then(j=>j.ok?question(j.result):$('alerte').textContent='QR code périmé').catch(()=>$('alerte').textContent='Pas de réseau, rescannez le QR code');return}}
 if(jeton&&chat){$('debut').hidden=true;suite()}else demanderCle()}
// --- Mise à jour : cherche une nouvelle version toutes les 5 min, puis appelle f. VERSION = numéro de sw.js
const VERSION='v13';
function surveillerVersion(f){if(!('serviceWorker'in navigator))return;const avant=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.register('sw.js').then(r=>{const m=()=>r.update().catch(()=>{});setInterval(m,300000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)m()})}).catch(()=>{});
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(avant)f()})}
