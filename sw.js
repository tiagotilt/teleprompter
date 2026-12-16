'use strict';
var prefix='tiagotilt-prompter-',cacheName=prefix+'1';
var assets=['./','./index.html','./estilo.css','./app.js','./controle.js','./qr.js','./app.webmanifest','./icone.svg','./icone.png'];
self.addEventListener('install',function(e){
 e.waitUntil(caches.open(cacheName).then(function(cache){return cache.addAll(assets)}).then(function(){return self.skipWaiting()}))
});
self.addEventListener('activate',function(e){
 e.waitUntil(caches.keys().then(function(keys){
  return Promise.all(keys.filter(function(k){return k.indexOf(prefix)===0&&k!==cacheName}).map(function(k){return caches.delete(k)}))
 }).then(function(){return self.clients.claim()}))
});
self.addEventListener('fetch',function(e){
 var url=new URL(e.request.url);
 if(e.request.method!=='GET'||url.href.indexOf(self.registration.scope)!==0)return;
 e.respondWith(caches.open(cacheName).then(function(c){
  return c.match(e.request,{ignoreSearch:true}).then(function(r){
   if(r)return r;
   if(e.request.mode==='navigate')return c.match('./index.html');
   return fetch(e.request)
  })
 }))
});
