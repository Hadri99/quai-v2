// Partagé par l'app caristes (index.html) et la page exploitation (exploitation.html)
const $=id=>document.getElementById(id), API='https://api.telegram.org/bot', SITES=['BRAILLE','LUSSAC'], MATIERES=['Carton','Écrit couleur','Bouquin','Brochure','Rognure','Film plastique','Bois B','Verre'], TITRE='CAMIONS À CHARGER';
const lire=k=>{try{return localStorage.getItem(k)||''}catch{return''}}, ecrire=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
const attendre=ms=>new Promise(r=>setTimeout(r,ms));
let jeton=lire('jeton'), chat=lire('chat');
// Appel Telegram ; gère l'attente imposée et le changement d'identifiant du groupe
async function tg(methode,champs={},{cle=jeton,delai=0}={}){
 // Délai selon le poids : 30 s pour une demande, davantage pour des photos (réseau d'au moins 50 ko/s)
 if(!delai)delai=Math.min(300000,30000+Object.values(champs).reduce((n,v)=>n+(Array.isArray(v)&&v[0].size||0),0)/50);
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
// Matières à site imposé, matières sans nombre de balles (les photos suffisent), et verre : visible des seuls agents désignés
const SITE_IMPOSE={'Écrit couleur':'BRAILLE','Brochure':'BRAILLE','Rognure':'BRAILLE','Bouquin':'LUSSAC','Bois B':'LUSSAC','Verre':'BRAILLE'}, sansPhoto=m=>m==='Verre'||m==='Brochure', sansBalles=m=>m==='Bois B'||sansPhoto(m);
// Camion chargé : « N balles » est inscrit dans la liste, « 0 balles » pour une matière qui n'en a pas
const charge=c=>!!(c.fait||c.balles);
// Demandes de la cour : lignes de la même liste, site « COUR ». Le libellé prend la place de l'immatriculation ; pour « Mine », c'est la plaque.
const COUR='COUR',MINE='Mine',COURSES=['Vidage BOM','Vidage Lussac','Vidage Braille','Vidage bouquin','Vidage polystyrène','Vidage bois','Vidage plastique dur','Vidage benne bouteille','Retrait benne ferraille','Client CPR'],DEPOSER='Déposer benne',LETTRE='Vidage lettre',LIBRE='Texte libre';
// Toujours en tête du planning, dans cet ordre, et ajoutées seules chaque jour ouvré
const BASES_COUR=['VIDAGE BOM','VIDAGE LUSSAC','VIDAGE BRAILLE'], estBase=c=>BASES_COUR.includes(c.immat);
// Familles, une couleur chacune (commun.css) : chaque jour et vidage = bleu, dépose = vert clair, retrait = rouge, autre = violet. Le vert foncé reste réservé à « fait ».
const familleCour=c=>estBase(c)?'fixe':c.matiere===MINE?'autre':c.immat==='DÉPOSER BENNE'?'depose':c.immat==='RETRAIT BENNE FERRAILLE'?'retrait':c.immat.startsWith('VIDAGE LETTRE ')||COURSES.some(x=>x.startsWith('Vidage')&&x.toUpperCase()===c.immat)?'vidage':'autre';
// La 3e colonne porte la précision affichée sous la demande (« Cour » : aucune)
const matiereCour=immat=>immat==='CLIENT CPR'?'Venir au bureau':'Cour', noteCour=c=>c.matiere===MINE?'':c.matiere==='Cour'?(c.immat==='CLIENT CPR'?'Venir au bureau':''):c.matiere;
const nomCour=c=>(c.matiere===MINE?'MINE · ':'')+c.immat, memeCour=(a,b)=>a.immat===b.immat&&a.matiere===b.matiere;
const jourIso=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`, jourCourt=iso=>iso.slice(8)+'/'+iso.slice(5,7), ouvre=d=>d.getDay()%6!==0;
function prochainJour(){const d=new Date();d.setHours(12,0,0,0);do d.setDate(d.getDate()+1);while(!ouvre(d));return jourIso(d)}
const quandCour=c=>{const j=c.heure.slice(0,5),h=c.heure.slice(6);return j!==jourCourt(jourIso())?'REPORTÉ du '+j:h==='00:00'?'Planning du jour':'Demandé à '+h};
// Les trois premières d'abord, le reste garde son ordre
const enTete=l=>[...BASES_COUR.flatMap(b=>l.filter(c=>c.immat===b)),...l.filter(c=>!estBase(c))];
const rangerCour=l=>[...l.filter(c=>c.site!==COUR),...enTete(l.filter(c=>c.site===COUR))];
// Applique un nouvel ordre : seules les lignes citées changent de place entre elles
function reordonner(l,cle,ordre){const o=ordre.map(k=>l.find(c=>cle(c)===k)).filter(Boolean);let n=0;return l.map(c=>ordre.includes(cle(c))?o[n++]:c)}
// Planning du prochain jour ouvré, à part de la liste partagée : il ne sonne pas le soir. « fait » : dernier jour déjà versé dans la liste.
const PLANNING=()=>({scope:JSON.stringify({type:'chat_administrators',chat_id:chat}),language_code:'eo'});
async function lirePlan(){const j=await tg('getMyCommands',PLANNING(),{delai:15000});if(!j.ok)throw Error('Refus de Telegram');const p={fait:'',prevu:'',lignes:[],hist:[]};
 for(const{command:c,description:d}of j.result){if(c==='jour'){const[a,b]=d.split(' ');p.fait=a==='-'?'':a;p.prevu=b==='-'?'':b}else if(/^l\d+$/.test(c)){const[immat,matiere,note='']=d.split(' | ');if(matiere)p.lignes.push({immat,matiere,note})}else if(/^h\d+$/.test(c)){const i=d.indexOf(' | '),[x]=enListe('\n'+d.slice(i+3));if(i>0&&x)p.hist.push({quand:d.slice(0,i),c:x})}}return p}
// Chargements retirés le jour même (affichés grisés à l'exploitation), rangés avec le planning : « jj/mm hh:mm | ligne de la liste »
const histTexte=h=>`${h.quand} | ${enTexte([h.c]).split('\n')[1]}`.slice(0,250), histDuJour=l=>(l||[]).filter(h=>h.quand.slice(0,5)===jourCourt(jourIso()));
async function noterRetrait(c){const h={quand:jourCourt(jourIso())+' '+new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}),c};return modifierPlan(p=>p.hist.some(x=>cleCamion(x.c)===cleCamion(c)&&x.quand.slice(0,5)===h.quand.slice(0,5))?p:{...p,hist:[...histDuJour(p.hist),h].slice(-35)})}
const planTexte=p=>JSON.stringify([p.fait||'',p.prevu||'',p.prevu?p.lignes.map(c=>[c.immat,c.matiere,c.note||'']):[],(p.hist||[]).map(histTexte)]);
async function modifierPlan(f){for(let i=0;i<6;i++){const a=await lirePlan();let n=f(a);if(planTexte(a)===planTexte(n))return n;if(n.lignes.length>60)throw Error('Planning plein');
  // Trop de texte pour Telegram : l'historique le plus ancien cède la place, jamais le planning
  for(;;){const j=await tg('setMyCommands',{...PLANNING(),commands:JSON.stringify([{command:'jour',description:`${n.fait||'-'} ${n.prevu||'-'}`},...(n.prevu?n.lignes:[]).map((c,k)=>({command:'l'+(k+1),description:`${c.immat} | ${c.matiere}${c.note?' | '+c.note:''}`.slice(0,250)})),...(n.hist||[]).map((h,k)=>({command:'h'+(k+1),description:histTexte(h)}))])},{delai:20000});
   if(j.ok)break;if(!/too.?much/i.test(j.description||'')||!(n.hist||[]).length)throw Error('Refus de Telegram');n={...n,hist:n.hist.slice(Math.ceil(n.hist.length/4))}}
  await attendre(250+Math.random()*300);if(planTexte(await lirePlan())===planTexte(n))return n}throw Error('Planning modifié ailleurs, réessayez')}
const planDe=(p,jour)=>jour&&p.prevu===jour?p.lignes:BASES_COUR.map(immat=>({immat,matiere:'Cour'}));
// Premier appareil ouvert un jour ouvré (exploitation ou cour) : verse le planning dans la liste. Les demandes faites s'effacent, les autres sont reportées après les trois premières.
// Le résultat est le même si deux appareils le font ensemble.
async function ouvrirJourCour(){const auj=jourIso();if(lire('cour_jour')===auj||!ouvre(new Date()))return false;const p=await lirePlan();
 if(p.fait&&p.fait<auj){const prevu=p.prevu&&p.prevu<=auj,l=prevu?p.lignes:planDe(p,'');
  await modifierListe(t=>{const c=t.filter(x=>x.site===COUR),h=jourCourt(auj)+' 00:00',dejaLa=c.some(x=>x.heure===h),reste=c.filter(x=>!charge(x)||x.heure.slice(0,5)===jourCourt(auj));if(dejaLa)return t;
   // Demande reportée et prévue de nouveau : une seule ligne, avec la note du planning s'il y en a une
   return rangerCour([...t.filter(x=>x.site!==COUR),...reste.map(y=>{const x=!charge(y)&&l.find(x=>x.note&&memeCour(x,y));return x?{...y,note:x.note}:y}),...l.filter(x=>!reste.some(y=>!charge(y)&&memeCour(x,y))).map(x=>({site:COUR,immat:x.immat,matiere:x.matiere,note:x.note||'',heure:h,balles:0,prevu:0}))])})}
 if(p.fait!==auj)await modifierPlan(q=>q.fait>=auj?q:{...q,fait:auj,...(q.prevu&&q.prevu<=auj?{prevu:'',lignes:[]}:{})});
 ecrire('cour_jour',auj);return true}
// Une ligne : site | immat | matière | heure | balles | prévues | VU qui | PAR qui | COQ heure qui (coquilles, verre) | NOTE texte (cour). Les « - » de fin sont retirés.
const enTexte=l=>TITRE+'\n'+(l.length?l.map(c=>{const x=[c.site,c.immat,c.matiere,c.heure,charge(c)?(c.balles||0)+' balles':'-',c.prevu?c.prevu+' prévues':'-',c.vu?'VU '+c.vu:'-',c.par?'PAR '+c.par:'-',c.coq?'COQ '+c.coq:'-',c.note?'NOTE '+c.note:'-'];while(x.length>4&&x[x.length-1]==='-')x.pop();return x.join(' | ')}).join('\n'):'(aucun)');
const enListe=t=>t.split(/\r?\n/).slice(1).map(x=>x.split(' | ')).filter(x=>x.length>=4&&(SITES.includes(x[0])||x[0]===COUR)).map(([site,immat,matiere,heure,b,p,v,q,k,n])=>({site,immat,matiere,heure,balles:parseInt(b)||0,fait:/^\d+ balles$/.test(b||''),prevu:parseInt(p)||0,vu:(v||'').startsWith('VU ')?v.slice(3).trim():'',par:(q||'').startsWith('PAR ')?q.slice(4).trim():'',coq:(k||'').startsWith('COQ ')?k.slice(4).trim():'',note:(n||'').startsWith('NOTE ')?n.slice(5).trim():''}));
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
// --- Équipe : prénoms et empreintes des codes, rangés dans les réglages du bot (aucune base de données, rien sur GitHub).
// Les codes à 4 chiffres évitent les erreurs entre collègues ; ils ne protègent pas contre quelqu'un qui possède la clé du bot.
const RANGEMENT={scope:'{"type":"default"}',language_code:'eo'};
const nomPropre=t=>t.normalize('NFC').toUpperCase().replace(/[^\p{L}' -]/gu,'').replace(/\s+/g,' ').trim().slice(0,20);
// Numéros de téléphone : saisis dans l'app, gardés dans le bot, jamais dans le code
const numeroTel=t=>{const n=t.replace(/[\s.()-]/g,'').replace(/^00/,'+');return/^(0[1-9]\d{8}|\+[1-9]\d{7,14})$/.test(n)?n:''},numeroLisible=n=>n[0]==='0'?n.replace(/(\d\d)(?=\d)/g,'$1 '):n;
const COMBINE='<svg class="tel" viewBox="0 0 48 48" aria-hidden="true"><path fill="currentColor" d="M14.5 5 20 17l-5.2 4.2c2.6 5.3 6.7 9.4 12 12L31 28l12 5.5V40c0 1.9-1.6 3.2-3.5 3C21 41 7 27 5 8.5 4.8 6.6 6.1 5 8 5z"/></svg>';
// Un appui ouvre l'appel du téléphone, numéro déjà rempli
function boutonAppel(nom,n){const a=document.createElement('a'),t=document.createElement('span'),s=document.createElement('small');a.className='appel';a.href='tel:'+n;a.innerHTML=COMBINE;t.textContent=nom;s.textContent=numeroLisible(n);t.append(s);a.append(t);a.setAttribute('aria-label','Appeler '+nom);return a}
async function empreinte(nom,code){const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(['quai',jeton.split(':')[0],nom,code].join('|')));return[...new Uint8Array(h)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('')}
async function lireEquipe(){const j=await tg('getMyCommands',RANGEMENT,{delai:15000});if(!j.ok)throw Error(j.error_code===401||j.error_code===404?'cle':'Refus de Telegram');
 const e={admin:'',actif:false,gens:{},photos:0,ongletN:0,bennes:[],nettoyages:[],verres:[],mecas:[],brochures:[],exploits:[],cours:[],contacts:[]};for(const{command:c,description:d}of j.result){const i=d.lastIndexOf(' ');if(c==='exploitation'){e.admin=d.slice(0,i);e.actif=d.slice(i+1)==='ACTIF'}else if(c==='bennes')e.bennes=d.split(',').filter(Boolean);else if(/^k\d+$/.test(c))e.contacts.push([d.slice(0,i),d.slice(i+1)]);else if(c==='cours')e.cours=d.split(',').filter(Boolean);else if(c==='exploits')e.exploits=d.split(',').filter(Boolean);else if(c==='brochures')e.brochures=d.split(',').filter(Boolean);else if(c==='mecas')e.mecas=d.split(',').filter(Boolean);else if(c==='verres')e.verres=d.split(',').filter(Boolean);else if(c==='nettoyages')e.nettoyages=d.split(',').filter(Boolean);else if(c==='onglet_nettoyage')e.ongletN=parseInt(d.slice(i+1))||0;else if(c==='onglets')e.photos=parseInt(d.slice(i+1))||0;else if(/^p\d+$/.test(c))e.gens[d.slice(0,i)]=d.slice(i+1)}return e}
const triee=e=>JSON.stringify([e.admin||'-',e.actif,e.photos||0,e.ongletN||0,[...(e.bennes||[])].sort(),[...(e.nettoyages||[])].sort(),[...(e.verres||[])].sort(),[...(e.mecas||[])].sort(),[...(e.brochures||[])].sort(),[...(e.exploits||[])].sort(),[...(e.cours||[])].sort(),e.contacts||[],Object.entries(e.gens).sort()]);
// Écrit puis relit : on n'annonce un succès que si Telegram a bien gardé l'équipe
async function ecrireEquipe(e){const n=Object.entries(e.gens);e.contacts=e.contacts||[];if(n.length+e.contacts.length>90)throw Error('Liste pleine : trop de prénoms et de contacts');e.bennes=(e.bennes||[]).filter(x=>e.gens[x]);e.nettoyages=(e.nettoyages||[]).filter(x=>e.gens[x]);e.verres=(e.verres||[]).filter(x=>e.gens[x]);e.mecas=(e.mecas||[]).filter(x=>e.gens[x]);e.brochures=(e.brochures||[]).filter(x=>e.gens[x]);e.exploits=(e.exploits||[]).filter(x=>e.gens[x]);e.cours=(e.cours||[]).filter(x=>e.gens[x]);const bn=e.bennes.join(','),ne=e.nettoyages.join(','),ve=e.verres.join(','),me=e.mecas.join(','),be=e.brochures.join(','),xe=e.exploits.join(','),ce=e.cours.join(',');if(Math.max(bn.length,ne.length,ve.length,me.length,be.length,xe.length,ce.length)>250)throw Error('Trop d’agents avec ce bouton');
 const j=await tg('setMyCommands',{...RANGEMENT,commands:JSON.stringify([{command:'exploitation',description:`${e.admin||'-'} ${e.actif?'ACTIF':'INACTIF'}`},...(e.photos?[{command:'onglets',description:'PHOTOS '+e.photos}]:[]),...(e.ongletN?[{command:'onglet_nettoyage',description:'NETTOYAGE '+e.ongletN}]:[]),...(bn?[{command:'bennes',description:bn}]:[]),...(ne?[{command:'nettoyages',description:ne}]:[]),...(ve?[{command:'verres',description:ve}]:[]),...(me?[{command:'mecas',description:me}]:[]),...(be?[{command:'brochures',description:be}]:[]),...(xe?[{command:'exploits',description:xe}]:[]),...(ce?[{command:'cours',description:ce}]:[]),...e.contacts.map(([nom,t],i)=>({command:'k'+(i+1),description:`${nom} ${t}`})),...n.map(([nom,h],i)=>({command:'p'+(i+1),description:`${nom} ${h}`}))])});
 if(!j.ok)throw Error('Refus de Telegram : '+(j.description||''));
 for(let i=0;i<4;i++){const r=await lireEquipe();if(triee(r)===triee(e))return r;await attendre(800)}throw Error("L'équipe n'a pas été gardée par Telegram, réessayez")}
// --- Onglets (sujets) du groupe : les photos partent dans PHOTOS. Onglet supprimé ou sujets coupés : envoi normal, rien n'est perdu.
async function tgPhotos(methode,champs,sujet){if(sujet){const r=await tg(methode,{...champs,message_thread_id:sujet});if(r.ok||!/thread|topic/i.test(r.description||''))return r}return tg(methode,champs)}
// Général devient DEMANDES : la liste épinglée des camions n'est ni déplacée ni recréée
async function creerOnglets(secours){let c;
 // Activer les Sujets change souvent l'identifiant du groupe ; l'ancien répond encore, sans les Sujets : on suit le nouveau
 for(let i=0;i<2;i++){const avant=chat;c=await tg('getChat',{},{delai:15000});if(!c.ok)throw Error(c.error_code===401||c.error_code===404?'cle':'groupe');
  if(c.result.is_forum)break;await tg('sendChatAction',{action:'typing'},{delai:15000});if(chat===avant)break}
 if(!c.result.is_forum)throw Error(`Telegram répond que les Sujets ne sont pas activés sur le groupe « ${c.result.title||'?'} ». Vérifiez que c'est bien ce groupe, attendez 1 minute et réessayez`);
 const e=await lireEquipe(),droit=j=>{if(/right|admin/i.test(j.description||''))throw Error('Donnez au bot le droit « Gérer les sujets » (administrateurs du groupe)');throw Error('Refus de Telegram : '+(j.description||''))};
 for(const[k,name]of[['photos','PHOTOS'],['ongletN','NETTOYAGE']]){
  if(e[k]){const j=await tg('editForumTopic',{message_thread_id:e[k],name});if(!j.ok&&!/not.?modified/i.test(j.description||'')){if(/right|admin/i.test(j.description||''))droit(j);e[k]=0}}
  if(!e[k]){const j=await tg('createForumTopic',{name});if(!j.ok)droit(j);e[k]=j.result.message_thread_id;await ecrireEquipe(e)}}
 const g=await tg('editGeneralForumTopic',{name:'DEMANDES'});if(!g.ok&&!/not.?modified/i.test(g.description||''))droit(g);
 // Nouveau groupe : la liste épinglée n'a pas suivi, on la republie à partir de celle de ce PC
 await modifierListe(l=>l,secours)}
