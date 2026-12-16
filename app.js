(function(){
'use strict';
var $=function(id){return document.getElementById(id)}, on=function(id,fn){$(id).onclick=fn};
var minmax=function(v,a,b){return Math.max(a,Math.min(v,b))};
var msgTimer,reading=false,playing=false,frame=0,last=0,hold=0,counting=false,countId;
var pos=0,end=0,pxSec=1,duration=0,pauses=[],fade,lock=null,remote=null,connected=false;
var secret=location.hash.match(/^#controle=([a-f0-9]{64})$/);
var base={size:52,speed:125,margin:10,flip:false,guide:true,delay:3};
var key='tiagotilt.teleprompter.1', cfg={}, docs, current=0, opener;
function note(s){
 $('notice').textContent=s;$('notice').hidden=false;clearTimeout(msgTimer);
 msgTimer=setTimeout(function(){$('notice').hidden=true},3400);
}
function time(t){t=Math.max(0,Math.round(t));return Math.floor(t/60)+':'+('0'+t%60).slice(-2)}
function words(t){return (t.replace(/\[pausa\]/ig,' ').replace(/\*\*/g,'').match(/\S+/g)||[]).length}
function title(d){return d.name.trim()||'Sem título'}
function save(){
 docs[current]={name:$('title').value,text:$('script').value};
 try{
  localStorage.setItem(key,JSON.stringify({docs:docs,cfg:cfg,current:current}));
  $('saved').className='';$('saved').textContent='Salvo no aparelho';
 }catch(e){$('saved').className='warn';$('saved').textContent='Sem espaço · exporte o TXT'}
}
function fill(i){
 current=i;$('title').value=docs[i].name;$('script').value=docs[i].text;
 $('script').scrollTop=0;stats();
}
function stats(){
 var text=$('script').value,n=words(text);
 duration=n*60/cfg.speed;
 $('words').textContent=n+(n===1?' palavra':' palavras');
 $('estimate').textContent='≈ '+time(duration+2*(text.match(/\[pausa\]/ig)||[]).length);
 $('start').disabled=!n;save()
}
function markRange(el){el.style.setProperty('--val',(el.value-el.min)/(el.max-el.min)*100+'%')}
function settings(){
 Object.keys(base).forEach(function(k){
  var el=$(k);
  if(el.type==='checkbox')el.checked=cfg[k];
  else{el.value=cfg[k];if(el.type==='range')markRange(el)}
 });
 $('px').textContent=cfg.size+' px';$('pct').textContent=cfg.margin+'%';
 $('wpm').textContent=cfg.speed+' pal/min';$('rSpeed').textContent=cfg.speed;
 $('reader').classList.toggle('mirrored',cfg.flip);$('line').hidden=!cfg.guide;
 $('reader').querySelector('[data-act=mirror]').setAttribute('aria-pressed',cfg.flip);
 stats();
}
function dialog(id,label){
 opener=document.activeElement;
 ['list','link','tips'].forEach(function(k){$(k).hidden=k!==id});
 $('modalTitle').textContent=label;$('modal').hidden=false;$('close').focus()
}
function closeModal(){$('modal').hidden=true;if(opener)opener.focus()}
function add(name,text){
 docs.unshift({name:name,text:text});fill(0);$('title').focus()
}
function showList(){
 $('list').textContent='';
 docs.forEach(function(d,i){
  var row=document.createElement('div'),btn=document.createElement('button'),del=document.createElement('button');
  row.className='row';btn.textContent=title(d)+' · '+time(words(d.text)*60/cfg.speed+2*(d.text.match(/\[pausa\]/ig)||[]).length);
  if(i===current)btn.className='active';
  btn.onclick=function(){fill(i);closeModal()};
  del.className='icon';del.setAttribute('aria-label','Excluir '+title(d));
  del.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7M14 10v7"/></svg>';
  del.onclick=function(){
   if(!confirm('Excluir “'+title(d)+'” deste aparelho?'))return;
   docs.splice(i,1);if(!docs.length)docs.push({name:'',text:''});
   fill(Math.min(current-(current>i?1:0),docs.length-1));showList()
  };
  row.appendChild(btn);row.appendChild(del);$('list').appendChild(row)
 });
 dialog('list','Meus roteiros')
}
function tag(highlight){
 var a=$('script'),t=a.value,s=a.selectionStart,e=a.selectionEnd,w=t.slice(s,e);
 if(highlight&&!w){note('Selecione primeiro as palavras que deseja destacar.');return}
 var insert=highlight?(w.slice(0,2)==='**'&&w.slice(-2)==='**'?w.slice(2,-2):'**'+w+'**'):' [pausa] ';
 if(!highlight)s=e;
 a.value=t.slice(0,s)+insert+t.slice(e);a.focus();a.setSelectionRange(s+insert.length,s+insert.length);stats()
}
function download(){
 var t=$('script').value;
 if(!t){note('O roteiro ainda está vazio.');return}
 if(!('download' in document.createElement('a'))||/OS 12_/.test(navigator.userAgent)){
  var a=$('script');a.focus();a.select();a.setSelectionRange(0,t.length);
  try{if(document.execCommand('copy')){note('Texto copiado. Cole no Notas para guardar uma cópia.');return}}catch(e){}
  note('Texto selecionado. Toque em Copiar e cole no Notas.');return
 }
 var l=document.createElement('a');
 l.href=URL.createObjectURL(new Blob(['\ufeff',t],{type:'text/plain;charset=utf-8'}));
 l.download=title(docs[current]).replace(/[^\wÀ-ÿ -]/g,'_')+'.txt';
 document.body.appendChild(l);l.click();l.remove();setTimeout(function(){URL.revokeObjectURL(l.href)},8000)
}
function readfile(){
 var f=$('file').files[0];if(!f)return;$('file').value='';
 if(f.size>250000){note('Escolha um TXT de até 250 KB.');return}
 var r=new FileReader();r.onload=function(){add(f.name.replace(/\.txt$/i,''),String(r.result).replace(/^\ufeff/,''))};
 r.onerror=function(){note('Não consegui ler este arquivo.')};r.readAsText(f,'utf-8')
}
function render(){
 var block=$('scroll');block.textContent='';
 var parts=$('script').value.trim().split(/(\[pausa\]|\*\*)/ig),bold=false;
 parts.forEach(function(t){
  if(!t)return;
  if(t==='**'){bold=!bold;return}
  var el;
  if(t.toLowerCase()==='[pausa]'){el=document.createElement('em');el.textContent='Ⅱ 2s'}
  else if(bold){el=document.createElement('strong');el.textContent=t}
  else el=document.createTextNode(t);
  block.appendChild(el)
 })
}
function layout(){
 var el=$('scroll'),fraction=end?pos/end:0,w=$('reader').clientWidth,h=$('reader').clientHeight;
 var font=Math.min(cfg.size,Math.floor(w*(1-2*cfg.margin/100)/5.4)),line=font*1.34;
 el.style.fontSize=font+'px';el.style.margin='0 '+cfg.margin+'%';el.style.top=(h*.42-line/2)+'px';
 end=Math.max(line,el.offsetHeight-line*.20);
 pxSec=end/Math.max(1,duration);
 pauses=Array.prototype.map.call(el.querySelectorAll('em'),function(x){return Math.max(.01,x.offsetTop-line*.22)});
 pos=fraction*end;draw()
}
var lastProgress=-1;
function draw(){
 $('scroll').style.transform='translate3d(0,'+(-pos).toFixed(2)+'px,0)';
 var pct=Math.round(1000*pos/end);
 if(pct!==lastProgress||!playing){
  lastProgress=pct;$('seek').value=pct;markRange($('seek'));
  $('time').textContent=time(duration*(1-pos/end)+pauses.filter(function(v){return v>pos}).length*2);
 }
}
function keepAwake(){
 if(navigator.wakeLock&&!lock)navigator.wakeLock.request('screen').then(function(l){
  if(!reading){l.release();return}
  lock=l;l.addEventListener('release',function(){if(lock===l)lock=null})
 }).catch(function(){})
}
function ui(){
 $('reader').classList.remove('clean');clearTimeout(fade);
 if(playing)fade=setTimeout(function(){$('reader').classList.add('clean')},1650);
 $('readstatus').textContent=(counting?'Preparando':playing?'Lendo':pos>=end?'Fim do roteiro':'Pausado')+' · '+cfg.speed+' pal/min';
 $('toggle').innerHTML=(playing||counting)?'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 5v14M17 5v14"/></svg>':'<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3l15 9-15 9z"/></svg>';status()
}
function tick(ts){
 if(!playing)return;
 var delta=last?Math.max(0,Math.min((ts-last)/1000,.15)):0;last=ts;
 if(hold>0)hold=Math.max(0,hold-delta);
 else{
  var target=Math.min(end,pos+pxSec*delta);
  for(var j=0;j<pauses.length;j++){
   if(pauses[j]>pos&&pauses[j]<=target){target=pauses[j];hold=2;break}
  }
  pos=target;draw()
 }
 if(pos>=end){stop();return}
 frame=requestAnimationFrame(tick)
}
function stop(){
 playing=counting=false;clearTimeout(countId);cancelAnimationFrame(frame);$('count').hidden=true;ui()
}
function run(){
 if(pos>=end){pos=0;hold=0}
 counting=false;$('count').hidden=true;playing=true;last=0;keepAwake();ui();frame=requestAnimationFrame(tick)
}
function begin(){
 if(reading||$('start').disabled)return;
 if(!$('modal').hidden)closeModal();
 $('notice').hidden=true;reading=true;pos=hold=end=0;
 $('desk').hidden=true;$('reader').hidden=false;window.scrollTo(0,0);render();layout();keepAwake();
 var n=cfg.delay;
 if(!n){run();return}
 counting=true;ui();
 function step(){if(!n){run();return}$('count').hidden=false;$('count').textContent=n--;countId=setTimeout(step,1000)}
 step()
}
function exit(){
 reading=false;stop();$('reader').hidden=true;$('desk').hidden=false;
 if(lock){lock.release().catch(function(){});lock=null}
}
function jump(p){
 hold=0;pos=minmax(p,0,end);draw();ui()
}
function act(k){
 if(!reading){if(k==='toggle')begin();return}
 if(k==='toggle'){if(playing||counting)stop();else run()}
 else if(k==='exit')exit();
 else if(k==='home'){stop();jump(0)}
 else if(k==='prev'||k==='next')jump(pos+(k==='prev'?-5:5)*pxSec);
 else if(k==='less'||k==='more'){
  cfg.speed=minmax(cfg.speed+(k==='less'?-5:5),45,250);settings();pxSec=end/Math.max(1,duration);lastProgress=-1;draw();ui()
 }else if(k==='mirror'){cfg.flip=!cfg.flip;settings();ui()}
}
function status(){
 if(remote&&remote.send)remote.send({state:!reading?'editor':counting?'count':playing?'play':pos>=end?'end':'pause',speed:cfg.speed})
}
function linkState(s){
 connected=s==='paired';$('led').className=connected?'active':'';
 var label={paired:'Controle conectado',waiting:'Aguardando o outro aparelho…',connect:'Conectando…',retry:'Sem conexão. Tentando novamente…',error:'Indisponível. Use HTTPS e confira a conexão.'}[s];
 if(secret){
  $('sync').textContent=label;$('sync').className=connected?'':'down';
  Array.prototype.forEach.call($('hand').querySelectorAll('button'),function(b){b.disabled=!connected})
 }else{$('net').textContent=label;if(connected)status()}
}
function makeRemote(){
 if(location.protocol!=='https:'||!window.crypto||!crypto.subtle){
  if(!/^(localhost|127\.0\.0\.1)$/.test(location.hostname)){note('Abra a versão HTTPS publicada para parear o celular.');return}
 }
 var token=Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(32)),function(v){return ('0'+v.toString(16)).slice(-2)}).join('');
 var url=location.href.split(/[?#]/)[0]+'#controle='+token;
 $('pairURL').value=url;$('join').hidden=true;$('pairBox').hidden=false;
 var qr=new window.TiltQR(0,0);qr.addData(url);qr.make();
 var n=qr.getModuleCount(),canvas=$('qr');canvas.width=canvas.height=(n+8)*6;
 var c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,canvas.height);c.fillStyle='#000';
 for(var y=0;y<n;y++)for(var x=0;x<n;x++)if(qr.isDark(y,x))c.fillRect((4+x)*6,(4+y)*6,6,6);
 remote=window.TiltLink(token,false,linkState,function(m){if(m.cmd)act(m.cmd);status()})
}
function endRemote(){
 if(remote)remote.close();remote=null;connected=false;$('led').className='';
 $('pairBox').hidden=true;$('join').hidden=false;$('pairURL').value='';$('qr').width=1
}
function hand(){
 $('desk').hidden=true;$('hand').hidden=false;linkState('connect');
 remote=window.TiltLink(secret[1],true,linkState,function(m){
  var states={editor:'No editor',count:'Contagem',play:'Em leitura',pause:'Pausado',end:'Fim do roteiro'};
  if(!states[m.state])return;
  $('handstate').textContent=states[m.state];$('handInfo').textContent=m.speed+' palavras por minuto';
  $('action').textContent=({editor:'Iniciar leitura',play:'Pausar',pause:'Continuar',count:'Pausar',end:'Ler novamente'})[m.state]
 });
}
Array.prototype.forEach.call(document.querySelectorAll('[data-act]'),function(b){
 b.onclick=function(){var k=b.getAttribute('data-act');if(secret){if(connected)remote.send({cmd:k})}else act(k)}
});
if(secret){hand();return}
try{
 var db=JSON.parse(localStorage.getItem(key));
 if(db&&db.docs&&db.docs.length){docs=db.docs;current=db.current||0;cfg=db.cfg||{}}
}catch(e){}
if(!docs)docs=[{name:'Antes de gravar',text:'Olhe para a lente e respire fundo. O texto vai subir no seu ritmo.\n\nToque na tela para **pausar**. Toque de novo para continuar. [pausa]\n\nSe perder o ponto, arraste o texto com o dedo até encontrar a próxima frase.\n\nVai usar um vidro na frente da câmera? Ative **Espelhar texto** antes de começar.\n\nAgora é com você. Volte ao editor e toque em Novo para escrever o seu roteiro.'}];
Object.keys(base).forEach(function(k){
 if(cfg[k]===undefined)cfg[k]=base[k];
 var el=$(k);
 el[el.type==='range'?'oninput':'onchange']=function(){cfg[k]=el.type==='checkbox'?el.checked:+el.value;settings()}
});
fill(current);settings();
$('script').oninput=stats;$('title').oninput=save;
on('start',begin);on('library',showList);on('help',function(){dialog('tips','Como usar')});
on('new',function(){add('','')});on('import',function(){$('file').click()});$('file').onchange=readfile;
on('pauseTag',function(){tag(false)});on('bright',function(){tag(true)});
on('reset',function(){cfg=Object.assign({},base);settings()});on('export',download);
on('remote',function(){dialog('link','Controle pelo celular')});on('join',makeRemote);on('disconnect',endRemote);
on('pairURL',function(){this.select()});
on('close',closeModal);on('modal',function(e){if(e.target===$('modal'))closeModal()});
$('seek').oninput=function(){jump(this.value*end/1000)};
var gesture=null;
$('touch').addEventListener('touchstart',function(e){
 if(e.touches.length===1)gesture={y:e.touches[0].clientY,p:pos,moved:false}
},{passive:true});
$('touch').addEventListener('touchmove',function(e){
 if(!gesture)return;
 var dy=gesture.y-e.touches[0].clientY;
 if(Math.abs(dy)>7||gesture.moved){if(!gesture.moved){stop();gesture.moved=true}jump(gesture.p+dy)}
 e.preventDefault()
},{passive:false});
$('touch').addEventListener('touchend',function(e){
 if(gesture&&!gesture.moved)act('toggle');gesture=null;e.preventDefault()
},{passive:false});
on('touch',function(){act('toggle')});
window.addEventListener('keydown',function(e){
 if(!reading){if(e.key==='Escape'&&!$('modal').hidden)closeModal();return}
 var k={' ':'toggle',ArrowLeft:'prev',ArrowRight:'next',ArrowUp:'more',ArrowDown:'less',Home:'home',Escape:'exit',m:'mirror',MediaPlayPause:'toggle'}[e.key];
 if(k){e.preventDefault();if(!e.repeat||['prev','next','less','more'].indexOf(k)!==-1)act(k)}
});
function fit(){
 document.documentElement.style.setProperty('--height',window.innerHeight+'px');
 if(reading)layout()
}
window.addEventListener('resize',fit);fit();
document.addEventListener('visibilitychange',function(){if(document.hidden&&reading)stop()});
function offline(ok){
 $('offline').className=ok?'ok':'';
 $('offline').textContent=ok?'Disponível offline':location.protocol==='file:'?'Arquivo local':'Online'
}
offline(false);
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(function(){return navigator.serviceWorker.ready}).then(function(){
  return caches.match(new URL('./index.html',location.href).href)
 }).then(function(r){offline(!!r)}).catch(function(){offline(false)})
}
})();
