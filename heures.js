// Relevé d'heures (pelles et chariots) : scanner le QR code de l'engin, taper les heures, envoyer vers Excel
let hEngin='',hSaisie='',hConfirmer=false,hFait=false,hEnvoi=false,hMode='heures',hEtape=0,hVals=[],hResultat='',hFlux=null,hBoucle=0;
const hJson=(k,d)=>{try{return JSON.parse(lire(k))||d}catch{return d}}, hFile=()=>hJson('h_file',[]), hDernier=()=>hJson('h_dernier_'+hEngin,null);
const hNb=n=>n.toLocaleString('fr-FR',{minimumFractionDigits:1,maximumFractionDigits:1,useGrouping:false}), hJour=()=>releve('',0).date;
const hInfo=(t,c='')=>{$('hInfo').textContent=t;$('hInfo').className='info '+c}, nomEngin=t=>t.replace(/\s+/g,' ').trim().toUpperCase().slice(0,40);
function hVoir(...ids){for(const e of['hScan','hValeur','hPave','hEnvoyer','hScanner','hGnr'])$(e).hidden=!ids.includes(e)}
// Pictogrammes des boutons : horloge = relevé d'heures, pompe = plein de GNR
const ICONES={heures:'<svg class="ico" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19"/><path d="M24 13v11l7.5 7.5"/></svg>',
 gnr:'<svg class="ico" viewBox="0 0 48 48" aria-hidden="true"><path d="M7 43V10a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v33M3 43h32M13 12h12v10H13zM31 19h2a5 5 0 0 1 5 5v10a3.5 3.5 0 0 0 7 0V15l-7-5"/></svg>'};
for(const[id,k,t]of[['hGnr','gnr','Plein de GNR'],['heuresChariot','heures',"Relevé d'heures du chariot"],['gnrChariot','gnr','Plein de GNR']]){$(id).innerHTML=ICONES[k];$(id).setAttribute('aria-label',t)}
// Une saisie d'heures a 1 étape ; un plein de GNR en a 3 : horamètre, compteur de la pompe avant, puis après
const hEtapes=()=>hMode==='gnr'?3:1;
function hDebut(engin){hEngin=engin;hSaisie='';hEtape=0;hVals=[];hFait=hConfirmer=false}
function hTexteRetour(){$('hRetour').textContent=hEtape&&!$('hPave').hidden?'RETOUR':role==='cariste'?'CAMIONS':'Changer'}
function ouvrirHeures(engin='',scan=false,mode='heures'){montrer('heures');garderAllume();hMode=mode;hDebut(engin&&nomEngin(engin));hTexteRetour();alertes();viderHeures();
 if(engin)return hAfficher();scan?scanner():hAccueil()}
$('hRetour').onclick=()=>{if(hEtape&&!$('hPave').hidden){hEtape--;hSaisie=String(hVals.pop()).replace('.',',');hConfirmer=false;return hAfficher()}
 if(role!=='cariste')return montrer('sites');demarrer()};
function hAttente(){const n=hFile().length;return n?`${n} relevé${n>1?'s':''} à transmettre${lire('h_flux')?'':'. Scannez le QR code du responsable'}`:''}
function hAccueil(){hDebut('');hVoir('hScanner','hGnr');hTexteRetour();$('hScanner').className='bleu plein';$('hScanner').innerHTML=ICONES.heures;$('hScanner').setAttribute('aria-label',"Relevé d'heures");$('hTitre').textContent=site+(role==='pelle'?' - PELLE':'');
 lire('h_flux')?hInfo(hAttente()||"Choisissez, puis scannez l'engin",hAttente()?'ko':''):hInfo("Téléphone à relier : scannez d'abord le QR code du responsable",'ko')}
function hAfficher(){
 const d=hDernier();$('hTitre').textContent=hEngin;
 if(d&&hFait){hVoir('hValeur','hScanner',...(hMode==='gnr'?[]:['hEnvoyer']));hTexteRetour();$('hValeur').textContent=hResultat;$('hEnvoyer').textContent='NOUVEAU RELEVÉ';$('hEnvoyer').className='gris';$('hEnvoyer').disabled=false;
  $('hScanner').className='bleu';$('hScanner').textContent='AUTRE SAISIE';$('hScanner').removeAttribute('aria-label');const a=hAttente();return hInfo(a?'Gardé sur le téléphone. '+a:`${hMode==='gnr'?'Plein':'Relevé'} enregistré à ${d.heure}`,a?'ko':'ok')}
 hVoir('hValeur','hPave','hEnvoyer');hTexteRetour();$('hEnvoyer').className='vert';const pas=hMode==='gnr'?`${hEtape+1}/3 · `:'',v=parseFloat(hSaisie.replace(',','.'));
 if(!hConfirmer)hInfo(pas+(hEtape===0?(d?`Dernier sur ce téléphone : ${hNb(d.v)} h (${d.date===hJour()?"aujourd'hui":d.date.slice(8)+'/'+d.date.slice(5,7)}${d.heure?' à '+d.heure:''})`:"Tapez les heures du compteur de l'engin")
  :hEtape===1?'Compteur de la pompe AVANT le plein':v>hVals[1]?`Plein de ${hNb(v-hVals[1])} litres`:`Compteur de la pompe APRÈS le plein (début : ${hNb(hVals[1])})`));
 $('hValeur').textContent=hSaisie?hSaisie+(hEtape?' L':' h'):['Heures ?','Début pompe ?','Fin pompe ?'][hEtape];$('hEnvoyer').textContent=hConfirmer?'CONFIRMER':hEtape<hEtapes()-1?'SUIVANT':'ENVOYER';$('hEnvoyer').disabled=!hSaisie}
