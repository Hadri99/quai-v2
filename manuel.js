// Saisie manuelle des heures et du GNR par l'exploitation, sans scan. Même flux et même tableau Excel que les téléphones.
const ENGINS_BASE=['PELLE 1','CHARIOT 1','CHARIOT 2'];
let mSite=lire('m_site'),mEnCours=false;
const mFlux=()=>lire('h_config')||lire('h_flux'), mFr=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:1});
const mNb=id=>{const t=$(id).value.replace(/\s/g,'').replace(',','.');return t===''?null:/^\d+(\.\d+)?$/.test(t)?+t:NaN};
const manuelVide=()=>!mEnCours&&['mH','mD','mF'].every(i=>!$(i).value);
function mInfo(t,c=''){$('mInfo').textContent=t;$('mInfo').className='info '+c}
function mMaintenant(){const m=releve('',0);$('mDate').value=m.date;$('mHeure').value=m.heure}
// Reprend la liste des engins de la page de configuration
function mEngins(){const l=lire('h_engins').split('\n').filter(Boolean),e=l.length?l:ENGINS_BASE,v=$('mEngin').value;$('mEngin').replaceChildren(new Option('Choisir un engin',''),...e.map(n=>new Option(n,n)));$('mEngin').value=e.includes(v)?v:''}
function installerManuel(zone){
 zone.innerHTML=`<form id="manuel"><div class="deux" id="mSites" role="group" aria-label="Site"></div>
<label for="mEngin">Engin</label><select id="mEngin"></select>
<div class="deux"><div><label for="mDate">Date</label><input id="mDate" type="date"></div><div><label for="mHeure">Heure</label><input id="mHeure" type="time"></div></div>
<label for="mH">Horamètre (h)</label><input id="mH" inputmode="decimal" autocomplete="off" maxlength="9">
<div class="deux"><div><label for="mD">Pompe début (L)</label><input id="mD" inputmode="decimal" autocomplete="off" maxlength="11"></div><div><label for="mF">Pompe fin (L)</label><input id="mF" inputmode="decimal" autocomplete="off" maxlength="11"></div></div>
<p id="mInfo" class="info" role="status"></p><button class="vert" id="mEnvoyer">ENVOYER VERS EXCEL</button></form><div id="mListe"></div>`;
 for(const v of SITES){const b=document.createElement('button');b.type='button';b.textContent=v;b.setAttribute('aria-pressed',v===mSite);b.onclick=()=>{mSite=v;ecrire('m_site',v);for(const x of $('mSites').children)x.setAttribute('aria-pressed',x===b)};$('mSites').append(b)}
 const aide='Sans plein : mettez le même chiffre en début et en fin.';mInfo(aide);mMaintenant();mEngins();
 let dateChoisie=false;$('mDate').onchange=$('mHeure').onchange=()=>dateChoisie=true;
 // L'heure suit l'horloge tant qu'elle n'a pas été modifiée
 setInterval(()=>{if(!dateChoisie&&!mEnCours)mMaintenant()},20000);
 $('mD').oninput=$('mF').oninput=()=>{const d=mNb('mD'),f=mNb('mF');mInfo(d!==null&&f>d?`Plein de ${mFr(f-d)} litres`:aide)};
 $('manuel').onsubmit=async e=>{e.preventDefault();if(mEnCours)return;const u=mFlux(),n=$('mEngin').value,h=mNb('mH'),d=mNb('mD'),f=mNb('mF');
  if(!fluxValide(u))return mInfo("Ce PC n'est pas relié à Excel : ouvrez le lien « autre PC » de la page de configuration",'ko');
  if(!SITES.includes(mSite))return mInfo('Choisissez BRAILLE ou LUSSAC','ko');if(!n)return mInfo("Choisissez l'engin",'ko');
  if(!(h>0))return mInfo("Saisissez l'horamètre, par exemple 8658,3",'ko');
  if(d===null||f===null||isNaN(d)||isNaN(f))return mInfo('Saisissez les deux compteurs de pompe. Sans plein : le même chiffre deux fois.','ko');
  if(f<d)return mInfo('La fin de pompe est inférieure au début','ko');
  const quand=new Date($('mDate').value+'T'+$('mHeure').value);if(isNaN(quand)||quand>Date.now()+6e4)return mInfo('Date ou heure non valable','ko');
  if(quand<Date.now()-31*864e5&&!confirm('Cette date remonte à plus d’un mois. Correct ?'))return;
  if(f===d&&!confirm('Aucun plein (0 litre). Correct ?'))return;
  if(f-d>500&&!confirm(`Plein de ${mFr(f-d)} litres. Correct ?`))return;
  mEnCours=true;$('mEnvoyer').disabled=true;mInfo('Envoi…');
  const l={...releve(n,h,mSite,quand),...(f>d?{pompeDebut:d,pompeFin:f}:{})};
  try{await transmettre(u,l);
   const x=document.createElement('div');x.className='recu';x.textContent=`${l.date.split('-').reverse().join('/')} ${l.heure} · ${mSite} · ${n} · ${mFr(h)} h · ${mFr(f-d)} litres`;$('mListe').prepend(x);
   for(const i of['mH','mD','mF'])$(i).value='';dateChoisie=false;mMaintenant();mInfo(`${n} : enregistré dans Excel`,'ok')
  }catch(e){mInfo(e.message+'. Vérifiez dans Excel si la ligne est arrivée avant de renvoyer.','ko')}
  mEnCours=false;$('mEnvoyer').disabled=false}}
