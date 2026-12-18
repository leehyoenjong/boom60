// Assets belong to this PWA only. Wait for existing windows to finish a game
// before activating a new release, so updates do not interrupt a hand.
const prefix='boom60-win-'+encodeURIComponent(self.registration.scope)+'-'
const cacheName=prefix+'25070916cb99dd'
const resolve=path=>new URL(path,self.registration.scope).href
const paths=[
  "app.mjs",
  "art.mjs",
  "art/back-berry.svg",
  "art/back-cosmos.svg",
  "art/back-tide.svg",
  "art/back.svg",
  "art/bomb.svg",
  "art/brand.svg",
  "art/cat.svg",
  "art/dog.svg",
  "art/face-berry.svg",
  "art/face-cosmos.svg",
  "art/face-tide.svg",
  "art/heart.svg",
  "art/rabbit.svg",
  "art/scene-berry.svg",
  "art/scene-cosmos.svg",
  "art/scene-tide.svg",
  "art/shop.svg",
  "art/spark.svg",
  "fonts/korean.woff",
  "fonts/latin.woff",
  "game.mjs",
  "icons/icon-1024.png",
  "icons/icon-150.png",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-300.png",
  "icons/icon-44.png",
  "icons/icon-512.png",
  "icons/icon-96.png",
  "icons/maskable-192.png",
  "icons/maskable-512.png",
  "index.html",
  "install.js",
  "lessons.mjs",
  "manifest.webmanifest",
  "shop.mjs",
  "stages.mjs",
  "style.css",
  "tour.mjs"
]
const urls=new Set(paths.map(resolve))
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(
    [...urls].map(url=>new Request(url,{cache:'reload',credentials:'same-origin'}))
  )))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>key.startsWith(prefix)&&key!==cacheName).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return
  const target=new URL(event.request.url)
  if(target.origin!==self.location.origin)return
  target.search=''
  target.hash=''
  const key=target.href===resolve('./')?resolve('index.html'):target.href
  if(!urls.has(key))return
  event.respondWith(caches.open(cacheName).then(cache=>cache.match(key))
    .then(hit=>hit||fetch(event.request)).catch(()=>fetch(event.request)))
})
