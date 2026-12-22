// Partagé par horametre.html et horametre-config.html. L'adresse du flux n'est jamais écrite ici.
const $=id=>document.getElementById(id);
const lire=k=>{try{return localStorage.getItem(k)||''}catch{return''}}, ecrire=(k,v)=>{try{localStorage.setItem(k,v);return true}catch{return false}};
function fluxValide(u){try{const x=new URL(u);return x.protocol==='https:'&&/\.(logic\.azure\.com|api\.powerplatform\.com)$/.test(x.hostname)}catch{return false}}
const nouvelId=()=>[...crypto.getRandomValues(new Uint8Array(8))].map(x=>x.toString(16).padStart(2,'0')).join('');
function releve(engin,valeur,d=new Date()){const p=x=>String(x).padStart(2,'0');return{date:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`,heure:`${p(d.getHours())}:${p(d.getMinutes())}`,engin,horametre:valeur,id:nouvelId()}}
// Réussi seulement si le flux répond {"ok":true}, donc après l'écriture dans Excel
async function transmettre(flux,r){const a=new AbortController(),m=setTimeout(()=>a.abort(),60000);
 try{const q=await fetch(flux,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(r),signal:a.signal});
  if(!q.ok)throw Error('Refus du flux (code '+q.status+')');let j;try{j=await q.json()}catch{}
  if(!j||j.ok!==true)throw Error('Réponse du flux incorrecte')
 }catch(e){if(e instanceof TypeError||e.name==='AbortError')throw Error('Pas de réponse : réseau ou flux');throw e}finally{clearTimeout(m)}}
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
