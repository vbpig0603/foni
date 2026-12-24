const S=require('./sim.js'),{W}=S,at=(x,y)=>y*W+x;
function run(seed,play,max=2400){const s=S.create(seed);let log=[],q=play?plan():[];
 for(let n=0;n<max*10&&!s.over;n++){S.step(s);
  if(play){if(s.offer)S.recruit(s,0);s.p.forEach(p=>p.pt&&S.train(p,['run','dig','build','lung'][p.lv%4]))}
  if(n%10===0&&q.length&&q[0].if(s)){const r=q.shift();const e=r.do(s);log.push(`@${s.t|0} `+r.n+':'+(e||[]).filter(Boolean))}
  if(n%2000===0||(s.won&&!s._w)||s.over){s._w=s.won;
   log.push(`t${s.t|0} g${s.goal} dug${s.stat.dug} j${s.j.length} ${['e','w','d','h'].map(k=>k+(S.total(s,k)|0))} loop ${['o','w','f','e'].map(k=>k+S.loop(s,k).toFixed(2))} pod o${s.o[S.POD]|0} c${s.c[S.POD]|0} T${s.T[S.POD].toFixed(0)} ${Object.entries(s.r).map(([k,v])=>k+(v|0)).join(' ')} | ${s.p.map(p=>p.dead?'DEAD':[p.breath,p.food,p.stam,p.mood,p.hp].map(v=>v|0).join('/')+p.say).join(' ; ')} ## ${s.b.filter(b=>b.why&&!/待命/.test(b.why)).map(b=>b.t+b.why)} J ${s.j.slice(0,3).map(j=>S.xy(j.i)+(j.t||'dig')+j.why)}`)}
  if(s.won&&!s._wt)s._wt=s.t;if(s.won&&s.t>s._wt+200)break}
 return{s,log}}
function plan(){const O=(s,k,x,y,t)=>S.order(s,k,at(x,y),t);
 const rect=(s,x0,y0,x1,y1)=>{for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(s.g[at(x,y)])O(s,'dig',x,y)};
 const hl=(s,t,x0,x1,y)=>{for(let x=x0;x<=x1;x++)O(s,'build',x,y,t)},vl=(s,t,x,y0,y1)=>{for(let y=y0;y<=y1;y++)O(s,'build',x,y,t)};
 return[
 {n:'start',if:s=>s.t>3,do:s=>{hl(s,'e',25,29,21);rect(s,43,22,46,23);return[O(s,'build',27,23,'oxy'),O(s,'build',25,23,'crank')]}},
 {n:'beds',if:s=>s.goal>=2,do:s=>[O(s,'build',35,23,'bed'),O(s,'build',37,23,'bed'),O(s,'build',39,23,'bed')]},
 {n:'shaft',if:s=>s.goal>=3,do:s=>{vl(s,'ladder',34,24,30);rect(s,23,28,33,30);rect(s,15,28,22,30)}},
 {n:'water',if:s=>s.r.ice>15&&s.r.copper>30,do:s=>{hl(s,'w',23,24,21);hl(s,'e',23,24,21);vl(s,'w',23,22,30);vl(s,'e',24,22,30);hl(s,'w',16,22,30);hl(s,'e',22,23,30);hl(s,'w',24,30,30);hl(s,'e',25,30,30);return[O(s,'build',23,23,'melt'),O(s,'build',19,30,'farm'),O(s,'build',17,30,'farm')]}},
 {n:'loo',if:s=>s.goal>=5&&s.r.copper>30,do:s=>{hl(s,'w',17,22,22);hl(s,'e',18,23,21);hl(s,'d',18,21,23);return[O(s,'build',18,23,'pure'),O(s,'build',21,23,'toilet')]}},
 {n:'grow',if:s=>s.goal>=6&&s.r.copper>25,do:s=>[O(s,'build',25,30,'grow'),O(s,'build',21,30,'farm')]},
 {n:'oxy2',if:s=>s.r.copper>30,do:s=>[O(s,'build',29,30,'oxy')]},
 {n:'copper',if:s=>s.ran.grow,do:s=>{rect(s,43,20,47,23);rect(s,22,26,26,27);rect(s,35,28,42,30)}},
 {n:'grow2',if:s=>s.r.copper>=60,do:s=>[O(s,'build',27,30,'grow'),O(s,'build',15,30,'farm')]},
 {n:'elec',if:s=>s.r.copper>=70,do:s=>{hl(s,'e',31,40,30);hl(s,'w',31,37,30);hl(s,'h',36,40,29);return[O(s,'build',36,30,'elec'),O(s,'build',38,30,'hgen')]}},
 ]}
if(process.argv[2]=='dump'){const {s}=run(7,1,+process.argv[3]);require('fs').writeFileSync(process.argv[4],JSON.stringify(S.save(s)));process.exit()}
for(const [n,seed,p] of [['idle',7,0],['play',7,1],['play',3,1],['play',99,1]]){const t=Date.now(),r=run(seed,p);console.log('==',n,seed,'won',r.s.won,r.s._wt|0,'over',r.s.over,r.s.t|0,'lost',r.s.stat.lost,'ms/step',((Date.now()-t)/r.s.n).toFixed(3));if(n=='idle'||seed==7)console.log(r.log.slice(0,30).join('\n'))}
