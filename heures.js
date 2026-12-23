// Relevé d'heures (pelles et chariots) : scanner le QR code de l'engin, taper les heures, envoyer vers Excel
let hEngin='',hSaisie='',hConfirmer=false,hFait=false,hEnvoi=false,hFlux=null,hBoucle=0;
const hJson=(k,d)=>{try{return JSON.parse(lire(k))||d}catch{return d}}, hFile=()=>hJson('h_file',[]), hDernier=()=>hJson('h_dernier_'+hEngin,null);
const hNb=n=>n.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1,useGrouping:false}), hJour=()=>releve('',0).date;
const hInfo=(t,c='')=>{$('hInfo').textContent=t;$('hInfo').className='info '+c}, nomEngin=t=>t.replace(/\s+/g,' ').trim().toUpperCase().slice(0,40);
function hVoir(...ids){for(const e of['hScan','hValeur','hPave','hEnvoyer','hScanner'])$(e).hidden=!ids.includes(e)}
function ouvrirHeures(engin='',scan=false){montrer('heures');garderAllume();hSaisie='';hConfirmer=hFait=false;$('hRetour').textContent=role==='cariste'?'CAMIONS':'Changer';alertes();viderHeures();
 if(engin){hEngin=nomEngin(engin);return hAfficher()}hEngin='';scan?scanner():hAccueil()}
$('hRetour').onclick=()=>{if(role!=='cariste')return montrer('sites');demarrer()};
function hAttente(){const n=hFile().length;return n?`${n} relevé${n>1?'s':''} à transmettre${lire('h_flux')?'':'. Scannez le QR code du responsable'}`:''}
function hAccueil(){hEngin='';hVoir('hScanner');$('hScanner').className='bleu plein';$('hScanner').textContent="SCANNER L'ENGIN";$('hTitre').textContent=site+(role==='pelle'?' - PELLE':'');
 lire('h_flux')?hInfo(hAttente()||"Relevé d'heures",hAttente()?'ko':''):hInfo("Téléphone à relier : scannez d'abord le QR code du responsable",'ko')}
function hAfficher(){
 const d=hDernier();$('hTitre').textContent=hEngin;
 if(d&&hFait){hVoir('hValeur','hEnvoyer','hScanner');$('hValeur').textContent=hNb(d.v)+' h';$('hEnvoyer').textContent='NOUVEAU RELEVÉ';$('hEnvoyer').className='gris';$('hEnvoyer').disabled=false;
  $('hScanner').className='bleu';$('hScanner').textContent='SCANNER UN AUTRE ENGIN';const a=hAttente();return hInfo(a?'Gardé sur le téléphone. '+a:`Relevé enregistré à ${d.heure}`,a?'ko':'ok')}
 hVoir('hValeur','hPave','hEnvoyer');$('hEnvoyer').className='vert';
 if(!hConfirmer)hInfo(d?`Dernier sur ce téléphone : ${hNb(d.v)} h (${d.date===hJour()?"aujourd'hui":d.date.slice(8)+'/'+d.date.slice(5,7)}${d.heure?' à '+d.heure:''})`:'Tapez les heures du compteur');
 $('hValeur').textContent=hSaisie?hSaisie+' h':'Heures ?';$('hEnvoyer').textContent=hConfirmer?'CONFIRMER':'ENVOYER';$('hEnvoyer').disabled=!hSaisie}
function hTaper(c){hConfirmer=false;
 if(!c)hSaisie=hSaisie.slice(0,-1);else if(c===','){if(hSaisie&&!hSaisie.includes(','))hSaisie+=','}
 else if(hSaisie.includes(',')?!hSaisie.split(',')[1]:hSaisie.length<6)hSaisie=hSaisie==='0'?c:hSaisie+c;
 hAfficher()}
for(const c of['1','2','3','4','5','6','7','8','9',',','0','']){const b=document.createElement('button');b.textContent=c||'EFFACER';if(!c)b.className='eff';if(c===',')b.setAttribute('aria-label','virgule');b.onclick=()=>hTaper(c);$('hPave').append(b)}
$('hEnvoyer').onclick=()=>{const d=hDernier();
 if($('hPave').hidden){hFait=false;hSaisie='';return hAfficher()}
 const v=parseFloat(hSaisie.replace(',','.')),r=d;if(!(v>0))return hInfo('Tapez les heures du compteur','ko');
 // Compare au relevé précédent : un compteur ne baisse pas et n'avance pas de plus de 24 h par jour
 if(r&&!hConfirmer){const j=Math.max(1,Math.round((Date.parse(hJour())-Date.parse(r.date))/864e5)),e=Math.round((v-r.v)*10)/10;
  const t=e<0?`Inférieur au dernier relevé (${hNb(r.v)} h). Correct ?`:e>24*j?`${hNb(e)} h de plus en ${j} jour${j>1?'s':''}. Correct ?`:'';
  if(t){hConfirmer=true;hAfficher();return hInfo(t,'ko')}}
 const l=releve(hEngin,v,site);
 if(!ecrire('h_file',JSON.stringify([...hFile(),l])))return hInfo('Relevé NON enregistré : mémoire pleine','ko');
 ecrire('h_dernier_'+hEngin,JSON.stringify({v,date:l.date,heure:l.heure}));hSaisie='';hConfirmer=false;hFait=true;hAfficher();viderHeures()};