// --- Nettoyage : dernière photo de chaque zone, rangée à part dans les réglages du bot. Une zone est faite si sa photo est du jour.
const ZONES=[['avant_presse','AVANT PRESSE'],['arriere_presse','ARRIÈRE PRESSE'],['chariot_avant','CHARIOT AVANT']],SITE_NETTOYAGE='LUSSAC',CASIER={scope:'{"type":"all_private_chats"}',language_code:'eo'};
async function lireNettoyage(){const j=await tg('getMyCommands',CASIER,{delai:15000});if(!j.ok)throw Error('Refus de Telegram');const r={};
 for(const{command:c,description:d}of j.result){const[jour,heure,photo,...n]=d.split(' ');if(ZONES.some(z=>z[0]===c)&&photo)r[c]={jour,heure,photo,nom:n.join(' ')}}return r}
// Relit après écriture et recommence si un autre téléphone a écrit au même moment. La photo la plus récente gagne.
async function noterNettoyage(zone,v){const t=x=>x?x.jour+x.heure:'';
 for(let i=0;i<6;i++){const e=await lireNettoyage();if(e[zone]&&(e[zone].photo===v.photo||t(e[zone])>t(v)))return e;e[zone]=v;
  const j=await tg('setMyCommands',{...CASIER,commands:JSON.stringify(Object.entries(e).map(([command,x])=>({command,description:[x.jour,x.heure,x.photo,x.nom].join(' ').trim().slice(0,256)})))});if(!j.ok)throw Error('Refus de Telegram');await attendre(500+Math.random()*500)}
 throw Error('Occupé, réessayez')}
