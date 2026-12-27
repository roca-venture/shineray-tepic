
(function(){
 "use strict";
 document.documentElement.classList.add("js");
 // panel de vehículos: pasa el cursor en escritorio, toca en móvil
 (function(){
  var w=document.querySelector(".mega-wrap"); if(!w) return;
  var b=w.querySelector(".nav-trigger"), p=w.querySelector(".mega"), t=null, abierto=0;
  function open(){ clearTimeout(t); if(!p.classList.contains("is-open")) abierto=Date.now(); p.classList.add("is-open"); b.setAttribute("aria-expanded","true"); }
  function close(){ p.classList.remove("is-open"); b.setAttribute("aria-expanded","false"); }
  function lazy(ms){ clearTimeout(t); t=setTimeout(close,ms||220); }
  // en escritorio el panel ya se abrió al pasar el cursor: el clic que sigue no debe cerrarlo
  b.addEventListener("click",function(e){
    e.preventDefault();
    if(!p.classList.contains("is-open")) open();
    else if(Date.now()-abierto>600) close();
  });
  if(window.matchMedia("(hover:hover)").matches){
    w.addEventListener("mouseenter",open); w.addEventListener("mouseleave",function(){lazy();});
    p.addEventListener("mouseenter",open); p.addEventListener("mouseleave",function(){lazy();});
  }
  document.addEventListener("keydown",function(e){ if(e.key==="Escape"&&p.classList.contains("is-open")){ close(); b.focus(); } });
  document.addEventListener("click",function(e){ if(!w.contains(e.target)) close(); });
  // al salir del panel con el teclado también se cierra
  w.addEventListener("focusout",function(e){ if(e.relatedTarget && !w.contains(e.relatedTarget)) close(); });
 })();

 // ── encabezado: sombra al separarse del tope, y se oculta al bajar / vuelve al subir
 (function(){
  var hdr=document.querySelector(".hdr"), shell=document.querySelector(".hdr-shell");
  if(!hdr||!shell) return;
  // la portada sube por debajo del encabezado transparente: necesita saber cuánto mide
  function medir(){ document.documentElement.style.setProperty("--hdr-h", hdr.offsetHeight+"px"); }
  medir(); window.addEventListener("resize",medir);
  var last=window.scrollY||window.pageYOffset||0, acc=0, ticking=false;
  var OCULTAR=70;  // hay que bajar 70 px seguidos para que se retire
  var MOSTRAR=40;  // basta subir 40 px para recuperarla
  var TOPE=120;    // arriba del todo la barra siempre se ve

  // barra de modelo: solo tiene sentido cuando el escenario ya quedó atrás
  var bar=document.getElementById("modelbar"), heroFuera=false;
  var hero=document.querySelector(".hero-m");
  if(bar && hero && "IntersectionObserver" in window){
   new IntersectionObserver(function(e){ heroFuera=!e[0].isIntersecting; sync(); },{threshold:0}).observe(hero);
  }
  function sync(){
   if(!bar) return;
   bar.classList.toggle("is-on", heroFuera && hdr.classList.contains("is-hidden"));
  }

  var prog=document.querySelector(".hdr-prog i"), portada=document.getElementById("hx");

  function upd(){
   var y=window.scrollY||window.pageYOffset, d=y-last;

   shell.style.boxShadow = (y>12 && !portada)
     ? "0 2px 4px rgba(23,22,26,.06), 0 18px 40px rgba(23,22,26,.10)"
     : "";

   if(prog){
    var alto=(document.documentElement.scrollHeight-window.innerHeight);
    prog.style.width = (alto>0 ? Math.min(100, Math.max(0, y/alto*100)) : 0) + "%";
   }

   // no se esconde con el panel de vehículos abierto: se vería como un salto
   var megaAbierto = !!hdr.querySelector(".mega.is-open");

   // se acumula el recorrido en una misma dirección; así también funciona
   // con scroll lento, donde el desplazamiento por cuadro es de pocos píxeles
   if((d>0) !== (acc>0)) acc=0;
   acc+=d;

   if(portada){
     // portada, como REO: la barra nunca se esconde; es transparente sobre el escenario y
     // se vuelve negra sólida cuando el borde de abajo del escenario pasa bajo ella
     hdr.classList.remove("is-hidden"); acc=0;
     hdr.classList.toggle("is-solid", portada.getBoundingClientRect().bottom <= hdr.offsetHeight);
   } else if(y<=TOPE || megaAbierto){
     hdr.classList.remove("is-hidden"); acc=0;
   } else if(acc>OCULTAR){
     hdr.classList.add("is-hidden"); acc=0;
   } else if(acc<-MOSTRAR){
     hdr.classList.remove("is-hidden"); acc=0;
   }
   sync();
   if(!portada) hdr.classList.toggle("is-solid", y>24);   // transparente solo arriba del todo
   last=y; ticking=false;
  }

  window.addEventListener("scroll",function(){
   if(!ticking){ requestAnimationFrame(upd); ticking=true; }
  },{passive:true});

  // si alguien llega al encabezado con el teclado, tiene que estar visible
  hdr.addEventListener("focusin",function(){ hdr.classList.remove("is-hidden"); });
  upd();
 })();

 // ── 360: los cuadros se decodifican una sola vez y después solo se dibujan
 document.querySelectorAll(".spin").forEach(function(el){
  var n=+el.dataset.frames, base=el.dataset.src,
      img=el.querySelector(".spin-img"), hint=el.querySelector(".spin-hint");
  if(!n || !img) return;
  // media vuelta (X30): se detiene en los extremos en vez de saltar de un costado al otro
  var arco=el.dataset.arco==="1";
  // juegos fotografiados en el otro sentido (X30): se invierte para que la unidad siga a la mano
  var sent=el.dataset.inv==="1" ? -1 : 1;
  // en teléfono, el juego de 800 px: un tercio de los bytes y se ve igual de nítido
  if(el.clientWidth*(window.devicePixelRatio||1) <= 1000) base+="m/";
  // con ahorro de datos o red 2G no se baja nada hasta que la persona lo pida
  var con=navigator.connection||{};
  var lento=!!(con.saveData || /(^|-)2g$/.test(con.effectiveType||""));
  // los botones de ángulo van justo después del visor (páginas de modelo); data-ui
  // permite ponerlos en otro lado (la portada ya no los usa)
  var ui=el.dataset.ui ? document.getElementById(el.dataset.ui)
       : (el.nextElementSibling && el.nextElementSibling.classList.contains("spin-ui") ? el.nextElementSibling : null),
      marca=ui && ui.querySelector(".spin-rule i"), vistas=ui ? ui.querySelectorAll(".spin-v") : [], viaje=null;
  function norm(k){ return arco ? Math.max(0,Math.min(n-1,k)) : ((k%n)+n)%n; }
  function marcar(){
   if(marca) marca.style.left=(arco ? i/(n-1) : i/n)*100+"%";
   for(var v=0;v<vistas.length;v++) vistas[v].setAttribute("aria-pressed", +vistas[v].dataset.k===i ? "true" : "false");
  }

  var cache=new Array(n), pedido=false, cv=null, ctx=null,
      i=+(el.dataset.start||0), acc=0, vel=0, glide=null,
      arrastra=false, xPrev=0, dxPend=0, pintando=null;
  var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // portada: la plataforma es una sola y no gira (la maneja el escenario); aquí solo se
  // baja cada cuadro para que las llantas pisen y se dibuja el reflejo
  var plato=el.parentNode && el.parentNode.classList.contains("hs") ? el.parentNode : null,
      a0=+(el.dataset.a0||0), da=+(el.dataset.da||0),
      pa=+(el.dataset.pa||0), pb=+(el.dataset.pb||0), pr=+(el.dataset.pr||0);
  // Las fotos vienen alineadas por la llanta más baja (y≈656 de 709), no por el centro
  // del vehículo: de frente o en ¾ el centro queda alto y parece flotar. Cada cuadro
  // baja A·|cos| + B·|sen| − B (data.py, PLATO).
  // ty: bajada del cuadro sobre la tornamesa (%); tx: estirón elástico al llegar al
  // tope de una media vuelta (px). Los dos viven en el mismo transform.
  var ty=0, tx=0, estira=0, resorte=null;
  function pos(){ el.style.transform=(tx||ty) ? "translate("+tx+"px,"+ty+"%)" : ""; }
  function girar(){
   if(!plato) return;
   var t=(a0+da*i)*Math.PI/180;
   if(pr){ ty=Math.round((pa*Math.abs(Math.cos(t))+pb*Math.abs(Math.sin(t))-pb)/709*10000)/100; pos(); }
  }
  girar();

  // reflejo en la plataforma: el mismo cuadro, volteado sobre la línea donde pisan las
  // llantas, tenue, recortado a la cara superior y desvanecido hacia el frente
  var rcv=null, rctx=null;
  function reflejo(im){
   if(!plato || !pr) return;
   if(!rcv){
    rcv=document.createElement("canvas"); rcv.className="hs-rf"; rcv.setAttribute("aria-hidden","true");
    // 25 % más alto que el cuadro: el frente de la plataforma queda por debajo del cuadro
    rcv.width=im.naturalWidth; rcv.height=Math.round(im.naturalHeight*1.25); rctx=rcv.getContext("2d");
    plato.insertBefore(rcv, el);
   }
   var w=rcv.width, h=im.naturalHeight, k=h/709, baja=ty/100*h, c=656*k+baja,
       cx=w/2, cy=(656-pb)*k, rx=.41*w, ry=pr*rx;
   rctx.clearRect(0,0,w,rcv.height);
   rctx.save();
   rctx.beginPath(); rctx.ellipse(cx,cy,rx*.97,ry*.94,0,0,Math.PI*2); rctx.clip();
   rctx.globalAlpha=.34;
   rctx.translate(0,2*c); rctx.scale(1,-1);
   rctx.drawImage(im,0,baja,w,h);
   rctx.restore();
   rctx.save();
   rctx.globalCompositeOperation="destination-in";
   var g=rctx.createLinearGradient(0,c,0,c+h*.16);
   g.addColorStop(0,"rgba(0,0,0,1)"); g.addColorStop(1,"rgba(0,0,0,0)");
   rctx.fillStyle=g; rctx.fillRect(0,0,w,rcv.height);
   rctx.restore();
  }

  function lienzo(w,h){
   cv=document.createElement("canvas");
   cv.width=w; cv.height=h; cv.className="spin-cv"; cv.setAttribute("aria-hidden","true");
   ctx=cv.getContext("2d",{alpha:true,desynchronized:true});
   el.appendChild(cv);
  }
  function dibujar(){
   marcar();
   var im=cache[i];
   if(!im || !im.complete || !im.naturalWidth) return;       // aún no llega: se queda el cuadro anterior
   if(!cv) lienzo(im.naturalWidth, im.naturalHeight);
   ctx.clearRect(0,0,cv.width,cv.height);
   ctx.drawImage(im,0,0,cv.width,cv.height);
   girar();                                                   // la base sigue al cuadro que sí se pintó
   reflejo(im);
   el.classList.add("is-ready");                              // recién aquí se oculta el <img>
  }
  function traer(k,prio){
   if(cache[k]) return;
   var im=new Image();
   im.decoding="async";
   if("fetchPriority" in im) im.fetchPriority=prio;
   im.onload=function(){ if(k===i) dibujar(); };
   im.src=base+String(k).padStart(2,"0")+".webp";
   cache[k]=im;
  }
  function ocioso(f){ (window.requestIdleCallback||function(g){setTimeout(g,200);})(f); }

  // el juego completo pesa ~600 KB: si se baja de golpe le quita ancho de banda
  // a la imagen grande del encabezado, que es la que mide el LCP.
  // Primero el cuadro visible; el resto en baja prioridad y ya cargada la página.
  function cargar(prisa){
   if(pedido) return; pedido=true; el.classList.add("is-on");
   traer(i,"high");
   var resto=function(){
    for(var d=1;d<=n;d++){ traer((i+d)%n,"low"); traer((i-d+n)%n,"low"); }
   };
   if(prisa) resto();                                   // ya interactuó: lo quiere ahora
   else if(document.readyState==="complete") ocioso(resto);
   else window.addEventListener("load",function(){ ocioso(resto); },{once:true});
  }
  function ir(k){ i=norm(k); dibujar(); }
  // ir a un ángulo con nombre: gira cuadro por cuadro por el camino corto
  function viajar(k){
   cargar(true);
   if(viaje){ clearInterval(viaje); viaje=null; }
   var d=arco ? k-i : ((k-i)%n+n)%n;
   if(!arco && d>n/2) d-=n;
   if(reduce || !d){ ir(k); return; }
   var s=d>0?1:-1;
   viaje=setInterval(function(){ ir(i+s); d-=s; if(!d){ clearInterval(viaje); viaje=null; } },38);
  }

  // una vuelta completa ≈ 520 px de arrastre
  // mismo arrastre por grado en todos los juegos: una media vuelta (X30) reparte sus
  // cuadros en 180°, no en 360°; con /n pedía el doble de arrastre por grado y giraba lento
  function paso(){ return Math.max(4, Math.min(520, Math.max(260, el.clientWidth*0.5))/(arco ? 2*(n-1) : n)); }

  // el ratón dispara muchos más eventos que cuadros pinta la pantalla:
  // se acumulan y se aplican una sola vez por refresco
  function aplicar(){
   pintando=null;
   var p=paso(), cambio=false;
   acc+=dxPend; dxPend=0;
   // media vuelta: en el tope la unidad cede un poco y regresa al soltar, para que se
   // note que ahí se acaba (antes no se movía nada y parecía descompuesto).
   // Si venía estirada, primero se recoge el estirón y lo que sobre ya gira.
   if(estira){
    var s=estira+acc;
    if(s!==0 && (s>0)===(estira>0)){ estira=s; acc=0; } else { acc=s; estira=0; }
    tx=Math.max(-36,Math.min(36,estira*.3)); pos();
   }
   while(Math.abs(acc)>=p){
    var nx=i+(acc>0?-1:1)*sent;
    if(arco && (nx<0 || nx>=n)){                         // tope: no hay más cuadros de ese lado
     estira+=acc; acc=0; vel=0;
     tx=Math.max(-36,Math.min(36,estira*.3)); pos();
     break;
    }
    i=norm(nx); acc+= acc>0?-p:p; cambio=true;
   }
   if(cambio) dibujar();
  }
  function encolar(dx){
   dxPend+=dx;
   if(!pintando) pintando=requestAnimationFrame(aplicar);
  }

  function abajo(e){
   if(e.button && e.button!==0) return;
   e.preventDefault();
   cargar(true);
   if(glide){ cancelAnimationFrame(glide); glide=null; }
   if(viaje){ clearInterval(viaje); viaje=null; }
   if(resorte){ cancelAnimationFrame(resorte); resorte=null; }
   arrastra=true; xPrev=e.clientX; vel=0; acc=0; dxPend=0;
   el.classList.add("is-drag");
   try{ el.setPointerCapture(e.pointerId); }catch(_){}
  }
  function mueve(e){
   if(!arrastra) return;
   var dx=e.clientX-xPrev; xPrev=e.clientX;
   vel=vel*0.75+dx*0.25;
   encolar(dx);
  }
  function suelta(e){
   if(!arrastra) return;
   arrastra=false; el.classList.remove("is-drag");
   try{ el.releasePointerCapture(e.pointerId); }catch(_){}
   if(estira){                                           // regresa del estirón
    if(reduce){ estira=0; tx=0; pos(); }
    else (function r(){
     estira*=.72; tx=Math.max(-36,Math.min(36,estira*.3));
     if(Math.abs(tx)<.5){ estira=0; tx=0; resorte=null; } else resorte=requestAnimationFrame(r);
     pos();
    })();
   }
   // sin inercia en media vuelta: un jalón corto la mandaba de un extremo al otro
   if(arco || reduce || Math.abs(vel)<1.2) return;
   (function f(){
    vel*=0.945; encolar(vel);
    glide = Math.abs(vel)>0.35 ? requestAnimationFrame(f) : null;
   })();
  }

  if(window.PointerEvent){
   el.addEventListener("pointerdown",abajo);
   el.addEventListener("pointermove",mueve);
   el.addEventListener("pointerup",suelta);
   el.addEventListener("pointercancel",suelta);
   el.addEventListener("pointerenter",function(e){ if(e.pointerType==="mouse") cargar(true); });   // en escritorio ya está listo antes de arrastrar
  } else {
   el.addEventListener("mousedown",function(e){ abajo(e); });
   window.addEventListener("mousemove",function(e){ mueve(e); });
   window.addEventListener("mouseup",function(e){ suelta(e); });
   el.addEventListener("touchstart",function(e){ abajo(e.touches[0]); },{passive:false});
   el.addEventListener("touchmove",function(e){ mueve(e.touches[0]); if(e.cancelable) e.preventDefault(); },{passive:false});
   el.addEventListener("touchend",function(e){ suelta({}); });
  }

  el.setAttribute("tabindex","0");
  el.setAttribute("role","group");
  el.setAttribute("aria-label","Vista 360°. Arrastra o usa las flechas para girar");
  el.addEventListener("keydown",function(e){
   if(e.key!=="ArrowLeft" && e.key!=="ArrowRight") return;
   e.preventDefault(); cargar(true); ir(i + (e.key==="ArrowRight"?1:-1)*sent);
  });

  if(hint) hint.addEventListener("click",function(){
   if(arco){ viajar(i < n/2 ? n-1 : 0); return; }        // recorre la media vuelta hasta el otro extremo
   cargar(true);
   if(viaje){ clearInterval(viaje); viaje=null; }        // dos clics no encadenan dos vueltas
   var k=0;
   viaje=setInterval(function(){ ir(i+1); if(++k>=n){ clearInterval(viaje); viaje=null; } },55);
  });
  if(ui){
   ui.hidden=false;
   for(var v=0;v<vistas.length;v++)(function(b){
    b.addEventListener("click",function(){ viajar(+b.dataset.k); });
   })(vistas[v]);
   marcar();
  }

  // precarga y un empujoncito para que se note que la unidad se puede arrastrar
  var guinado=false;
  function activar(){
   if(lento) return;
   cargar();
   if(reduce || guinado) return;
   guinado=true;
   var guino=function(reintento){
    // en media vuelta, si arranca en un extremo, el empujoncito va hacia adentro
    var sg=(arco && i+3>n-1) ? -1 : 1;
    var listo=cache[norm(i+3*sg)] && cache[norm(i+3*sg)].complete;
    if(!listo){ if(reintento) setTimeout(function(){ guino(false); },1600); return; }
    var i0=i, pasos=[1,2,3,2,1,0], k=0;
    var t=setInterval(function(){ ir(i0+sg*pasos[k]); if(++k>=pasos.length) clearInterval(t); },110);
   };
   setTimeout(function(){ guino(true); },700);
  }
  // en la portada hay cinco visores y solo uno a la vista: ese lo activa la portada
  // al elegirlo, y los demás no gastan datos
  if(el.hasAttribute("data-diferido")){
   el.addEventListener("spin:activar",activar);
  } else if("IntersectionObserver" in window){
   var io=new IntersectionObserver(function(ent){
    ent.forEach(function(x){
     if(!x.isIntersecting) return;
     io.unobserve(el);
     activar();
    });
   },{threshold:.4});
   io.observe(el);
  } else if(!lento){ cargar(); }
 });

 // ── portada: escenario 360 con regla de modelos, como un configurador
 // Va después de los visores para que ya estén escuchando «spin:activar».
 (function(){
  var hx=document.getElementById("hx"); if(!hx) return;
  var datosEl=document.getElementById("hxDatos"), datos;
  try{ datos=JSON.parse(datosEl.textContent); }catch(e){ return; }
  var n=datos.length; if(!n) return;
  var slides=hx.querySelectorAll(".hs"), tabs=hx.querySelectorAll(".hx-tab"),
      drag=hx.querySelector(".hx-drag"),
      flechas=hx.querySelectorAll(".hx-arr");
  function q(s){ return hx.querySelector(s); }
  var tipo=q("[data-hx-k]"), frase=q("[data-hx-h]"),
      precio=q("[data-hx-p]"), wa=q("[data-hx-wa]"), cod=q("[data-hx-w]"), ficha=q("[data-hx-u]");
  var i=+hx.dataset.inicio||0;
  var regla=q(".hx-ruler"), cursor=q(".hx-cur");

  function flecha(b, k, txt){
   var d=datos[k];
   b.setAttribute("aria-label", txt+": "+d.n);
   var w=b.querySelector('[data-a="w"]'), kk=b.querySelector('[data-a="k"]'), p=b.querySelector('[data-a="p"]');
   if(w) w.textContent=d.w; if(kk) kk.textContent=d.k; if(p) p.textContent="Desde "+d.p+"*";
  }

  // la regla no da la vuelta, como la de REO: del primer modelo no se puede ir más a la
  // izquierda ni del último más a la derecha (sin flecha y sin vecino de ese lado)
  // «pasando»: el cursor de la regla va de camino; las fotos del 360 se piden hasta que se suelta
  function ir(k, foco, pasando){
   i=Math.max(0,Math.min(n-1,k));
   var ant=i-1, sig=i+1;
   for(var j=0;j<slides.length;j++){
    var s=slides[j], cur=j===i;
    s.classList.toggle("is-cur", cur);
    s.classList.toggle("is-prev", j===ant);
    s.classList.toggle("is-next", j===sig);
    if(cur) s.removeAttribute("aria-hidden"); else s.setAttribute("aria-hidden","true");
    var sp=s.querySelector(".spin");
    if(sp) sp.setAttribute("tabindex", cur ? "0" : "-1");
   }
   for(var t=0;t<tabs.length;t++){
    var on=t===i;
    tabs[t].classList.toggle("on", on);
    tabs[t].setAttribute("aria-selected", on ? "true" : "false");
    tabs[t].setAttribute("tabindex", on ? "0" : "-1");
   }
   if(foco && tabs[i]) tabs[i].focus();
   var d=datos[i];
   if(tipo) tipo.textContent=d.k;
   if(frase) frase.textContent=d.h;
   if(precio) precio.textContent=d.p+"*";
   if(cod) cod.textContent=d.w;
   if(wa) wa.href=d.wa;
   if(ficha) ficha.href=d.u;
   if(drag) drag.hidden=!d.s;
   for(var f=0;f<flechas.length;f++){
    var dir=+flechas[f].dataset.hxDir, otro=dir<0 ? ant : sig;
    flechas[f].hidden = otro<0 || otro>=n;
    if(!flechas[f].hidden) flecha(flechas[f], otro, dir<0 ? "Anterior" : "Siguiente");
   }
   var cur=slides[i] && slides[i].querySelector(".spin");
   if(cur && !pasando) cur.dispatchEvent(new CustomEvent("spin:activar"));
   if(cursor && !pasando) cursor.style.left=((i+.5)/n*100)+"%";
  }

  for(var t=0;t<tabs.length;t++)(function(t){
   tabs[t].addEventListener("click",function(){ ir(t); });
  })(t);
  // regla como lista de pestañas: las flechas del teclado pasan de una a otra
  if(regla) regla.addEventListener("keydown",function(e){
   var m={ArrowLeft:-1,ArrowRight:1}[e.key];
   if(e.key==="Home"){ e.preventDefault(); ir(0,true); return; }
   if(e.key==="End"){ e.preventDefault(); ir(n-1,true); return; }
   if(!m) return;
   e.preventDefault(); ir(i+m,true);
  });
  // arrastrar la regla: tomando el cursor, o desde cualquier otro punto (el cursor va al dedo).
  // Mover el dedo hacia arriba o abajo sigue bajando la página (touch-action:pan-y).
  if(regla && cursor && window.PointerEvent)(function(){
   var id=null, x0=0, dx=0, activo=false, hubo=false, toque=null;
   function caja(){ return regla.getBoundingClientRect(); }
   regla.addEventListener("pointerdown",function(e){
    if(id!==null || e.button>0) return;
    var r=caja(), c=r.left+(i+.5)/n*r.width;
    id=e.pointerId; x0=e.clientX; activo=false; hubo=false;
    toque=e.target.closest ? e.target.closest(".hx-tab") : null;
    dx=cursor.contains(e.target) ? e.clientX-c : 0;
   });
   // en la ventana, no en la regla: con ratón, el primer movimiento puede salirse de ella
   window.addEventListener("pointermove",function(e){
    if(e.pointerId!==id) return;
    if(!activo){
     if(Math.abs(e.clientX-x0)<4) return;
     activo=hubo=true; regla.classList.add("is-arrastre");
     try{ regla.setPointerCapture(id); }catch(_){}
    }
    var r=caja(), col=r.width/n;
    var x=Math.max(col/2,Math.min(r.width-col/2,e.clientX-dx-r.left));
    cursor.style.left=x+"px";
    var k=Math.max(0,Math.min(n-1,Math.floor(x/col)));
    if(k!==i) ir(k,false,true);
   });
   function soltar(e){
    if(e.pointerId!==id) return;
    id=null;
    if(!activo){
     // toque sin arrastre: después de un deslizamiento rápido Chrome se come el clic del
     // siguiente toque, así que se elige aquí (si el clic sí llega, cae en el mismo modelo)
     if(toque && e.type==="pointerup") for(var t=0;t<tabs.length;t++) if(tabs[t]===toque && t!==i) ir(t);
     return;
    }
    activo=false; regla.classList.remove("is-arrastre");
    setTimeout(function(){ hubo=false; },80);
    ir(i);
   }
   window.addEventListener("pointerup",soltar);
   window.addEventListener("pointercancel",soltar);
   // al soltar, el navegador manda un clic al nombre que quedó debajo: no cuenta como elección
   regla.addEventListener("click",function(e){
    if(hubo){ hubo=false; e.stopPropagation(); e.preventDefault(); }
   },true);
  })();
  for(var f=0;f<flechas.length;f++)(function(b){
   b.addEventListener("click",function(){ ir(i + +b.dataset.hxDir); });
  })(flechas[f]);
  // los vehículos que se asoman a los lados también llevan a su modelo
  for(var s=0;s<slides.length;s++)(function(s){
   slides[s].addEventListener("click",function(){
    if(slides[s].classList.contains("is-prev") || slides[s].classList.contains("is-next")) ir(s);
   });
  })(s);

  // el horizonte de la bodega a la altura de la cámara de cada vehículo (data-hz del
  // modelo, en fracción del cuadro; data-hz de la foto, en fracción de su alto)
  var bgw=q(".hx-bgw"), vehBox=q(".hx-veh"), bgY=0, FOTO=1.5;   // la foto es 2400 × 1600
  function alinear(){
   if(!bgw || !vehBox || !slides[i]) return;
   var tel=window.matchMedia("(max-width:680px)").matches;   // teléfono: vehículo sin reducir
   var hz=+((tel ? slides[i].dataset.hz1 : slides[i].dataset.hz)||0); if(!hz) return;
   var b=bgw.getBoundingClientRect(), v=vehBox.getBoundingClientRect();
   var top0=b.top-bgY, W=b.width, H=b.height;
   var dh=Math.max(W/FOTO, H), off=(H-dh)/2;                   // foto en «cover», centrada
   var y=(v.top+hz*v.height)-(top0+off+(+bgw.dataset.hz)*dh);
   // tope: lo que sobra de foto arriba y abajo; en teléfono la foto es más baja que la
   // portada y se desvanece en los bordes, así que puede correrse sin dejar huecos
   var hr=hx.getBoundingClientRect(), sobra=Math.min(hr.top-top0, top0+H-hr.bottom);
   var tope=sobra>0 ? sobra : H*.3; y=Math.max(-tope,Math.min(tope,y));
   bgY=y; bgw.style.transform="translate3d(0,"+y.toFixed(1)+"px,0)";
  }
  // la plataforma única toma el centro y el alto de elipse del modelo elegido
  var tt=q(".hx-tt");
  function plataforma(){
   if(!tt || !slides[i]) return;
   var v=(slides[i].dataset.tt||"").split(",");
   if(v.length<2) return;
   tt.style.setProperty("--tt-c",(+v[0]*100)+"%");
   tt.style.setProperty("--tt-h",(+v[1]*100)+"%");
  }
  // cada vehículo se reduce alrededor del punto donde pisa (centro de la plataforma)
  for(var e=0;e<slides.length;e++){
   var esc=+(slides[e].dataset.tam||1), c0=+((slides[e].dataset.tt||"").split(",")[0]||.9);
   slides[e].style.setProperty("--k", esc);
   slides[e].style.transformOrigin="50% "+(c0*100)+"%";
  }
  var irBase=ir;
  ir=function(k,foco,pasando){ irBase(k,foco,pasando); alinear(); plataforma(); };
  var tic=null;
  window.addEventListener("resize",function(){ if(!tic) tic=requestAnimationFrame(function(){ tic=null; alinear(); }); });

  var dn=q(".hx-dn");
  if(dn){
   dn.hidden=false;
   var bs=dn.querySelectorAll(".hx-dnb");
   for(var d=0;d<bs.length;d++)(function(b){
    b.addEventListener("click",function(){
     var noche=b.dataset.esc==="noche";
     hx.classList.toggle("is-noche",noche);
     for(var x=0;x<bs.length;x++) bs[x].setAttribute("aria-pressed", bs[x]===b ? "true" : "false");
    });
   })(bs[d]);
  }

  if(cursor){ cursor.style.setProperty("--n",n); cursor.hidden=false; }
  ir(i);
  // la transición entra después: al cargar, el cursor ya aparece en su lugar
  if(cursor) requestAnimationFrame(function(){ requestAnimationFrame(function(){ cursor.classList.add("is-lista"); }); });
 })();

 // ── calculadora
 var mx=new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN",maximumFractionDigits:0});
 document.querySelectorAll(".calc-box").forEach(function(box){
  var precio=+box.dataset.precio, R=box.querySelectorAll("input[type=range]");
  function o(k){ return box.querySelector('[data-o="'+k+'"]'); }
  function calc(){
    var eng=+box.querySelector('[name=eng]').value, pl=+box.querySelector('[name=plazo]').value, ta=+box.querySelector('[name=tasa]').value;
    var engM=Math.round(precio*eng/100), cap=precio-engM, r=ta/100/12, pago= r>0 ? cap*r/(1-Math.pow(1+r,-pl)) : cap/pl;
    o("eng").textContent=eng+"% · "+mx.format(engM);
    o("plazo").textContent=pl+" meses";
    o("tasa").textContent=ta.toFixed(1)+"%";
    o("pago").textContent=mx.format(Math.round(pago));
    o("monto").textContent=mx.format(cap);
    o("total").textContent=mx.format(Math.round(pago*pl+engM));
  }
  R.forEach(function(x){ x.addEventListener("input",calc); });
  calc();
 });

 // ── revelado al hacer scroll: cada sección de nivel superior entra con fundido + subida
 (function(){
  var secs = document.querySelectorAll("main > section");
  if(!secs.length) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  secs.forEach(function(s,idx){
   s.classList.add("reveal");
   if(idx===0 || reduce){ s.classList.add("is-visible"); return; }
   if(!("IntersectionObserver" in window)){ s.classList.add("is-visible"); return; }
  });
  if(reduce || !("IntersectionObserver" in window)) return;
  var targets = Array.prototype.slice.call(secs,1);
  var io = new IntersectionObserver(function(entries){
   entries.forEach(function(e){
    if(e.isIntersecting){ e.target.classList.add("is-visible"); io.unobserve(e.target); }
   });
  }, {threshold:.12, rootMargin:"0px 0px -6% 0px"});
  targets.forEach(function(s){ io.observe(s); });
 })();

 // ── paralaje suave en la palabra gigante de fondo del escenario (hero)
 (function(){
  var word = document.querySelector(".hero-m .stage-word");
  if(!word) return;
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var ticking=false;
  function update(){
   var y = window.scrollY || window.pageYOffset;
   word.style.transform = "translateX(-50%) translateY(" + Math.min(y*0.16, 90) + "px)";
   ticking=false;
  }
  window.addEventListener("scroll", function(){ if(!ticking){ requestAnimationFrame(update); ticking=true; } }, {passive:true});
 })();

 // ── las cifras de la banda oscura cuentan hacia arriba al entrar en pantalla
 (function(){
  var celdas=document.querySelectorAll(".sec-stat .kpi b");
  if(!celdas.length) return;
  var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduce || !("IntersectionObserver" in window)) return;

  var objetivos=[];
  celdas.forEach(function(el){
   // separa "≈4.3 m³" en prefijo, número y sufijo; si no hay número, se deja igual
   var m=String(el.textContent).match(/^(\D*)([\d][\d.,]*)(.*)$/);
   if(!m) return;
   var crudo=m[2].replace(/,/g,"");
   var valor=parseFloat(crudo);
   if(!isFinite(valor)) return;
   var dec=(crudo.split(".")[1]||"").length;
   objetivos.push({el:el, pre:m[1], post:m[3], valor:valor, dec:dec, hecho:false});
   el.textContent = m[1] + (0).toFixed(dec) + m[3];
  });
  if(!objetivos.length) return;

  function fmt(n,dec){ return n.toLocaleString("es-MX",{minimumFractionDigits:dec,maximumFractionDigits:dec}); }

  function animar(o){
   if(o.hecho) return; o.hecho=true;
   var t0=null, dur=1100;
   function paso(ts){
    if(t0===null) t0=ts;
    var p=Math.min(1,(ts-t0)/dur);
    var e=1-Math.pow(1-p,3);              // easeOutCubic
    o.el.textContent=o.pre+fmt(o.valor*e,o.dec)+o.post;
    if(p<1) requestAnimationFrame(paso);
    else o.el.textContent=o.pre+fmt(o.valor,o.dec)+o.post;
   }
   requestAnimationFrame(paso);
  }

  var io=new IntersectionObserver(function(entradas){
   entradas.forEach(function(en){
    if(!en.isIntersecting) return;
    objetivos.forEach(function(o){ if(en.target.contains(o.el)) animar(o); });
   });
  },{threshold:.35});
  document.querySelectorAll(".sec-stat").forEach(function(s){ io.observe(s); });
 })();

 // ── las imágenes diferidas entran con fundido en lugar de aparecer de golpe
 (function(){
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelectorAll('img[loading="lazy"]').forEach(function(img){
   if(img.complete) return;                 // ya estaba: no la escondemos
   if(img.closest(".hx")) return;           // el escenario de la portada tiene su propio fundido
   img.classList.add("img-fade");           // la clase la pone el JS: sin JS todo se ve
   function listo(){ img.classList.add("is-loaded"); }
   img.addEventListener("load",listo,{once:true});
   img.addEventListener("error",listo,{once:true});
  });
 })();

 // ── botón de reproducción sobre el video, en lugar de los controles pelones
 document.querySelectorAll(".vid-frame").forEach(function(marco){
  var v=marco.querySelector("video"); if(!v) return;
  var b=document.createElement("button");
  b.className="vid-play"; b.type="button";
  b.setAttribute("aria-label","Reproducir video");
  marco.appendChild(b);
  b.addEventListener("click",function(){
   b.classList.add("is-gone");
   var p=v.play();
   if(p && p.catch) p.catch(function(){ b.classList.remove("is-gone"); });
  });
  v.addEventListener("play",function(){ b.classList.add("is-gone"); });
 });

 // ── comparador: filtrar modelos
 (function(){
  var tabla=document.getElementById("tabla-comparador"); if(!tabla) return;
  var chips=document.querySelectorAll('[data-cmp-toggle]');
  function apply(){
   var vivos=0;
   chips.forEach(function(c){
    var on=c.checked, slug=c.dataset.cmpToggle;
    if(on) vivos++;
    tabla.querySelectorAll('[data-cmp-col="'+slug+'"]').forEach(function(el){ el.classList.toggle("is-hidden",!on); });
   });
   // el ancho mínimo de la tabla sigue al número de vehículos a la vista:
   // así solo se desplaza cuando de verdad no cabe
   tabla.style.setProperty("--cols", vivos);
  }
  // la selección vive en la URL (?modelos=t30,t50): un asesor puede mandar
  // a su cliente justo la comparación que armaron juntos
  var share=document.querySelector("[data-cmp-share]"), copy=document.querySelector("[data-cmp-copy]");
  var pedidos=(new URLSearchParams(location.search).get("modelos")||"").split(",").filter(function(x){
   return Array.prototype.some.call(chips,function(c){ return c.dataset.cmpToggle===x; });
  });
  if(pedidos.length>=2) chips.forEach(function(c){ c.checked=pedidos.indexOf(c.dataset.cmpToggle)>-1; });
  function enlace(){
   var on=Array.prototype.filter.call(chips,function(x){return x.checked;}).map(function(x){return x.dataset.cmpToggle;});
   var u=new URL(location.href);
   u.searchParams.delete("modelos");
   var q=u.searchParams.toString();
   // las comas van tal cual: el enlace se lee mejor en un mensaje (?modelos=t30,t50)
   if(on.length<chips.length) q=(q?q+"&":"")+"modelos="+on.join(",");
   u.search=q?"?"+q:"";
   u.hash="comparador";
   return u;
  }
  function recuerda(){
   var u=enlace();
   if(window.history && history.replaceState) history.replaceState(null,"",u.pathname+u.search+location.hash);
   if(share) share.href="https://wa.me/?text="+encodeURIComponent("Comparación Shineray Tepic: "+u.href);
  }
  apply(); recuerda();
  chips.forEach(function(c){ c.addEventListener("change",function(){
   var checked=Array.prototype.filter.call(chips,function(x){return x.checked;});
   if(checked.length<2){ c.checked=true; return; } // siempre queda algo que comparar
   apply(); recuerda();
  }); });
  if(copy && navigator.clipboard){
   copy.hidden=false;
   copy.addEventListener("click",function(){
    navigator.clipboard.writeText(enlace().href).then(function(){
     copy.textContent="Enlace copiado";
     setTimeout(function(){ copy.textContent="Copiar enlace"; },2200);
    });
   });
  }
 })();

 // ── ¿cabe? compara el hueco que escribe la persona con las medidas de ficha
 (function(){
  var sec=document.getElementById("cabe"); if(!sec) return;
  var form=sec.querySelector("form"), filas=sec.querySelectorAll("[data-mm]");
  var NOM={l:"fondo",w:"ancho",h:"alto"};
  // por debajo de esto se marca «Justo»: el ancho de ficha no trae espejos, por eso pide más
  var HOLGURA={w:300,h:100,l:100};
  function cm(x){ return Math.round(Math.abs(x)/10)+" cm"; }
  function calc(){
   var lim={};
   ["l","w","h"].forEach(function(k){
    var v=parseFloat(String(form.elements[k].value).replace(",","."));
    if(v>0) lim[k]=v*1000;
   });
   filas.forEach(function(tr){
    var mm=tr.dataset.mm.split(",").map(Number), med={l:mm[0],w:mm[1],h:mm[2]}, faltan=[], peor=null;
    Object.keys(lim).forEach(function(k){
     var d=lim[k]-med[k];
     if(d<0) faltan.push(cm(d)+" de "+NOM[k]);
     // lo que cuenta es lo que sobra en proporción a la holgura que pide cada medida
     var r=d/HOLGURA[k];
     if(peor===null || r<peor.r) peor={k:k,d:d,r:r};
    });
    var td=tr.querySelector(".cabe-v");
    td.className="cabe-v";
    if(!peor){ td.textContent=""; return; }
    if(faltan.length){ td.classList.add("no"); td.textContent="No pasa: le faltan "+faltan.join(" y "); }
    else if(peor.d<HOLGURA[peor.k]){ td.classList.add("justo"); td.textContent="Justo: sobran "+cm(peor.d)+" de "+NOM[peor.k]; }
    else { td.classList.add("ok"); td.textContent="Cabe: sobran "+cm(peor.d)+" de "+NOM[peor.k]; }
   });
  }
  form.addEventListener("input",calc);
  form.addEventListener("submit",function(e){ e.preventDefault(); calc(); });
 })();

 // ── formulario de cotización → WhatsApp
 var f=document.getElementById("cot");
 if(f) f.addEventListener("submit",function(e){
   e.preventDefault();
   var d=new FormData(f), nom=(d.get("nombre")||"").trim(), mod=d.get("modelo"), giro=(d.get("giro")||"").trim();
   // sin ventanas emergentes: el navegador marca el campo vacío y dice qué falta
   if(!nom){ f.elements.nombre.value=""; f.elements.nombre.reportValidity ? f.elements.nombre.reportValidity() : f.elements.nombre.focus(); return; }
   if(!mod){ f.elements.modelo.reportValidity ? f.elements.modelo.reportValidity() : f.elements.modelo.focus(); return; }
   var t="Hola, soy "+nom+". Me interesa el "+mod+"."+(giro?" Muevo: "+giro+".":"")+" Quiero precio y disponibilidad en Tepic.";
   var wa=document.querySelector('[data-ev="wa_cotizar"]');
   if(wa && wa.href.indexOf("wa.me")>-1){ mide("cotizar_enviar",{pagina:location.pathname}); window.location.href = wa.href.split("?")[0]+"?text="+encodeURIComponent(t); }
   else { alert("Falta configurar el número de WhatsApp de la sucursal."); }
 });

 // ── medición: cada botón marcado con data-ev se registra como evento.
 // Solo hace algo si Google Analytics está encendido (GA4_ID en data.py).
 function mide(ev, datos){ if(typeof window.gtag==="function") window.gtag("event", ev, datos||{}); }
 document.addEventListener("click",function(e){
   var a=e.target&&e.target.closest?e.target.closest("[data-ev]"):null;
   if(a) mide(a.getAttribute("data-ev"),{pagina:location.pathname});
 });
})();