async function viderHeures(){if(hEnvoi||!lire('h_flux')||!hFile().length)return;hEnvoi=true;
 const suite=async()=>{while(hFile().length){const r=hFile()[0];await transmettre(lire('h_flux'),r);ecrire('h_file',JSON.stringify(hFile().filter(x=>x.id!==r.id)))}};
 try{await(navigator.locks?navigator.locks.request('horametre',suite):suite())}catch{}hEnvoi=false;
 if(!$('heures').hidden&&$('hScan').hidden&&$('hPave').hidden)hEngin?hAfficher():hAccueil()}
addEventListener('online',viderHeures);setInterval(viderHeures,60000);document.addEventListener('visibilitychange',()=>{if(document.hidden){if(hFlux){arreterScan();hAccueil()}}else viderHeures()});
// Oublie une fois les relevés d'essai mémorisés sur le téléphone (les relevés à transmettre, dans h_file, sont gardés)
if(!lire('h_raz1')){try{for(const k of Object.keys(localStorage))if(k.startsWith('h_dernier_'))localStorage.removeItem(k)}catch{}ecrire('h_raz1','1')}
// --- Lecture du QR code par la caméra
function arreterScan(){hBoucle++;if(hFlux)hFlux.getTracks().forEach(t=>t.stop());hFlux=null}
let lecteur;const chargerLecteur=()=>lecteur=lecteur||new Promise((ok,ko)=>{const s=document.createElement('script');s.src='jsQR.js';s.onload=ok;s.onerror=()=>{lecteur=null;ko(Error())};document.head.append(s)});
async function scanner(){arreterScan();const n=hBoucle;hVoir('hScan','hScanner');$('hScanner').className='gris';$('hScanner').textContent='ANNULER';$('hTitre').textContent='SCANNER';hInfo('Visez le QR code');
 try{const f=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
  if(n!==hBoucle)return f.getTracks().forEach(t=>t.stop());hFlux=f;$('hVideo').srcObject=f}catch{if(n===hBoucle)hInfo('Caméra bloquée : autorisez-la dans le navigateur','ko');return}
 try{await chargerLecteur()}catch{if(n===hBoucle)hInfo('Pas de réseau, réessayez','ko');return}
 let natif=null;try{if('BarcodeDetector'in window&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code'))natif=new BarcodeDetector({formats:['qr_code']})}catch{}
 const v=$('hVideo'),c=document.createElement('canvas'),g=c.getContext('2d',{willReadFrequently:true});let tour=0;
 while(n===hBoucle){if(v.videoWidth){
   if(natif){try{const q=await natif.detect(v);if(n!==hBoucle)return;if(q[0]&&lireQr(q[0].rawValue))return}catch{natif=null}}
   const cote=Math.min(v.videoWidth,v.videoHeight),t=Math.min(cote,tour++%2?1000:600);c.width=c.height=t;g.drawImage(v,(v.videoWidth-cote)/2,(v.videoHeight-cote)/2,cote,cote,0,0,t,t);
   const q=jsQR(g.getImageData(0,0,t,t).data,t,t,{inversionAttempts:'dontInvert'});if(q&&q.data&&n===hBoucle&&lireQr(q.data))return}
  await attendre(100)}}
// N'accepte que les QR codes de cette app
function lireQr(t){let h;try{const u=new URL(t);if(u.origin!==location.origin)throw 0;h=new URLSearchParams(u.hash.slice(1))}catch{hInfo('Ce QR code ne vient pas de l’app','ko');return false}
 const config=h.get('cle')||h.get('flux'),e=nomEngin(h.get('engin')||'');if(!config&&!e){hInfo('Ce QR code ne vient pas de l’app','ko');return false}
 arreterScan();if(navigator.vibrate)navigator.vibrate(80);
 if(config){montrer('');enginAttendu=e;if(!proposerConfig(h,demarrer))demarrer();return true}
 hEngin=e;hSaisie='';hFait=hConfirmer=false;hAfficher();return true}
$('hScanner').onclick=()=>{if($('hScan').hidden)return scanner();arreterScan();if(role==='cariste'&&!lire('h_flux')&&(!jeton||!chat))return demarrer();hAccueil()};