// --- Demandes de vidage de benne : une par agent, affichée côté exploitation jusqu'au clic sur « Vidée »
const BENNES={scope:'{"type":"all_chat_administrators"}',language_code:'eo'};
async function lireBennes(){const j=await tg('getMyCommands',BENNES,{delai:15000});if(!j.ok)throw Error('Refus de Telegram');
 return j.result.filter(x=>/^b\d+$/.test(x.command)).map(x=>{const[jour,heure,...n]=x.description.split(' ');return{jour,heure,nom:n.join(' ')}}).sort((a,b)=>(a.jour+a.heure).localeCompare(b.jour+b.heure))}
// f reçoit la liste et rend la nouvelle ; relit après écriture, comme pour les camions
async function modifierBennes(f){const t=l=>JSON.stringify(l);
 for(let i=0;i<6;i++){const l=await lireBennes(),n=f(l);if(t(n)===t(l))return l;
  const j=n.length?await tg('setMyCommands',{...BENNES,commands:JSON.stringify(n.slice(-90).map((x,k)=>({command:'b'+(k+1),description:`${x.jour} ${x.heure} ${x.nom}`})))}):await tg('deleteMyCommands',BENNES);
  if(!j.ok)throw Error('Refus de Telegram');await attendre(500+Math.random()*500)}
 throw Error('Occupé, réessayez')}
