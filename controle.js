/* MQTT 3.1.1 over WSS. A new secret lives only in the QR fragment.
   Only encrypted playback commands, status and heartbeats cross the relay. */
(function(){
'use strict';
function bytes(s){var a=[];for(var i=0;i<s.length;i++)a.push(s.charCodeAt(i));return a}
function string(s){return [s.length>>8,s.length&255].concat(bytes(s))}
function join(arr){return Array.prototype.slice.call(arr)}
function hex(a){return join(a).map(function(b){return ('0'+b.toString(16)).slice(-2)}).join('')}
function random(n){return crypto.getRandomValues(new Uint8Array(n))}
function packet(type,data){
 var top=[type],n=data.length;
 do{var b=n%128;n=Math.floor(n/128);top.push(b|(n?128:0))}while(n);
 return new Uint8Array(top.concat(data))
}
window.TiltLink=function(token,hand,notify,receive){
 var ws,topic,key,stopped=false,ready=false,paired=false,retry,timer,seen=0,lastState='',counter=0,peer='',seq=0,me;
 var role=hand?'h':'d',connection=0,buffer=[],out=Promise.resolve(),incoming=Promise.resolve();
 function state(v){if(v!==lastState){lastState=v;notify(v)}}
 function send(obj){
  if(!ready||stopped)return;
  var iv=random(12),n=connection;
  var data=new Uint8Array(bytes(JSON.stringify({from:role,instance:me,reply:peer,no:++counter,info:obj})));
  out=out.then(function(){return crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,data)}).then(function(buf){
   if(ready&&n===connection&&!stopped&&ws.readyState===1)ws.send(packet(48,string(topic).concat(join(iv),join(new Uint8Array(buf)))))
  }).catch(function(){if(ws)ws.close()})
 }
 function message(raw){
  if(raw.length<30||raw.length>1024)return;
  var n=connection;
  incoming=incoming.then(function(){
   return crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12)},key,raw.slice(12))
  }).then(function(buf){
   if(stopped||n!==connection)return;
   var m=JSON.parse(String.fromCharCode.apply(null,new Uint8Array(buf)));
   if(m.from===role||!m.instance||!m.info)return;
   if(m.instance!==peer){
    if(!m.info.hello&&!m.info.ping)return;
    peer=m.instance;seq=0;paired=false;send({ping:1})
   }
   if(m.no<=seq)return;seq=m.no;
   if(m.reply!==me){if(m.info.hello)send({ping:1});return}
   seen=Date.now();
   if(!paired){paired=true;state('paired');send({ping:1})}
   if(m.info.hello||m.info.ping)return;
   receive(m.info)
  }).catch(function(){/* Ignore unrelated or invalid packets. */})
 }
 function parse(){
  while(buffer.length>=2){
   var i=1,len=0,m=1,b;
   do{if(i>=buffer.length)return;b=buffer[i++];len+=(b&127)*m;m*=128;if(i>5||len>8192){ws.close();return}}while(b&128);
   if(buffer.length<i+len)return;
   var head=buffer[0],body=buffer.slice(i,i+len);buffer=buffer.slice(i+len);
   if(head===32){
    if(body[1]!==0){ws.close();return}
    ws.send(packet(130,[0,1].concat(string(topic),[0])))
   }else if(head===144){
    if(body[2]!==0){ws.close();return}
    ready=true;state('waiting');send({hello:1})
   }else if(head===48&&ready){
    var offset=2+body[0]*256+body[1];if(offset===topic.length+2)message(new Uint8Array(body.slice(offset)))
   }
  }
 }
 function connect(){
  if(stopped)return;
  connection++;var id=connection;
  ready=paired=false;peer='';me=hex(random(10));buffer=[];seen=Date.now();
  state('connect');
  ws=new WebSocket('wss://broker.emqx.io:8084/mqtt','mqtt');
  ws.binaryType='arraybuffer';
  ws.onopen=function(){ws.send(packet(16,string('MQTT').concat([4,2,0,35],string('tt'+hex(random(9))))))};
  ws.onmessage=function(e){if(id!==connection||stopped)return;buffer=buffer.concat(join(new Uint8Array(e.data)));parse()};
  ws.onerror=function(){state('retry')};
  ws.onclose=function(){
   clearInterval(timer);ready=paired=false;
   if(!stopped){state('retry');retry=setTimeout(connect,4200)}
  };
  timer=setInterval(function(){
   if(!ready){if(Date.now()-seen>14500)ws.close();return}
   if(paired&&Date.now()-seen>15500){paired=false;state('waiting')}
   ws.send(packet(192,[]));send(paired?{ping:1}:{hello:1})
  },5500)
 }
 function close(){
  stopped=true;ready=paired=false;connection++;
  clearTimeout(retry);clearInterval(timer);if(ws)ws.close()
 }
 if(!window.crypto||!crypto.subtle){state('error');return {send:send,close:close}}
 var raw=new Uint8Array(token.match(/../g).map(function(x){return parseInt(x,16)}));
 Promise.all([crypto.subtle.digest('SHA-256',raw),crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt'])]).then(function(r){
  key=r[1];topic='tilt/1/'+hex(new Uint8Array(r[0]).slice(0,18));connect()
 }).catch(function(){state('error')});
 return {send:send,close:close}
}
})();
