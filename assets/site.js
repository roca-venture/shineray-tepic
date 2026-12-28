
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
  var hero=document.querySelector(".hx-m");
  if(bar && hero && "IntersectionObserver" in window){
   new IntersectionObserver(function(e){ heroFuera=!e[0].isIntersecting; sync(); },{threshold:0}).observe(hero);
  }
  function sync(){
   if(!bar) return;
   bar.classList.toggle("is-on", heroFuera && hdr.classList.contains("is-hidden"));
  }

  var prog=document.querySelector(".hdr-prog i"), portada=document.getElementById("hx"), oscuro=!!portada || hdr.classList.contains("osc");

  function upd(){
   var y=window.scrollY||window.pageYOffset, d=y-last;

   shell.style.boxShadow = (y>12 && !oscuro)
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

   if(!bar){
     // sin barra de modelo el encabezado nunca se esconde: es donde está el botón de cotizar.
     // En la portada es transparente sobre el escenario y se vuelve negro sólido cuando el
     // borde de abajo del escenario pasa bajo él, como el de REO
     hdr.classList.remove("is-hidden"); acc=0;
     if(portada) hdr.classList.toggle("is-solid", portada.getBoundingClientRect().bottom <= hdr.offsetHeight);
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

 // ── giro lento: la imagen que va entre dos cuadros del 360
 // hondo.webp dice qué tan cerca de la cámara está cada punto del vehículo y resto.webp, los
 // pocos píxeles que ese modelo no explica (los hace _investigacion/3d/giro3d). Con eso la
 // tarjeta de video busca, para cada punto de la pantalla, el punto del vehículo que cae ahí en
 // ese instante del giro. Lo que un cuadro no alcanza a ver lo pone el otro. Un solo lienzo para
 // los cinco vehículos; sin WebGL el visor va de cuadro en cuadro.
 var mezcla=(function(){
  var cv=null, gl=null, u={}, fotos=[], hojas=[], reloj=0, probado=false;
  var VS="attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);}";
  // las medidas van en píxeles del cuadro de 1600 × 709. cam: seno y coseno de la altura, escala, distancia
  var FS=["precision highp float;varying vec2 q;uniform sampler2D A,B,M,R;uniform float cr;",
   "uniform vec4 cam;uniform vec2 zz,ca,cb,oa,ob,hoja,celda,tam;uniform float t,paso;",
   "const vec2 L=vec2(1600.,709.);",
   "float zde(vec2 p,vec2 o){return mix(zz.x,zz.y,texture2D(M,(o+clamp(p/L*celda,vec2(.5),celda-.5))/hoja).r);}",
   // va: a dónde llega el punto p con profundidad z al girar g, y su nueva profundidad
   "vec3 va(vec2 p,float z,vec2 c,vec2 c2,vec2 g){float k=cam.z*cam.w/(cam.w-z),x=(p.x-c.x)/k,w=-(p.y-c.y)/k,y=cam.y*z-cam.x*w,h=cam.x*z+cam.y*w;",
   " float x2=g.y*x-g.x*y,y2=g.x*x+g.y*y,z2=cam.y*y2+cam.x*h,w2=-cam.x*y2+cam.y*h,k2=cam.z*cam.w/(cam.w-z2);return vec3(c2.x+k2*x2,c2.y-k2*w2,z2);}",
   // busca: el camino contrario. xy = lugar en el cuadro, z = profundidad, w = qué tan bien cae
   "vec4 busca(vec2 s,float z,vec2 o,vec2 c,vec2 c2,vec2 g){vec2 a=s;vec3 r;for(int i=0;i<5;i++){r=va(a,z,c,c2,g);a+=s-r.xy;z=zde(a,o);}r=va(a,z,c,c2,g);",
   " float e=length(r.xy-s),b=abs(zde(a+vec2(3.,0.),o)-zde(a-vec2(3.,0.),o))+abs(zde(a+vec2(0.,3.),o)-zde(a-vec2(0.,3.),o));",
   " return vec4(a,r.z,(1.-smoothstep(.6,2.5,e))*(1.-.96*smoothstep(150.,420.,b*abs(g.x)*12.)));}",
   // mejor: prueba con la profundidad de ahí, la de adelante y la de atrás; gana lo que tapa
   "vec4 mejor(sampler2D S,vec2 s,vec2 o,vec2 c,vec2 c2,vec2 g){float z0=zde(s,o),r=26.,zl=min(zde(s+vec2(r,0.),o),zde(s-vec2(r,0.),o)),z1=max(max(zde(s+vec2(r,0.),o),zde(s-vec2(r,0.),o)),max(max(zde(s+vec2(r*.45,0.),o),zde(s-vec2(r*.45,0.),o)),z0));",
   " vec4 m=busca(s,z0,o,c,c2,g),n=busca(s,z1,o,c,c2,g),l=busca(s,zl,o,c,c2,g);if(l.w>.5&&(m.w<.5||texture2D(S,(m.xy+.5)/L).a<.5)&&texture2D(S,(l.xy+.5)/L).a>.5)m=l;float am=texture2D(S,(m.xy+.5)/L).a,an=texture2D(S,(n.xy+.5)/L).a;",
   " return (n.w>.5&&an>.5&&(n.z>m.z+30.||am<.5))||m.w<.3*n.w?n:m;}",
   // lee: muestreo bicúbico; sin esto el vehículo se ablanda a medio camino
   "vec4 lee(sampler2D S,vec2 p){vec2 x=p/L*tam,f=fract(x-.5),i=x-f,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,d=w2/w12;",
   " vec2 p0=(i-1.)/tam,p3=(i+2.)/tam,p1=(i+d)/tam;vec4 r=vec4(0.);",
   " r+=texture2D(S,vec2(p0.x,p0.y))*w0.x*w0.y+texture2D(S,vec2(p1.x,p0.y))*w12.x*w0.y+texture2D(S,vec2(p3.x,p0.y))*w3.x*w0.y;",
   " r+=texture2D(S,vec2(p0.x,p1.y))*w0.x*w12.y+texture2D(S,vec2(p1.x,p1.y))*w12.x*w12.y+texture2D(S,vec2(p3.x,p1.y))*w3.x*w12.y;",
   " r+=texture2D(S,vec2(p0.x,p3.y))*w0.x*w3.y+texture2D(S,vec2(p1.x,p3.y))*w12.x*w3.y+texture2D(S,vec2(p3.x,p3.y))*w3.x*w3.y;",
   " r=clamp(r,0.,1.);return vec4(min(r.rgb,r.a),r.a);}",
   "float re(vec2 p,float j){float c=mod(j,12.),f=floor(j/12.);return (texture2D(R,(vec2(c*200.,f*89.)+clamp((p+.5)/L*vec2(200.,89.),vec2(.5),vec2(199.5,88.5)))/vec2(2400.,1068.)).r*255.-128.)/127.*9.;}",
   "void main(){vec2 s=q*L-.5,c2=mix(ca,cb,t);float ga=t*paso,gb=(t-1.)*paso;",
   " vec4 a=mejor(A,s,oa,ca,c2,vec2(sin(ga),cos(ga))),b=mejor(B,s,ob,cb,c2,vec2(sin(gb),cos(gb)));",
   " vec2 h=a.w>.3?a.xy:s;h=vec2(re(h,cr),re(h,cr+1.));vec4 x=lee(A,a.xy+.5-t*h),y=lee(B,b.xy+.5+(1.-t)*h);float f=t*t*(3.-2.*t);",
   " float m=(1.-f)*(a.w+.02),n=f*(b.w+.02),dz=a.z-b.z;",
   " if(a.w>.5&&b.w>.5){m*=1.-.97*smoothstep(90.,260.,-dz)*y.a;n*=1.-.97*smoothstep(90.,260.,dz)*x.a;if(abs(dz)>60.){m*=mix(.1,1.,x.a);n*=mix(.1,1.,y.a);}}",
   " gl_FragColor=(m*x+n*y)/(m+n);}"].join("");
  function abrir(){
   probado=true;
   try{
    cv=document.createElement("canvas");
    // sin tarjeta de video (WebGL por software) saldría caro: mejor de cuadro en cuadro
    gl=cv.getContext("webgl",{antialias:false,depth:false,stencil:false,failIfMajorPerformanceCaveat:true});
    if(!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE)<3200){ gl=null; return; }
    var pr=gl.createProgram();
    [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]].forEach(function(d){
     var s=gl.createShader(d[0]); gl.shaderSource(s,d[1]); gl.compileShader(s); gl.attachShader(pr,s);
    });
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS)){ gl=null; return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW);
    var p=gl.getAttribLocation(pr,"p"); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
    ["A","B","M","R","cr","cam","zz","ca","cb","oa","ob","hoja","celda","tam","t","paso"].forEach(function(k){ u[k]=gl.getUniformLocation(pr,k); });
    gl.uniform1i(u.A,0); gl.uniform1i(u.B,1); gl.uniform1i(u.M,2); gl.uniform1i(u.R,4);
    cv.addEventListener("webglcontextlost",function(){ gl=null; fotos=[]; hojas=[]; });
   }catch(e){ gl=null; }
  }
  // sube una imagen a la tarjeta. Se decodifica aparte (createImageBitmap) para no trabar el giro
  function textura(lista,tope,im,gris){
   var x=null, j;
   for(j=0;j<lista.length;j++) if(lista[j].im===im){ lista[j].uso=++reloj; return lista[j].ok ? lista[j].tx : null; }
   if(!im || !im.complete || !im.naturalWidth) return null;
   if(lista.length<tope){ x={tx:gl.createTexture()}; lista.push(x); }
   else { x=lista[0]; for(j=1;j<lista.length;j++) if(lista[j].uso<x.uso) x=lista[j]; }
   x.im=im; x.ok=false; x.uso=++reloj;
   function pon(src){
    if(gl && x.im===im){
     var f=gris ? gl.LUMINANCE : gl.RGBA;
     gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D,x.tx);
     gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!gris);
     gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gris ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
     gl.texImage2D(gl.TEXTURE_2D,0,f,f,gl.UNSIGNED_BYTE,src);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
     x.ok=true;
    }
    if(src.close) src.close();
   }
   if(window.createImageBitmap) (gris ? createImageBitmap(im,{colorSpaceConversion:"none"}) : createImageBitmap(im)).then(pon,function(){ pon(im); });
   else pon(im);
   return null;
  }
  function foto(im){ return gl ? textura(fotos,6,im,false) : null; }
  return {
   puede:function(){ if(!probado) abrir(); return !!gl; },
   foto:foto,
   // k: cuadro del que sale; t: de 0 (cuadro k) a 1 (el siguiente). null si algo no ha llegado
   dibuja:function(im0,im1,hondo,resto,D,k,t){
    if(!gl) return null;
    var a=foto(im0), b=foto(im1), m=textura(hojas,4,hondo,true), r=textura(hojas,4,resto,true);
    if(!a || !b || !m || !r) return null;
    var w=im0.naturalWidth, h=im0.naturalHeight, n=D.n, j=(k+1)%n, e=D.e*Math.PI/180;
    if(cv.width!==w || cv.height!==h){ cv.width=w; cv.height=h; }
    gl.viewport(0,0,w,h);
    [[gl.TEXTURE0,a],[gl.TEXTURE1,b],[gl.TEXTURE2,m],[gl.TEXTURE4,r]].forEach(function(z){ gl.activeTexture(z[0]); gl.bindTexture(gl.TEXTURE_2D,z[1]); });
    gl.uniform1f(u.cr,2*k);
    gl.uniform4f(u.cam,Math.sin(e),Math.cos(e),D.s,D.D); gl.uniform2f(u.zz,D.za,D.zb);
    gl.uniform2f(u.ca,D.uv[2*k],D.uv[2*k+1]); gl.uniform2f(u.cb,D.uv[2*j],D.uv[2*j+1]);
    gl.uniform2f(u.oa,(k%D.col)*D.cw,Math.floor(k/D.col)*D.ch); gl.uniform2f(u.ob,(j%D.col)*D.cw,Math.floor(j/D.col)*D.ch);
    gl.uniform2f(u.hoja,D.cw*D.col,D.ch*Math.ceil(n/D.col)); gl.uniform2f(u.celda,D.cw,D.ch); gl.uniform2f(u.tam,w,h);
    gl.uniform1f(u.t,t); gl.uniform1f(u.paso,2*Math.PI/n);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    return cv;
   }
  };
 })();

 // ── 360: los cuadros se decodifican una sola vez y después solo se dibujan
 document.querySelectorAll(".spin").forEach(function(el){
  var n=+el.dataset.frames, base=el.dataset.src,
      img=el.querySelector(".spin-img");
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
  // los botones de ángulo (páginas de modelo) van fuera del escenario: data-ui dice cuáles son
  var ui=el.dataset.ui ? document.getElementById(el.dataset.ui) : null,
      marca=ui && ui.querySelector(".spin-rule i"), vistas=ui ? ui.querySelectorAll(".spin-v") : [], viaje=null;
  function norm(k){ return arco ? Math.max(0,Math.min(n-1,k)) : ((k%n)+n)%n; }
  function marcar(){
   if(marca) marca.style.left=(arco ? i/(n-1) : i/n)*100+"%";
   for(var v=0;v<vistas.length;v++) vistas[v].setAttribute("aria-pressed", +vistas[v].dataset.k===i ? "true" : "false");
  }

  var cache=new Array(n), pedido=false, cv=null, ctx=null,
      i=+(el.dataset.start||0), acc=0, vel=0, glide=null,
      arrastra=false, xPrev=0, dxPend=0, pintando=null, P=i;
  var reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // la plataforma es una sola y no gira (la maneja el escenario); aquí solo se
  // baja cada cuadro para que las llantas pisen y se dibuja el reflejo
  var plato=el.parentNode && el.parentNode.classList.contains("hs") ? el.parentNode : null,
      a0=+(el.dataset.a0||0), da=+(el.dataset.da||0),
      pa=+(el.dataset.pa||0), pb=+(el.dataset.pb||0), pr=+(el.dataset.pr||0);
  // Las fotos vienen alineadas por la llanta más baja (y≈656 de 709), no por el centro
  // del vehículo: de frente o en ¾ el centro queda alto y parece flotar. Cada cuadro
  // baja A·|cos| + B·|sen| − B (data.py, PLATO). Con la cámara resuelta (giro.json) no hace falta
  // la fórmula: data-ty trae la bajada exacta de cada cuadro.
  var TY=el.dataset.ty ? el.dataset.ty.split(",").map(Number) : null;
  // ty: bajada del cuadro sobre la tornamesa (%); tx: estirón elástico al llegar al
  // tope de una media vuelta (px). Los dos viven en el mismo transform.
  var ty=0, tx=0, estira=0, resorte=null;
  function pos(){ el.style.transform=(tx||ty) ? "translate("+tx+"px,"+ty+"%)" : ""; }
  function girar(){
   if(!plato) return;
   var t=(a0+da*P)*Math.PI/180;
   if(!pr) return;
   var b=pa*Math.abs(Math.cos(t))+pb*Math.abs(Math.sin(t))-pb, k=Math.floor(P);
   if(TY) b=TY[k%n]+(TY[(k+1)%n]-TY[k%n])*(P-k);
   ty=Math.round(b/709*10000)/100; pos();
  }
  girar();

  // reflejo en la plataforma: el mismo cuadro, volteado sobre la línea donde pisan las
  // llantas, tenue, recortado a la cara superior y desvanecido hacia el frente
  var rcv=null, rctx=null;
  function reflejo(im){
   if(!plato || !pr) return;
   var iw=im.naturalWidth||im.width, ih=im.naturalHeight||im.height;      // foto o lienzo
   if(!rcv){
    rcv=document.createElement("canvas"); rcv.className="hs-rf"; rcv.setAttribute("aria-hidden","true");
    // 25 % más alto que el cuadro: el frente de la plataforma queda por debajo del cuadro
    rcv.width=iw; rcv.height=Math.round(ih*1.25); rctx=rcv.getContext("2d");
    plato.insertBefore(rcv, el);
   }
   var w=rcv.width, h=ih, k=h/709, baja=ty/100*h, c=656*k+baja,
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
   P=i; pintar(im);
  }
  function pintar(im){
   if(!cv) lienzo(im.naturalWidth||im.width, im.naturalHeight||im.height);
   ctx.clearRect(0,0,cv.width,cv.height);
   ctx.drawImage(im,0,0,cv.width,cv.height);
   girar();                                                   // la base sigue al cuadro que sí se pintó
   reflejo(im);
   el.classList.add("is-ready");                              // recién aquí se oculta el <img>
  }
  function lista(k){ var c=cache[k]; return !!(c && c.complete && c.naturalWidth); }
  // de doce en doce, empezando por los vecinos del cuadro a la vista; si uno falla se vuelve a pedir
  var fila=[], bajando=0;
  function traer(k,prio){
   if(cache[k]) return;
   var im=new Image();
   im.decoding="async";
   if("fetchPriority" in im) im.fetchPriority=prio;
   cache[k]=im;
   if(prio==="high") baja(k); else { fila.push(k); sigue(); }
  }
  function sigue(){ while(bajando<12 && fila.length) baja(fila.shift()); }
  function baja(k){
   var im=cache[k], src=base+String(k).padStart(2,"0")+".webp", va=0;
   bajando++;
   im.onload=function(){ bajando--; if(k===i && !fino) dibujar(); intentar(); sigue(); };
   im.onerror=function(){ if(++va<4) setTimeout(function(){ im.src=src+"?"+va; },400*va); else { bajando--; sigue(); } };
   im.src=src;
  }
  function ocioso(f){ (window.requestIdleCallback||function(g){setTimeout(g,200);})(f); }

  // el juego completo pesa ~600 KB: si se baja de golpe le quita ancho de banda
  // a la imagen grande del encabezado, que es la que mide el LCP.
  // Primero el cuadro visible; el resto en baja prioridad y ya cargada la página.
  function cargar(prisa){
   if(pedido) return; pedido=true; el.classList.add("is-on");
   traer(i,"high");
   var demas=function(){
    for(var d=1;d<=n;d++){ traer((i+d)%n,"low"); traer((i-d+n)%n,"low"); }
    if(VEL && !lento && !reduce && mezcla.puede()){
     hondo=hojaDe("hondo"); resto=hojaDe("resto");
    }
   };
   if(prisa) demas();                                   // ya interactuó: lo quiere ahora
   else if(document.readyState==="complete") ocioso(demas);
   else window.addEventListener("load",function(){ ocioso(demas); },{once:true});
  }
  // las dos hojas del giro (hondo.webp y resto.webp) sirven igual para teléfono y computadora
  function hojaDe(q){
   var im=new Image(); im.decoding="async"; if("fetchPriority" in im) im.fetchPriority="low";
   im.onload=intentar; im.src=el.dataset.src+q+".webp"; return im;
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
   viaje=setInterval(function(){ ir(i+s); d-=s; if(!d){ clearInterval(viaje); viaje=null; } },1370/n);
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

  // ── giro lento (portada). Con los cuadros vecinos y las dos hojas en su lugar, la posición deja
  // de ir de cuadro en cuadro (i) y pasa a ser continua (P): el vehículo gira solo, muy despacio, hacia
  // donde la persona lo dejó. Arrastrar lo mueve; un toque o la barra espaciadora lo detiene.
  var VEL=el.dataset.giro ? n/(+el.dataset.vuelta||60) : 0,      // cuadros por segundo
      G=VEL ? JSON.parse(el.dataset.giro) : null, hondo=null, resto=null,
      fino=false, v=0, sentido=1, quieta=false, vista=true, rueda=null, tAnt=0,
      vpx=0, tMov=0, rumbo=0, corrido=0, tBaja=0;
  function intentar(){
   if(!VEL || fino || !hondo || !hondo.naturalWidth || !resto.naturalWidth || arrastra || glide) return;
   for(var k=-8;k<=8;k++) if(!lista(norm(i+k))) return;          // los demás siguen llegando mientras gira
   if(!mezcla.puede()) return;
   fino=true; P=i; v=0;
   el.setAttribute("aria-label","Vista 360° que gira sola. Arrastra o usa las flechas para girarla; toca o presiona espacio para detenerla");
   rodar();
  }
  function rodar(){
   if(fino && !rueda && vista && plato.classList.contains("is-cur")){ tAnt=0; rueda=requestAnimationFrame(ciclo); }
  }
  function cercana(k){ for(var d=0;d<n;d++){ if(lista(norm(k+d))) return norm(k+d); if(lista(norm(k-d))) return norm(k-d); } return k; }
  // espera: si falta un cuadro no pinta nada (el giro lento se detiene un instante, no brinca)
  function pintarP(espera){
   P=((P%n)+n)%n;
   var k=Math.floor(P)%n, t=P-Math.floor(P), sig=(k+1)%n, im=null;
   i=Math.round(P)%n;
   if(lista(k) && lista(sig)){
    im=t<.004 ? cache[k] : mezcla.dibuja(cache[k],cache[sig],hondo,resto,G,k,t);
    mezcla.foto(cache[k]); mezcla.foto(cache[sig]);
    mezcla.foto(cache[(k+(sentido>0 ? 2 : n-1))%n]);           // la que sigue, para que ya esté
   }
   if(!im && espera && cv) return false;
   pintar(im || cache[cercana(i)]);
   return true;
  }
  function ciclo(ts){
   rueda=null;
   if(!vista || !plato.classList.contains("is-cur")) return;
   if(!mezcla.puede()){ fino=false; dibujar(); return; }       // se perdió la tarjeta de video
   var lenta=!arrastra && Math.abs(v)<=VEL*2, dt=tAnt ? (ts-tAnt)/1000 : 0;
   // solo, no hace falta pintar cada refresco: 60 por segundo, 30 en pantallas chicas
   if(tAnt && lenta && dt<(el.clientWidth<700 ? .029 : .014)){ rueda=requestAnimationFrame(ciclo); return; }
   tAnt=ts; dt=Math.min(.1,dt);
   var meta=quieta ? 0 : sentido*VEL, antes=P;
   if(arrastra){ P-=dxPend/paso()*sent; dxPend=0; }
   else { v+=(meta-v)*(1-Math.exp(-dt/(Math.abs(v)>VEL*1.5 ? .32 : .8))); P+=v*dt; }
   if(!pintarP(lenta)) P=antes;
   if(!arrastra && !meta && Math.abs(v)<.03){ v=0; return; }
   rueda=requestAnimationFrame(ciclo);
  }
  function finoAbajo(){ v=0; vpx=0; rumbo=0; corrido=0; tMov=tBaja=performance.now(); rodar(); }
  function finoMueve(dx){
   var a=performance.now(); vpx=vpx*.6+dx/Math.max(4,a-tMov)*400; tMov=a;
   rumbo=rumbo*.8+dx; corrido+=Math.abs(dx); dxPend+=dx; rodar();
  }
  function finoSuelta(e){
   P-=dxPend/paso()*sent; dxPend=0;
   var a=performance.now();
   if(corrido>=5){
    quieta=false;
    if(rumbo) sentido=(rumbo>0 ? -1 : 1)*sent;                 // sigue hacia el lado al que la giraron
    v=a-tMov>90 ? 0 : Math.max(-n,Math.min(n,-vpx/paso()*sent));
   } else if(e.type!=="pointercancel" && a-tBaja<400) quieta=!quieta;
   rodar();
  }

  function abajo(e){
   if(e.button && e.button!==0) return;
   e.preventDefault();
   cargar(true);
   if(glide){ cancelAnimationFrame(glide); glide=null; }
   if(viaje){ clearInterval(viaje); viaje=null; }
   if(resorte){ cancelAnimationFrame(resorte); resorte=null; }
   arrastra=true; xPrev=e.clientX; vel=0; acc=0; dxPend=0; rumbo=0;
   if(fino) finoAbajo();
   el.classList.add("is-drag");
   try{ el.setPointerCapture(e.pointerId); }catch(_){}
  }
  function mueve(e){
   if(!arrastra) return;
   var dx=e.clientX-xPrev; xPrev=e.clientX;
   if(fino){ finoMueve(dx); return; }
   vel=vel*0.75+dx*0.25; rumbo=rumbo*.8+dx;
   encolar(dx);
  }
  function suelta(e){
   if(!arrastra) return;
   arrastra=false; el.classList.remove("is-drag");
   try{ el.releasePointerCapture(e.pointerId); }catch(_){}
   if(fino){ finoSuelta(e); return; }
   if(rumbo) sentido=(rumbo>0 ? -1 : 1)*sent;
   if(estira){                                           // regresa del estirón
    if(reduce){ estira=0; tx=0; pos(); }
    else (function r(){
     estira*=.72; tx=Math.max(-36,Math.min(36,estira*.3));
     if(Math.abs(tx)<.5){ estira=0; tx=0; resorte=null; } else resorte=requestAnimationFrame(r);
     pos();
    })();
   }
   // sin inercia en media vuelta: un jalón corto la mandaba de un extremo al otro
   if(arco || reduce || Math.abs(vel)<1.2){ intentar(); return; }
   (function f(){
    vel*=0.945; encolar(vel);
    glide = Math.abs(vel)>0.35 ? requestAnimationFrame(f) : null;
    if(!glide) intentar();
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
   if(fino && (e.key===" " || e.key==="Enter")){ e.preventDefault(); if(!e.repeat){ quieta=!quieta; rodar(); } return; }
   if(e.key!=="ArrowLeft" && e.key!=="ArrowRight") return;
   var s=(e.key==="ArrowRight"?1:-1)*sent;
   e.preventDefault(); cargar(true); sentido=s;
   if(fino){ P=Math.round(P)+s; pintarP(); rodar(); } else ir(i+s);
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
   cargar(); rodar();
   if(reduce || guinado || (VEL && mezcla.puede())) return;     // si gira solo, no hace falta
   guinado=true;
   var guino=function(reintento){
    // en media vuelta, si arranca en un extremo, el empujoncito va hacia adentro
    var sg=(arco && i+6>n-1) ? -1 : 1;
    var f=Math.max(1,Math.round(n/36)), m=3*f;                 // 30° de ida y vuelta, en cualquier juego
    if(!lista(norm(i+m*sg))){ if(reintento) setTimeout(function(){ guino(false); },1600); return; }
    var i0=i, k=0;
    var t=setInterval(function(){ k++; ir(i0+sg*(k<=m ? k : 2*m-k)); if(k>=2*m) clearInterval(t); },110/f);
   };
   setTimeout(function(){ guino(true); },700);
  }
  // en la portada hay cinco visores y solo uno a la vista: ese lo activa la portada
  // al elegirlo, y los demás no gastan datos
  if(el.hasAttribute("data-diferido")){
   el.addEventListener("spin:activar",activar);
   // fuera de la pantalla no gira ni gasta batería
   if(VEL && "IntersectionObserver" in window) new IntersectionObserver(function(ent){
    vista=ent[ent.length-1].isIntersecting; rodar();
   }).observe(el);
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

 // ── escenario: acomoda la bodega, la plataforma y el vehículo (portada y páginas de modelo).
 // «actual» devuelve el vehículo a la vista; la función que regresa se llama al cambiarlo.
 function escenario(hx, actual){
  var bgw=hx.querySelector(".hx-bgw"), vehBox=hx.querySelector(".hx-veh"), tt=hx.querySelector(".hx-tt"),
      todos=hx.querySelectorAll(".hs"), bgY=0, FOTO=1.5;         // la foto es 2400 × 1600
  // el horizonte de la bodega a la altura de la cámara de cada vehículo (data-hz del
  // modelo, en fracción del cuadro; data-hz de la foto, en fracción de su alto)
  function alinear(){
   var s=actual(); if(!bgw || !vehBox || !s) return;
   var tel=window.matchMedia("(max-width:680px)").matches;   // teléfono: vehículo sin reducir
   var hz=+((tel ? s.dataset.hz1 : s.dataset.hz)||0); if(!hz) return;
   var b=bgw.getBoundingClientRect(), v=vehBox.getBoundingClientRect();
   var top0=b.top-bgY, W=b.width, H=b.height;
   var dh=Math.max(W/FOTO, H), off=(H-dh)/2;                   // foto en «cover», centrada
   var y=(v.top+hz*v.height)-(top0+off+(+bgw.dataset.hz)*dh);
   // tope: lo que sobra de foto arriba y abajo; en teléfono la foto es más baja que el
   // escenario y se desvanece en los bordes, así que puede correrse sin dejar huecos
   var hr=hx.getBoundingClientRect(), sobra=Math.min(hr.top-top0, top0+H-hr.bottom);
   var tope=sobra>0 ? sobra : H*.3; y=Math.max(-tope,Math.min(tope,y));
   bgY=y; bgw.style.transform="translate3d(0,"+y.toFixed(1)+"px,0)";
  }
  // la plataforma única toma el centro y el alto de elipse del modelo a la vista
  function plataforma(){
   var s=actual(); if(!tt || !s) return;
   var v=(s.dataset.tt||"").split(",");
   if(v.length<2) return;
   tt.style.setProperty("--tt-c",(+v[0]*100)+"%");
   tt.style.setProperty("--tt-h",(+v[1]*100)+"%");
  }
  // cada vehículo se reduce alrededor del punto donde pisa (centro de la plataforma)
  for(var e=0;e<todos.length;e++){
   var esc=+(todos[e].dataset.tam||1), c0=+((todos[e].dataset.tt||"").split(",")[0]||.9);
   todos[e].style.setProperty("--k", esc);
   todos[e].style.transformOrigin="50% "+(c0*100)+"%";
  }
  var tic=null;
  window.addEventListener("resize",function(){ if(!tic) tic=requestAnimationFrame(function(){ tic=null; alinear(); }); });
  return function(){ alinear(); plataforma(); };
 }
 // página de modelo: un solo vehículo. Se vuelve a acomodar cuando entran las fuentes,
 // que cambian el alto del título
 (function(){
  var m=document.querySelector(".hx-m"); if(!m) return;
  var veh=m.querySelector(".hs"), acomodar=escenario(m,function(){ return veh; });
  acomodar();
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(acomodar);
 })();

 // ── portada: escenario 360 con regla de modelos, como un configurador
 // Va después de los visores para que ya estén escuchando «spin:activar».
 (function(){
  var hx=document.getElementById("hx"); if(!hx) return;
  var datosEl=document.getElementById("hxDatos"), datos;
  try{ datos=JSON.parse(datosEl.textContent); }catch(e){ return; }
  var n=datos.length; if(!n) return;
  var slides=hx.querySelectorAll(".hs"), tabs=hx.querySelectorAll(".hx-tab"),
      flechas=hx.querySelectorAll(".hx-arr");
  function q(s){ return hx.querySelector(s); }
  var tipo=q("[data-hx-k]"), frase=q("[data-hx-h]"),
      precio=q("[data-hx-p]"), wa=q("[data-hx-wa]"), cod=q("[data-hx-w]"), ficha=q("[data-hx-u]");
  var i=+hx.dataset.inicio||0;
  var regla=q(".hx-ruler"), cursor=q(".hx-cur");

  function flecha(b, k, txt){
   var d=datos[k];
   b.setAttribute("aria-label", txt+": "+d.n);
   var w=b.querySelector('[data-a="w"]');
   if(w) w.textContent=d.w;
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
   if(cod) cod.textContent=d.c;
   if(wa) wa.href=d.wa;
   if(ficha) ficha.href=d.u;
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
  // «Arrastra para girar» junto al ratón, como en REO: sale al acercarlo al vehículo, lo sigue,
  // se quita al arrastrar y vuelve con el siguiente movimiento. Con el dedo no aparece
  var pista=q(".hx-pista");
  if(pista && window.PointerEvent)(function(){
   var ancho=0;
   function quitar(){ pista.hidden=true; }
   function seguir(e){
    if(e.pointerType!=="mouse" || e.buttons) return quitar();
    var r=hx.getBoundingClientRect();
    pista.hidden=false;
    ancho=ancho||pista.offsetWidth;
    var x=Math.min(e.clientX-r.left+18, hx.clientWidth-ancho-8);      // no se sale por la derecha
    pista.style.transform="translate("+Math.round(x)+"px,"+Math.round(e.clientY-r.top+20)+"px)";
   }
   for(var s=0;s<slides.length;s++){
    var sp=slides[s].querySelector(".spin"); if(!sp) continue;
    sp.addEventListener("pointerenter",seguir);
    sp.addEventListener("pointermove",seguir);
    sp.addEventListener("pointerdown",quitar);
    sp.addEventListener("pointerleave",quitar);
   }
  })();
  // los vehículos que se asoman a los lados también llevan a su modelo
  for(var s=0;s<slides.length;s++)(function(s){
   slides[s].addEventListener("click",function(){
    if(slides[s].classList.contains("is-prev") || slides[s].classList.contains("is-next")) ir(s);
   });
  })(s);

  var irBase=ir;
  var acomodar=escenario(hx,function(){ return slides[i]; });
  ir=function(k,foco,pasando){ irBase(k,foco,pasando); acomodar(); };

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
  // «sobra 1 cm» / «sobran 12 cm»; lo que sobra se redondea hacia abajo y lo que falta, hacia arriba
  function sobra(p){ var c=Math.floor(p.d/10); return (c===1 ? "sobra " : "sobran ")+c+" cm de "+NOM[p.k]; }
  function falta(f){
   var s=f.map(function(x){ return x.c+" cm de "+x.n; });
   return (f.length===1 && f[0].c===1 ? "falta " : "faltan ")+(s.length>1 ? s.slice(0,-1).join(", ")+" y "+s[s.length-1] : s[0]);
  }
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
     if(d<0) faltan.push({c:Math.ceil(-d/10),n:NOM[k]});
     // lo que cuenta es lo que sobra en proporción a la holgura que pide cada medida
     var r=d/HOLGURA[k];
     if(peor===null || r<peor.r) peor={k:k,d:d,r:r};
    });
    var td=tr.querySelector(".cabe-v");
    td.className="cabe-v";
    if(!peor){ td.textContent=""; return; }
    if(faltan.length){ td.classList.add("no"); td.textContent="No cabe, "+falta(faltan); }
    else if(peor.d<HOLGURA[peor.k]){ td.classList.add("justo"); td.textContent="Justo, "+sobra(peor); }
    else { td.classList.add("ok"); td.textContent="Cabe y "+sobra(peor); }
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
   var t="Hola, soy "+nom+". "+(mod==="no-se" ? "Todavía no sé qué modelo me conviene." : "Me interesa "+mod+".")
     +(giro ? " Voy a mover: "+giro+"." : "")+" Quiero saber precio y disponibilidad en Tepic.";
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