// --- Qui est connecté, où, depuis quand et sur quel numéro. Les téléphones sont partagés : l'entrée est celle du téléphone, elle suit la personne.
// Seul l'état du moment est gardé : rien n'est historisé, et tout s'efface à la déconnexion ou à 20 h.
const presences=()=>({scope:JSON.stringify({type:'chat',chat_id:chat}),language_code:'eo'});
async function lirePresences(){const j=await tg('getMyCommands',presences(),{delai:15000});if(!j.ok)throw Error('Refus de Telegram');
 return j.result.filter(x=>/^u\d+$/.test(x.command)).map(x=>{const i=x.description.indexOf(' '),[tel,fin,debut,site,id]=x.description.slice(0,i).split('@');
  return{tel:tel==='-'?'':tel,fin:Number(fin)*60000||0,debut:Number(debut)*60000||0,site:site||'',id:id||'',nom:x.description.slice(i+1)}})}
const enCours=l=>l.filter(x=>!x.fin||x.fin>Date.now());
// Fin de session à 20 h : calculée à la connexion, donc valable même téléphone éteint ou entreprise fermée
const HEURE_FIN=20;function prochaineFin(){const d=new Date();if(d.getHours()>=HEURE_FIN)d.setDate(d.getDate()+1);d.setHours(HEURE_FIN,0,0,0);return d.getTime()}
// p = {id, tel, nom, fin, debut, site} ; nom vide = plus personne sur ce téléphone. Un agent n'apparaît que sur son dernier téléphone.
// Le numéro ne sert à remplacer une ancienne inscription qu'à la connexion (application réinstallée). En quittant ou en vérifiant (rappel), un appareil ne touche qu'à la sienne.
async function noterPresence(p,rappel=false){const u=x=>`${x.tel||'-'}@${Math.floor(x.fin/60000)}@${Math.floor(x.debut/60000)}@${x.site}@${x.id} ${x.nom}`;
 for(let i=0;i<6;i++){const l=await lirePresences(),moi=l.filter(x=>x.id&&x.id===p.id||p.nom&&(x.nom===p.nom||!rappel&&p.tel&&x.tel===p.tel));
  if(p.nom?moi.length===1&&u(moi[0])===u(p):!moi.length)return;
  const n=[...enCours(l).filter(x=>!moi.includes(x)),...(p.nom?[p]:[])].slice(-90),j=n.length?await tg('setMyCommands',{...presences(),commands:JSON.stringify(n.map((x,k)=>({command:'u'+(k+1),description:u(x)})))}):await tg('deleteMyCommands',presences());
  if(!j.ok)throw Error('Refus de Telegram');await attendre(500+Math.random()*500)}
 throw Error('Occupé, réessayez')}
