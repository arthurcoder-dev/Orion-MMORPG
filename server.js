const express=require('express'),http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const app=express(),srv=http.createServer(app),io=new (require('socket.io').Server)(srv,{maxHttpBufferSize:1e4});
app.use(express.static('public'));app.use('/vendor',express.static('node_modules/phaser/dist'));
app.get('/health',(q,r)=>r.send('ok'));
const dir=process.env.DATA_DIR||'data',file=path.join(dir,'db.json');fs.mkdirSync(dir,{recursive:true});
let db={accounts:{},guilds:{}};if(fs.existsSync(file))db=JSON.parse(fs.readFileSync(file));
const save=()=>{fs.writeFileSync(file+'.tmp',JSON.stringify(db));fs.renameSync(file+'.tmp',file)};
const RACES={humano:'alianca',elfo:'alianca',orc:'horda',mortovivo:'horda'};
const BONUS={humano:{hp:10},elfo:{mp:20},orc:{atk:3},mortovivo:{hp:5,mp:10}};
const CLASSES={guerreiro:{hp:130,mp:30,atk:14,range:80},mago:{hp:80,mp:120,atk:18,range:220},cacador:{hp:100,mp:60,atk:13,range:180},sacerdote:{hp:90,mp:100,atk:10,range:160}};
const online={},invites={};
const Q=[['Cace 3 lobos a leste','lobo',3,100,60],['Proteja a estrada: cace 6 lobos','lobo',6,200,100],['Derrote o Campeão Orc na floresta','orc',1,400,250]];
const isNight=()=>Date.now()/1000%600>=360;
const goal=c=>{const q=Q[c.step||0];return !q?'Campanha concluída':!c.quest?'Fale com o Capitão Aldren':c.quest.done?'Volte ao Capitão Aldren':q[0]+' ('+c.quest.kills+'/'+q[2]+')'};
const wolves=[0,1,2,3].map(i=>({id:i,x:1100+i*130,y:700+(i%2)*200,hp:50,max:50,k:'lobo'}));
wolves.push({id:4,x:1600,y:1500,hp:220,max:220,k:'orc'});
const clamp=v=>Math.max(20,Math.min(1980,Number(v)||0));
const near=(a,b,d)=>Math.hypot(a.x-b.x,a.y-b.y)<=d;
const pub=p=>({id:p.id,name:p.name,race:p.race,cls:p.cls,tint:p.tint,dir:p.dir,act:Date.now()<p.act,x:p.x,y:p.y,guild:p.guild});
const me=p=>({...pub(p),hp:p.hp,mp:p.mp,maxHp:p.maxHp,maxMp:p.maxMp,xp:p.c.xp,level:1+Math.floor(p.c.xp/100),gold:p.c.gold||0,pots:p.c.pots||0,up:p.c.up||0,goal:goal(p.c)});
io.on('connection',s=>{
 let p;const say=t=>s.emit('chat',{from:'Sistema',text:t});
 s.on('join',(d,cb)=>{
  if(typeof cb!=='function'||p)return;d=d||{};
  const name=String(d.name||''),pass=String(d.pass||'');
  if(!/^[A-Za-z0-9]{3,14}$/.test(name)||pass.length<4||pass.length>64)return cb({error:'Nome: 3 a 14 letras ou números. Senha: 4 ou mais caracteres.'});
  const key='u:'+name.toLowerCase();let a=db.accounts[key];
  const hash=salt=>crypto.scryptSync(pass,salt,32).toString('hex');
  if(a){if(hash(a.salt)!==a.hash)return cb({error:'Senha incorreta para este nome.'});}
  else{
   if(!Object.hasOwn(RACES,d.race)||!Object.hasOwn(CLASSES,d.cls))return cb({error:'Escolha raça e classe.'});
   const salt=crypto.randomBytes(16).toString('hex');
   a=db.accounts[key]={salt,hash:hash(salt),char:{name,race:d.race,cls:d.cls,tint:/^#[0-9a-f]{6}$/i.test(d.tint)?d.tint:'#ffffff',x:500,y:500,xp:0,quest:null,guild:null}};save();
  }
  const c=a.char;if(Object.values(online).some(o=>o.c===c))return cb({error:'Este personagem já está conectado.'});
  const k=CLASSES[c.cls],b=BONUS[c.race];
  p={id:s.id,c,name:c.name,race:c.race,cls:c.cls,tint:c.tint,x:c.x,y:c.y,guild:c.guild,maxHp:k.hp+(b.hp||0),maxMp:k.mp+(b.mp||0),atk:k.atk+(b.atk||0),range:k.range,t:Date.now(),hit:0};
  p.hp=p.maxHp;p.mp=p.maxMp;online[s.id]=p;if(p.guild)s.join('g:'+p.guild);
  cb({me:me(p),faction:RACES[c.race]});
 });
 s.on('move',d=>{if(!p||!d)return;const now=Date.now(),max=260*Math.min(now-p.t,250)/1000+8;p.t=now;
  const dx=clamp(d.x)-p.x,dy=clamp(d.y)-p.y,k=Math.min(1,max/(Math.hypot(dx,dy)||1));p.x+=dx*k;p.y+=dy*k;p.dir=[0,1,2,3].includes(d.dir)?d.dir:0;});
 s.on('attack',()=>{if(!p||Date.now()-p.hit<700)return;p.hit=Date.now();p.act=p.hit+250;
  const w=wolves.find(w=>w.hp>0&&near(w,p,p.range));if(!w)return;
  const magic=p.cls!=='guerreiro'&&p.mp>=5;if(magic)p.mp-=5;
  w.hp-=(magic||p.cls==='guerreiro'?p.atk:4)+4*(p.c.up||0);
  if(w.hp<=0){p.c.xp+=w.k==='orc'?100:20;p.c.gold=(p.c.gold||0)+(w.k==='orc'?80:10)*(isNight()?2:1);const q=p.c.quest,m=Q[p.c.step||0];if(q&&!q.done&&m[1]===w.k&&++q.kills>=m[2]){q.done=true;say('Missão pronta: volte ao Capitão Aldren.')}save();
   setTimeout(()=>{w.hp=w.max},8000);}
  s.emit('me',me(p));});
 s.on('npc',()=>{if(!p)return;const c=p.c,at=(x,y)=>near(p,{x,y},100);c.gold=c.gold||0;
  if(at(380,600)){if(c.gold<20)return say('Poção custa 20 de ouro.');c.gold-=20;c.pots=(c.pots||0)+1;say('Você comprou uma poção.')}
  else if(at(820,600)){const u=c.up||0,cost=50*(u+1);if(u>=3)return say('Sua arma já está +3.');if(c.gold<cost)return say('O aprimoramento custa '+cost+' de ouro.');c.gold-=cost;c.up=u+1;say('Arma aprimorada para +'+c.up)}
  else if(at(600,420)){const i=c.step||0,m=Q[i];if(!m)return say('Você concluiu a campanha.');
   if(!c.quest){c.quest={kills:0};say('Capitão Aldren: '+m[0]+'.')}else if(c.quest.done){c.xp+=m[3];c.gold+=m[4];c.step=i+1;c.quest=null;say('Missão entregue: +'+m[3]+' XP, +'+m[4]+' ouro.')}else say('Missão em andamento.')}
  else return say('Chegue mais perto de um NPC.');
  save();s.emit('me',me(p));});
 s.on('potion',()=>{if(!p||!(p.c.pots>0)||p.hp>=p.maxHp)return;p.c.pots--;p.hp=Math.min(p.maxHp,p.hp+50);save();s.emit('me',me(p));});
 s.on('chat',t=>{if(!p||typeof t!=='string'||!(t=t.trim().slice(0,160))||Date.now()-(p.ct||0)<500)return;p.ct=Date.now();
  const [cmd,...rest]=t.split(' '),arg=rest.join(' ').trim();
  const enter=(sock,o,g)=>{o.guild=o.c.guild=g;sock.join('g:'+g);save();sock.emit('chat',{from:'Sistema',text:'Você entrou em '+g})};
  if(cmd==='/criar'){if(p.guild||!/^[\p{L}\d ]{3,20}$/u.test(arg)||Object.hasOwn(db.guilds,'g:'+arg.toLowerCase()))return say('Nome inválido, em uso, ou você já tem guilda.');db.guilds['g:'+arg.toLowerCase()]={name:arg,leader:p.name};return enter(s,p,arg)}
  if(cmd==='/convidar'){const o=Object.values(online).find(o=>o.name===arg);if(!p.guild||!o||o.guild||RACES[o.race]!==RACES[p.race])return say('Só é possível convidar alguém online, sem guilda e da sua facção.');invites[o.id]=p.guild;io.to(o.id).emit('chat',{from:'Sistema',text:p.name+' convidou você para '+p.guild+'. Digite /aceitar'});return say('Convite enviado.')}
  if(cmd==='/aceitar'){const g=invites[s.id];if(!g||p.guild)return say('Nenhum convite pendente.');delete invites[s.id];return enter(s,p,g)}
  if(cmd==='/g'){if(p.guild&&arg)io.to('g:'+p.guild).emit('chat',{from:'[Guilda] '+p.name,text:arg});return}
  io.emit('chat',{from:p.name,text:t});});
 s.on('disconnect',()=>{if(!p)return;p.c.x=p.x;p.c.y=p.y;delete online[s.id];delete invites[s.id];save();});
});
let n=0;setInterval(()=>{n++;const list=Object.values(online);
 for(const w of wolves){if(w.hp<=0)continue;const t=list.find(p=>near(p,w,150));
  if(t){const d=Math.hypot(t.x-w.x,t.y-w.y)||1;w.dir=Math.abs(t.x-w.x)>Math.abs(t.y-w.y)?(t.x<w.x?1:2):(t.y<w.y?3:0);if(d>40){w.x+=(t.x-w.x)/d*6;w.y+=(t.y-w.y)/d*6}
   else if(n%12===0){t.hp-=6;if(t.hp<=0){t.hp=t.maxHp;t.x=t.y=500;io.to(t.id).emit('respawn',{x:500,y:500})}io.to(t.id).emit('me',me(t))}}}
 if(n%20===0)for(const p of list){p.mp=Math.min(p.maxMp,p.mp+4);p.hp=Math.min(p.maxHp,p.hp+2);io.to(p.id).emit('me',me(p))}
 io.emit('state',{players:list.map(pub),wolves,night:isNight()});},75);
srv.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('online'));
