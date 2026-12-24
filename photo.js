// Fil à part : ajoute le bandeau (date, site, camion) et compresse la photo sans bloquer l'écran
onmessage=async e=>{const{n,image:i,b,texte}=e.data;
 try{const w=i.width,h=i.height,c=new OffscreenCanvas(w,h+b),g=c.getContext('2d',{alpha:false});g.drawImage(i,0,0);i.close();
  g.fillStyle='#000';g.fillRect(0,h,w,b);g.fillStyle='#fff';g.font=`bold ${Math.round(b*.6)}px sans-serif`;g.textBaseline='middle';g.fillText(texte,b*.4,h+b/2,w-b*.8);
  postMessage({n,blob:await c.convertToBlob({type:'image/jpeg',quality:.88})})
 }catch{postMessage({n})}};
// Vérifie au démarrage que ce téléphone sait le faire, sinon l'app garde l'autre méthode
(async()=>{try{const c=new OffscreenCanvas(8,8);c.getContext('2d').fillRect(0,0,8,8);const b=await c.convertToBlob({type:'image/jpeg'});if(b.size)postMessage({pret:true})}catch{}})();