// --- Photos des chargements : références Telegram des photos de chaque camion, tant qu'il est dans la liste.
const ALBUM={scope:'{"type":"all_group_chats"}',language_code:'eo'};
const court=t=>{let h=2166136261;for(const c of new TextEncoder().encode(t))h=Math.imul(h^c,16777619)>>>0;return h.toString(36)};
async function lireAlbum(){const j=await tg('getMyCommands',ALBUM,{delai:15000});if(!j.ok)throw Error('Refus de Telegram');const r={};
 for(const{command:c,description:d}of j.result)if(/^c\d+$/.test(c)){const[k,...ids]=d.split(' ');(r[k]=r[k]||[]).push(...ids)}return r}
// ajouts : [{cle, ids}]. Les camions retirés de la liste sont oubliés ici ; leurs photos restent dans Telegram.
async function noterAlbum(ajouts,liste){const gardes=new Set([...liste.map(c=>court(cleCamion(c))),...ajouts.map(a=>court(a.cle))]);
 for(let i=0;i<6;i++){const e=await lireAlbum();let change=false;for(const a of ajouts){const k=court(a.cle),l=e[k]=e[k]||[];for(const x of a.ids)if(!l.includes(x)){l.push(x);change=true}}
  if(!change)return;
  for(const h of histDuJour((await lirePlan()).hist))gardes.add(court(cleCamion(h.c))); // retirés du jour : photos encore consultables
  let cs=[];for(const[k,ids]of Object.entries(e))if(gardes.has(k))for(let n=0;n<ids.length;n+=2)cs.push([k,...ids.slice(n,n+2)].join(' '));
  for(cs=cs.slice(-100);;cs=cs.slice(Math.ceil(cs.length/4))){const j=await tg('setMyCommands',{...ALBUM,commands:JSON.stringify(cs.map((description,n)=>({command:'c'+(n+1),description})))});if(j.ok)break;if(!/too.?much/i.test(j.description||'')||cs.length<2)throw Error('Refus de Telegram')}
  await attendre(500+Math.random()*500)}
 throw Error('Occupé, réessayez')}
