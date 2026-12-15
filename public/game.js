const $=id=>document.getElementById(id),socket=io(),ents={};let me,scene,creds,joy={x:0,y:0},state={players:[],wolves:[]};
const sound=n=>{const a=new Audio('assets/'+n+'.mp3');a.loop=n==='music';a.play().catch(()=>{})};
function hud(m){$('who').textContent=m.name+' · Nv '+m.level+' · '+m.gold+' ouro · arma +'+m.up;
 $('hp').style.height=100*m.hp/m.maxHp+'%';$('mp').style.height=100*m.mp/m.maxMp+'%';$('xp').style.width=m.xp%100+'%';
 $('pot').textContent='Poção (1): '+m.pots;$('quest').textContent=m.goal}
const NPCS=[['cap',600,420,'! Capitão Aldren\nE: missão'],['alq',380,600,'Alquimista\nE: poção, 20 ouro'],['fer',820,600,'Ferreiro\nE: aprimorar arma']];
const face=(dx,dy)=>Math.abs(dx)>Math.abs(dy)?(dx<0?1:2):(dy<0?3:0);
$('f').onsubmit=e=>{e.preventDefault();creds={};for(const k of ['name','pass','race','cls','tint'])creds[k]=$(k).value;
 socket.emit('join',creds,r=>{if(r.error)return $('err').textContent=r.error;me=r.me;$('login').remove();document.body.className='on';hud(me);start();sound('music')})};
