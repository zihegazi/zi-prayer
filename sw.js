
var C="prayer-v26.12.4.0.47",F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","icon-maskable-512.png","apple-touch-icon.png","favicon-32.png","favicon-48.png","fonts/carlito-400.woff2","fonts/carlito-700.woff2","fonts/noto-ar-400.woff2","fonts/noto-ar-700.woff2","fonts/noto-ar-800.woff2","azan.mp3"];

self.addEventListener("install",function(e){
  e.waitUntil(
    caches.open(C).then(function(c){
      return Promise.all(F.map(function(u){
        return c.add(u).catch(function(){})
      }))
    })
  );
  self.skipWaiting()
});

self.addEventListener("activate",function(e){
  e.waitUntil(
    caches.keys().then(function(k){
      return Promise.all(
        k.filter(function(x){
          return x.startsWith("prayer-")&&x!==C
        }).map(function(x){
          return caches.delete(x)
        })
      )
    }).then(function(){
      return self.clients.claim()
    })
  )
});

/* الصوت والفيديو بيطلبوا الملف على أجزاء (Range) */
function ranged(req,res){
  var h=req.headers.get("range"),m=h&&/bytes=(\d*)-(\d*)/.exec(h);
  if(!m||!res||res.status!==200)return res;
  return res.arrayBuffer().then(function(b){
    var n=b.byteLength,s,t;
    if(m[1]===""){s=Math.max(0,n-(+m[2]));t=n-1}
    else{s=+m[1];t=m[2]===""?n-1:Math.min(+m[2],n-1)}
    if(s>t||s>=n)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+n}});
    return new Response(b.slice(s,t+1),{status:206,statusText:"Partial Content",headers:{"Content-Type":res.headers.get("Content-Type")||"audio/mpeg","Content-Length":String(t-s+1),"Content-Range":"bytes "+s+"-"+t+"/"+n,"Accept-Ranges":"bytes"}})
  })
}

self.addEventListener("fetch",function(e){
  var r=e.request;
  if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;

  if(r.headers.has("range")){
    e.respondWith(
      caches.open(C).then(function(c){
        return c.match(r.url)
      }).then(function(m){
        return m?ranged(r,m):fetch(r)
      })
    );
    return
  }

  e.respondWith(fetch(r).then(function(res){
    if(res.ok&&res.status===200){
      var cp=res.clone();
      caches.open(C).then(function(c){
        c.put(r,cp)
      }).catch(function(){})
    }
    return res
  }).catch(function(){
    return caches.open(C).then(function(c){
      return c.match(r).then(function(m){
        return m||(r.mode==="navigate"?c.match("index.html"):Response.error())
      })
    })
  }))
});

function stopAll(){
  return self.clients.matchAll({includeUncontrolled:true,type:"window"}).then(function(l){
    l.forEach(function(c){c.postMessage({t:"stopAzan"})});
    return l
  })
}

/* إشعارات المسبحة */
self.addEventListener("notificationclick",function(e){
  var d=e.notification.data||{};
  e.notification.close();
  if(d.p){
    e.waitUntil(self.clients.matchAll({includeUncontrolled:true,type:"window"}).then(function(l){
      if(l.length){
        l[0].postMessage({t:"go",p:d.p,k:d.k||""});
        return l[0].focus?l[0].focus():null
      }
      return self.clients.openWindow("./index.html#"+d.p+(d.k?"-"+d.k:""))
    }));
    return
  }
  e.waitUntil(stopAll().then(function(l){
    if(e.action!=="stop"){
      if(l.length&&l[0].focus)return l[0].focus();
      return self.clients.openWindow("./index.html")
    }
  }))
});

self.addEventListener("notificationclose",function(e){
  if(e.notification.data&&e.notification.data.p)return;
  e.waitUntil(stopAll())
});