// --- Relevés d'heures : l'adresse du flux Power Automate n'est jamais écrite dans le code
function fluxValide(u){try{const x=new URL(u);return x.protocol==='https:'&&/\.(logic\.azure\.com|api\.powerplatform\.com)$/.test(x.hostname)}catch{return false}}
const nouvelId=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');
function releve(engin,valeur,site='',d=new Date()){const p=x=>String(x).padStart(2,'0');return{date:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`,heure:`${p(d.getHours())}:${p(d.getMinutes())}`,site,engin,horametre:valeur,id:nouvelId()}}
// Réussi seulement si le flux répond {"ok":true}, donc après l'écriture dans Excel
async function transmettre(flux,r){const a=new AbortController(),m=setTimeout(()=>a.abort(),60000);
 try{const q=await fetch(flux,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...r,engin:nouveauNom(r.engin)}),signal:a.signal});
  if(!q.ok)throw Error('Refus du flux (code '+q.status+')');let j;try{j=await q.json()}catch{}
  if(!j||j.ok!==true)throw Error('Réponse du flux incorrecte')
 }catch(e){if(e instanceof TypeError||e.name==='AbortError')throw Error('Pas de réponse : réseau ou flux');throw e}finally{clearTimeout(m)}}
// --- Parc d'engins des pages PC : une ligne « NOM|SITE » par engin, site vide = utilisé sur les deux sites
const PARC=['MINI PELLE 1000 N°3|BRAILLE','SY 155 W2|LUSSAC','SY 155 W|LUSSAC','JS 145 W2 N°5|LUSSAC','CHARIOT 7|','CHARIOT 8|','CHARIOT 5|'];
// Engins ajoutés après la mise en service : inscrits une seule fois dans les listes déjà enregistrées (un engin retiré ensuite ne revient pas)
const AJOUTES=['CHARIOT 5'];
// Engins renommés : les anciennes étiquettes, les listes déjà enregistrées et les saisies en cours prennent le nouveau nom
const RENOMMES={'CHARIOT 1':'CHARIOT 7','CHARIOT 2':'CHARIOT 8'},nouveauNom=n=>RENOMMES[n]||n;
function lireParc(){if(!lire('h_parc'))ecrire('h_parc',PARC.join('\n'));const vus=lire('h_ajoutes').split('|');for(const n of AJOUTES)if(!vus.includes(n)){const l=lire('h_parc');if(l&&!l.split('\n').some(x=>x.split('|')[0]===n))ecrire('h_parc',l+'\n'+n+'|');ecrire('h_ajoutes',[...vus.filter(Boolean),n].join('|'))}return(lire('h_parc')||PARC.join('\n')).split('\n').map(x=>x.split('|')).filter(x=>x[0]).map(([nom,site])=>({nom:nouveauNom(nom),site:SITES.includes(site)?site:''})).filter((e,i,l)=>l.findIndex(x=>x.nom===e.nom&&x.site===e.site)===i)}
const ecrireParc=l=>ecrire('h_parc',l.map(e=>e.nom+'|'+e.site).join('\n'));
// --- Première configuration : clé collée, ou lien du QR code
let trouve=null;
const question=g=>{trouve=g;$('alerte').textContent=`Utiliser le groupe « ${g.title} » ?`;$('valider').textContent='OUI, CE GROUPE'};
function demanderCle(t=''){$('debut').hidden=false;$('code').value='';$('alerte').textContent=t;$('valider').textContent='OK';trouve=null}
// Lit les réglages d'un lien ou d'un QR code (h = paramètres). Renvoie true si l'écran de confirmation prend la main.
let fluxRecu='';
function proposerConfig(h,suite){const k=h.get('cle'),c=h.get('chat'),f=h.get('flux')||'';
 if(f&&!fluxValide(f)){alert('QR code non valable');return false}
 const nf=f&&f!==lire('h_flux');
 if(k&&c){if(k===jeton&&c===chat&&!nf)return false;
  fluxRecu=f;demanderCle('Vérification…');$('code').value=k;
  tg('getChat',{chat_id:c},{cle:k,delai:20000}).then(j=>j.ok?question(j.result):$('alerte').textContent='QR code périmé').catch(()=>$('alerte').textContent='Pas de réseau, rescannez le QR code');return true}
 if(nf&&confirm("Relier cet appareil aux relevés d'heures ?")){ecrire('h_flux',f);if(h.get('parc'))ecrire('h_parc',h.get('parc').slice(0,4000))}
 return false}
function configurer(suite,exiger=true){
 $('code').oninput=()=>{trouve=null;fluxRecu='';$('valider').textContent='OK'};
 $('debut').onsubmit=async e=>{e.preventDefault();const v=$('code').value.trim();
  if(!v){$('alerte').textContent='Collez la clé du bot';return}
  if(trouve){jeton=v;chat=String(trouve.id);ecrire('jeton',jeton);ecrire('chat',chat);trouve=null;if(fluxRecu)ecrire('h_flux',fluxRecu);fluxRecu='';$('debut').hidden=true;return suite()}
  $('valider').disabled=true;$('alerte').textContent='Recherche du groupe…';
  try{const j=await tg('getUpdates',{},{cle:v,delai:20000});
   if(!j.ok){$('alerte').textContent='Clé refusée par Telegram';return}
   const g=j.result.map(u=>(u.message||u.my_chat_member||{}).chat).filter(c=>c&&c.type!=='private').pop();
   g?question(g):$('alerte').textContent='Groupe introuvable : écrivez /start dans le groupe, puis OK'
  }catch{$('alerte').textContent='Pas de réseau'}finally{$('valider').disabled=false}};
 const h=new URLSearchParams(location.hash.slice(1));
 if(h.get('cle')||h.get('flux')){const e=h.get('engin');history.replaceState(null,'',location.pathname+(e?'#'+new URLSearchParams({engin:e}):''));if(proposerConfig(h,suite))return}
 if((jeton&&chat)||!exiger){$('debut').hidden=true;suite()}else demanderCle()}
// --- Mise à jour : cherche une nouvelle version toutes les 5 min, puis appelle f. VERSION = numéro de sw.js
const VERSION='v79';
function surveillerVersion(f){if(!('serviceWorker'in navigator))return;const avant=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.register('sw.js').then(r=>{const m=()=>r.update().catch(()=>{});setInterval(m,300000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)m()})}).catch(()=>{});
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(avant)f()})}