function hTaper(c){hConfirmer=false;
 if(!c)hSaisie=hSaisie.slice(0,-1);else if(c===','){if(hSaisie&&!hSaisie.includes(','))hSaisie+=','}
 else if(hSaisie.includes(',')?!hSaisie.split(',')[1]:hSaisie.length<(hEtape?8:6))hSaisie=hSaisie==='0'?c:hSaisie+c;
 hAfficher()}
for(const c of['1','2','3','4','5','6','7','8','9',',','0','']){const b=document.createElement('button');b.textContent=c||'EFFACER';if(!c)b.className='eff';if(c===',')b.setAttribute('aria-label','virgule');b.onclick=()=>hTaper(c);$('hPave').append(b)}
// Renvoie [message, bloquant] si la valeur est anormale
function hControle(v){
 if(hEtape===0){const r=hDernier();if(!r)return;
  // Un compteur ne baisse pas et n'avance pas de plus de 24 h par jour
  const j=Math.max(1,Math.round((Date.parse(hJour())-Date.parse(r.date))/864e5)),e=Math.round((v-r.v)*10)/10;
  return e<0?[`Inférieur au dernier relevé (${hNb(r.v)} h). Correct ?`]:e>24*j?[`${hNb(e)} h de plus en ${j} jour${j>1?'s':''}. Correct ?`]:undefined}
 if(hEtape===1){const p=parseFloat(lire('h_pompe_'+site));return v<p?[`Inférieur à la fin du plein précédent (${hNb(p)}). Correct ?`]:undefined}
 const l=v-hVals[1];return l<=0?[`La fin doit être supérieure au début (${hNb(hVals[1])})`,true]:l>500?[`Plein de ${hNb(l)} litres. Correct ?`]:undefined}
$('hEnvoyer').onclick=()=>{
 if($('hPave').hidden){hDebut(hEngin);return hAfficher()}
 const v=parseFloat(hSaisie.replace(',','.'));if(!(v>0)&&!(hEtape===1&&v===0))return hInfo('Tapez la valeur du compteur','ko');
 const c=hControle(v);if(c&&(c[1]||!hConfirmer)){if(!c[1]){hConfirmer=true;hAfficher()}return hInfo(c[0],'ko')}
 hConfirmer=false;if(hEtape<hEtapes()-1){hVals.push(v);hEtape++;hSaisie='';return hAfficher()}
 const h=hMode==='gnr'?hVals[0]:v,l={...releve(hEngin,h,site),...(hMode==='gnr'?{pompeDebut:hVals[1],pompeFin:v}:{})};
 if(!ecrire('h_file',JSON.stringify([...hFile(),l])))return hInfo('Saisie NON enregistrée : mémoire pleine','ko');
 ecrire('h_dernier_'+hEngin,JSON.stringify({v:h,date:l.date,heure:l.heure}));if(hMode==='gnr')ecrire('h_pompe_'+site,String(v));
 hResultat=hMode==='gnr'?hNb(v-hVals[1])+' litres':hNb(v)+' h';hDebut(hEngin);hFait=true;hAfficher();viderHeures()};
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
async function scanner(){arreterScan();const n=hBoucle;hVoir('hScan','hScanner');$('hScanner').className='gris';$('hScanner').textContent='ANNULER';$('hScanner').removeAttribute('aria-label');$('hTitre').textContent=hMode==='gnr'?'PLEIN GNR':'HEURES';hTexteRetour();hInfo("Visez le QR code de l'engin");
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
 hDebut(e);hAfficher();return true}
$('hGnr').onclick=()=>{hMode='gnr';scanner()};
$('hScanner').onclick=()=>{if($('hScan').hidden){if(hFait)return hAccueil();hMode='heures';return scanner()}arreterScan();if(role==='cariste'&&!lire('h_flux')&&(!jeton||!chat))return demarrer();hAccueil()};