socket.on('connect',()=>{if(me)socket.emit('join',creds,r=>{if(r.me){me.id=r.me.id;hud(r.me)}else location.reload()})});
// Arte e sons vêm só de arquivos em assets/ (Higgsfield). Sem o arquivo, aparece apenas o nome.
const IMG=['humano','elfo','orc','mortovivo','lobo','npc'],TILE=['grama','pedra','agua','arvore','casa'];
function start(){new Phaser.Game({parent:'game',width:innerWidth,height:innerHeight,backgroundColor:'#2c3850',scale:{mode:Phaser.Scale.RESIZE},scene:{
 preload(){this.load.on('loaderror',f=>placeholder(this,f.key));IMG.forEach(k=>this.load.spritesheet(k,'assets/'+k+'.png',{frameWidth:128,frameHeight:128}));TILE.forEach(k=>this.load.image(k,'assets/'+k+'.png'))},
 create(){scene=this;const t=this.textures;
  if(t.exists('grama'))this.add.tileSprite(1000,1000,2000,2000,'grama');
  if(t.exists('pedra'))this.add.tileSprite(500,500,480,360,'pedra');
  if(t.exists('agua'))this.add.tileSprite(300,1500,400,300,'agua');
  if(t.exists('casa'))this.add.image(380,370,'casa');
  if(t.exists('arvore'))for(let i=0;i<20;i++)this.add.image(150+(i*397)%1750,900+(i*233)%950,'arvore');
  IMG.forEach(k=>{if(t.exists(k)&&t.get(k).frameTotal>2)this.anims.create({key:k,frames:this.anims.generateFrameNumbers(k),frameRate:8,repeat:-1})});
    this.cameras.main.setBounds(0,0,2000,2000);this.keys=this.input.keyboard.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT,SPACE,E,ONE',false)},
 update(_,dt){const k=this.keys,typing=document.activeElement===$('msg');
  let x=joy.x,y=joy.y;if(!typing){x+=(k.D.isDown||k.RIGHT.isDown)-(k.A.isDown||k.LEFT.isDown);y+=(k.S.isDown||k.DOWN.isDown)-(k.W.isDown||k.UP.isDown);
   if(Phaser.Input.Keyboard.JustDown(k.SPACE))attack();if(Phaser.Input.Keyboard.JustDown(k.E))socket.emit('npc')}
  const l=Math.max(1,Math.hypot(x,y)),v=200*Math.min(dt,100)/1000;me.x=Phaser.Math.Clamp(me.x+x/l*v,20,1980);me.y=Phaser.Math.Clamp(me.y+y/l*v,20,1980);
  const ptr=this.input.activePointer.positionToCamera(this.cameras.main);
  if(!matchMedia('(pointer:coarse)').matches)me.dir=face(ptr.x-me.x,ptr.y-me.y);else if(x||y)me.dir=face(x,y);
  if(!typing&&Phaser.Input.Keyboard.JustDown(k.ONE))socket.emit('potion');
  const seen={};for(const [id,nx,ny,t] of NPCS){seen[id]=1;draw(id,{x:nx,y:ny},'npc',t,null,Math.hypot(me.x-nx,me.y-ny)<200?face(me.x-nx,me.y-ny):0)}
  for(const p of state.players){const self=p.id===me.id;seen[p.id]=1;
   const c=draw(p.id,self?me:p,p.race,(p.guild?'<'+p.guild+'>\n':'')+p.name,p.tint,self?me.dir:p.dir,self?Date.now()<me.swing:p.act);if(self)this.cameras.main.startFollow(c)}
  for(const w of state.wolves)if(w.hp>0){seen['w'+w.id]=1;draw('w'+w.id,w,w.k,(w.k==='orc'?'Campeão Orc ':'Lobo ')+w.hp,null,w.dir)}
  for(const id in ents)if(!seen[id]){ents[id].destroy();delete ents[id]}}}})}
// Gráficos temporários: usados só quando o .png não carrega.
function placeholder(s,k){if(!IMG.includes(k)&&!TILE.includes(k)||s.textures.exists(k))return;
 const g=s.make.graphics({add:false}),C=(c,x,y,r)=>g.fillStyle(c).fillCircle(x,y,r),R=(c,x,y,w,h)=>g.fillStyle(c).fillRect(x,y,w,h),
 T=(c,...v)=>g.fillStyle(c).fillTriangle(...v);let w=128,h=128;
 if(k==='grama'){R(0x4f7a3a,0,0,128,128);for(let i=0;i<40;i++)R(i%2?0x5c8a43:0x446b33,(i*53)%124,(i*29)%120,3,7)}
 else if(k==='pedra'){R(0x55585f,0,0,128,128);for(let y=0;y<4;y++)for(let x=0;x<4;x++)R((x+y)%2?0x8a8d93:0x7c8087,x*32+2,y*32+2,28,28)}
 else if(k==='agua'){R(0x2f6690,0,0,128,128);for(let i=0;i<10;i++)R(0x6aa8cc,(i*47)%100,i*13+3,24,3)}
 else if(k==='arvore'){R(0x6b4a2b,56,76,16,44);C(0x234d27,64,54,44);C(0x2f6b34,52,42,28)}
 else if(k==='casa'){w=h=256;R(0xb89b72,40,110,176,120);T(0x8c3b32,20,120,128,24,236,120);R(0x4a3020,108,160,40,70);R(0xf0d58a,62,142,28,28);R(0xf0d58a,166,142,28,28)}
 else if(k==='lobo'){C(0x1d1f24,60,76,34);C(0x6d717a,60,72,32);C(0x80858f,92,56,22);T(0x80858f,76,44,80,16,92,38);T(0x80858f,94,38,112,18,110,48);T(0x6d717a,34,66,6,40,30,88);C(0xffd23f,100,52,4);for(const x of[38,56,74,88])R(0x4b4e55,x,94,9,22)}
 else{const c={humano:0x3566b8,elfo:0x2f8f6b,orc:0x8a3b2e,mortovivo:0x5b4a78,npc:0xd9a93f}[k],pele={orc:0x6f9a45,mortovivo:0xa9b8a0}[k]||0xe0b48c;
  R(0x22252c,44,96,16,24);R(0x22252c,68,96,16,24);g.fillStyle(c).fillRoundedRect(34,54,60,50,14);C(pele,64,40,24);C(0x1b1b1b,55,40,4);C(0x1b1b1b,73,40,4);
  if(k==='elfo'){T(pele,44,32,18,20,42,48);T(pele,84,32,110,20,86,48)}
  if(k==='npc'){R(0xffe45c,106,8,12,34);C(0xffe45c,112,54,7)}}
 g.generateTexture(k,w,h);g.destroy()}
function draw(id,pos,key,label,tint,dir=0,act){let c=ents[id];
 if(!c){c=ents[id]=scene.add.container(pos.x,pos.y);
  if(scene.textures.exists(key)){c.s=scene.add.sprite(0,0,key).setDisplaySize(64,64);if(tint)c.s.setTint(parseInt(tint.slice(1),16));c.add(c.s)}
  c.t=scene.add.text(0,-48,'',{fontSize:'14px',color:'#ffd56a',stroke:'#000',strokeThickness:3,align:'center'}).setOrigin(.5);c.add(c.t)}
 if(Math.hypot(pos.x-c.x,pos.y-c.y)>1)c.moved=Date.now();const walk=Date.now()-(c.moved||0)<150;
 if(c.s){const n=scene.textures.get(key).frameTotal;
  if(n>16)c.s.setFrame(dir*4+(act?3:walk?1+(Date.now()/160&1):0));
  else if(scene.anims.exists(key)){if(walk)c.s.play(key,true);else c.s.stop()}}
 c.setPosition(pos.x,pos.y).setDepth(pos.y);c.t.setText(label);return c}
function attack(){me.swing=Date.now()+250;socket.emit('attack');sound('attack')}
socket.on('state',s=>{state=s;document.body.classList.toggle('night',s.night);if(!me)return;$('map').replaceChildren(...s.players.map(p=>{const i=document.createElement('i');i.style.cssText=`left:${p.x/19}px;top:${p.y/19}px;${p.id===me.id?'background:#d9a93f':''}`;return i}))});
socket.on('me',m=>{if(me)hud(m)});
socket.on('respawn',p=>Object.assign(me,p));
socket.on('chat',m=>{const d=document.createElement('div');d.textContent=m.from+': '+m.text;$('log').append(d);while($('log').children.length>60)$('log').firstChild.remove();$('log').scrollTop=1e6});
setInterval(()=>{if(me)socket.emit('move',{x:me.x,y:me.y,dir:me.dir})},75);
$('msg').onkeydown=e=>{if(e.key==='Enter'&&$('msg').value){socket.emit('chat',$('msg').value);$('msg').value=''}};
$('atk').onpointerdown=attack;$('pot').onclick=()=>socket.emit('potion');$('talk').onpointerdown=()=>{socket.emit('npc');sound('click')};
const J=$('joy'),mv=e=>{const r=J.getBoundingClientRect();joy={x:Phaser.Math.Clamp((e.clientX-r.x-60)/45,-1,1),y:Phaser.Math.Clamp((e.clientY-r.y-60)/45,-1,1)}};
J.onpointerdown=e=>{J.setPointerCapture(e.pointerId);mv(e)};J.onpointermove=e=>{if(J.hasPointerCapture(e.pointerId))mv(e)};J.onpointerup=J.onpointercancel=()=>joy={x:0,y:0};
