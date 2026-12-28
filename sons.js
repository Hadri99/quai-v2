// Sons d'alerte. Une note : [début s, fréquence Hz, durée s, volume, forme, fréquence de fin]. Un cycle dure 3,6 s puis recommence.
// Volumes égalisés (gain) pour comparer les sons à niveau égal.
// Évités volontairement : le bip grave répété d'un recul d'engin et les deux tons alternés d'une alarme d'évacuation.
const accord=(t,fs,d,v,f='triangle')=>fs.map(([h,k])=>[t,h,d,v*k,f]);
const cloche=(t,f,v)=>[[1,1,1.5],[2,.6,1.1],[2.76,.45,.7],[4.07,.25,.35]].map(([m,k,d])=>[t,f*m,d,v*k,'sine']);
const SONS=[
 {id:'carillon',gain:1.17,nom:'Carillon',texte:'Trois notes qui montent. Le son actuel.',notes:[0,1,2].flatMap(n=>[784,988,1319].flatMap((f,i)=>accord(n+i*.17,[[f,1],[f*2,.45]],i===2?.5:.16,.8)))},
 {id:'cloche',gain:0.7,nom:'Cloche d’atelier',texte:'Deux coups de cloche francs, longs à s’éteindre.',notes:[0,.45,1.8,2.25].flatMap((t,i)=>cloche(t,i%2?1175:988,.8))},
 {id:'klaxon',gain:0.73,nom:'Double klaxon',texte:'« Tut-tut » grave et net.',notes:[0,.28,1.8,2.08].flatMap(t=>accord(t,[[622,1],[784,.9],[1568,.35]],.2,.5,'square'))},
 {id:'telephone',gain:1.23,nom:'Sonnerie rétro',texte:'Vieux téléphone : dring… dring.',notes:[0,1.8].flatMap(t=>Array.from({length:20},(_,n)=>accord(t+n*.05,[[n%2?1760:1480,1],[n%2?3520:2960,.3]],.06,.7)).flat())},
 {id:'siffle',gain:0.36,nom:'Sifflet montant',texte:'Deux sifflements qui montent. Plus aigu.',notes:[0,.5,1.8,2.3].flatMap(t=>[[t,1200,.34,.8,'sine',2400],[t,1206,.34,.35,'triangle',2412]])},
 {id:'fanfare',gain:1.35,nom:'Petite fanfare',texte:'Quatre notes joyeuses, comme une annonce en gare.',notes:[0,1.8].flatMap(t=>[[0,1047,.16],[.18,1047,.16],[.36,1568,.2],[.6,2093,.6]].flatMap(([d,f,l])=>accord(t+d,[[f,1],[f*1.5,.35],[f/2,.3]],l,.7)))}];
// Joue un cycle et rend la fonction qui le coupe net
function jouerSon(ctx,son,sortie=ctx.destination){const z=ctx.createDynamicsCompressor(),m=ctx.createGain();m.gain.value=son.gain||1;m.connect(z).connect(sortie);
 for(const[d,f,l,v,forme,fin]of son.notes){const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+.03+d;o.type=forme;o.frequency.setValueAtTime(f,t);if(fin)o.frequency.exponentialRampToValueAtTime(fin,t+l);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.012);if(forme==='square'||fin)g.gain.setValueAtTime(v,t+l*.8);g.gain.exponentialRampToValueAtTime(.0001,t+l);o.connect(g).connect(m);o.start(t);o.stop(t+l+.03)}
 return()=>z.disconnect()}
