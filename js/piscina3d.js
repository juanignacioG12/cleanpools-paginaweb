/* Clean Pools SJ — escena 3D atada al scroll. WebGL2 puro, sin librerías.
   Todo lo que se ve es función de P (0 a 1), la posición del scroll en #recorrido.
   data-escena elige el guion: inicio · limpieza · mantenimiento */
(function(){
'use strict';
var root=document.getElementById('recorrido');
if(!root||!document.documentElement.classList.contains('con3d'))return;
var cv=document.getElementById('escena'),QUE=root.dataset.escena||'inicio';
var gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
function sin3d(){document.documentElement.classList.remove('con3d');}
if(!gl){sin3d();return;}
var movil=Math.min(screen.width,screen.height)<700;

/* ───────── utilidades ───────── */
var PISO=-1.62,LLENO=-0.12;
function cl(x,a,b){return x<a?a:x>b?b:x}
function lin(p,a,b){return cl((p-a)/(b-a),0,1)}
function sm(p,a,b){var t=lin(p,a,b);return t*t*(3-2*t)}
function mix(a,b,t){return a+(b-a)*t}
function hex(h){var n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255].map(function(v){return Math.pow(v/255,2.2)})}
function sub(a,b){return[a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function cross(a,b){return[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function norm(a){var l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]}
function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
function mul(a,b){var o=new Float32Array(16);for(var c=0;c<4;c++)for(var r=0;r<4;r++){var s=0;for(var k=0;k<4;k++)s+=a[k*4+r]*b[c*4+k];o[c*4+r]=s}return o}
function look(e,t){var z=norm(sub(e,t)),x=norm(cross([0,1,0],z)),y=cross(z,x);
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,e),-dot(y,e),-dot(z,e),1])}
function persp(tf,as,n,f,sx,sy){return new Float32Array([1/(tf*as),0,0,0,0,1/tf,0,0,-sx,-sy,(f+n)/(n-f),-1,0,0,2*f*n/(n-f),0])}
function ortho(s,n,f){return new Float32Array([1/s,0,0,0,0,1/s,0,0,0,0,2/(n-f),0,0,0,(f+n)/(n-f),1])}
/* traslación · giro Y · giro local Z o X · escala */
function M(x,y,z,ry,s,rz,rx){ry=ry||0;if(s===undefined)s=1;var c=Math.cos(ry),q=Math.sin(ry);
  var m=new Float32Array([c*s,0,-q*s,0,0,s,0,0,q*s,0,c*s,0,x,y,z,1]);
  if(rz){var a=Math.cos(rz),b=Math.sin(rz);m=mul(m,new Float32Array([a,b,0,0,-b,a,0,0,0,0,1,0,0,0,0,1]))}
  if(rx){var d=Math.cos(rx),e=Math.sin(rx);m=mul(m,new Float32Array([1,0,0,0,0,d,e,0,0,-e,d,0,0,0,0,1]))}
  return m}
var ID=M(0,0,0);
function vara(a,b,g){var d=sub(b,a),y=norm(d),x=norm(cross(y,Math.abs(y[1])>.98?[1,0,0]:[0,1,0])),z=cross(x,y);return new Float32Array([x[0]*g,x[1]*g,x[2]*g,0,d[0],d[1],d[2],0,z[0]*g,z[1]*g,z[2]*g,0,a[0],a[1],a[2],1])}
function m3(a,b,t){return[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]}
var sd=7;function rnd(){sd=(sd*16807)%2147483647;return sd/2147483647}
function rr(a,b){return a+(b-a)*rnd()}

/* ───────── constructor de geometría ───────── */
function G(){this.d=[]}
G.prototype={
 tri:function(a,b,c,col,m,pa,pb,pc){var n=norm(cross(sub(b,a),sub(c,a))),d=this.d;pa=pa||[0,0,0];
  [[a,pa],[b,pb||pa],[c,pc||pa]].forEach(function(v){d.push(v[0][0],v[0][1],v[0][2],n[0],n[1],n[2],col[0],col[1],col[2],m,v[1][0],v[1][1],v[1][2])})},
 quad:function(a,b,c,e,col,m,p){this.tri(a,b,c,col,m,p);this.tri(a,c,e,col,m,p)},
 uvq:function(a,b,c,e,col,m){this.tri(a,b,c,col,m,[0,1,0],[1,1,0],[1,0,0]);this.tri(a,c,e,col,m,[0,1,0],[1,0,0],[0,0,0])},
 box:function(x,y,z,X,Y,Z,h,m,p){var c=typeof h=='string'?hex(h):h;m=m||0;
  this.quad([x,Y,z],[x,Y,Z],[X,Y,Z],[X,Y,z],c,m,p);this.quad([x,y,z],[X,y,z],[X,y,Z],[x,y,Z],c,m,p);
  this.quad([x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z],c,m,p);this.quad([X,y,z],[x,y,z],[x,Y,z],[X,Y,z],c,m,p);
  this.quad([X,y,Z],[X,y,z],[X,Y,z],[X,Y,Z],c,m,p);this.quad([x,y,z],[x,y,Z],[x,Y,Z],[x,Y,z],c,m,p)},
 /* perfil convexo [x,y] extruido en z */
 ext:function(pf,z,Z,h,m){var c=hex(h),n=pf.length,i;for(i=0;i<n;i++){var a=pf[i],b=pf[(i+1)%n];this.quad([a[0],a[1],Z],[b[0],b[1],Z],[b[0],b[1],z],[a[0],a[1],z],c,m||0)}
  for(i=1;i<n-1;i++){[z,Z].forEach(function(k){this.tri([pf[0][0],pf[0][1],k],[pf[i][0],pf[i][1],k],[pf[i+1][0],pf[i+1][1],k],c,m||0)},this)}},
 cyl:function(p,q,r,r2,s,h,m){this.tube([p,q],r,s,h,m,r2,true)},
 tube:function(pts,r,s,h,m,r2,cap){var c=typeof h=='string'?hex(h):h,prev,i,j;for(i=0;i<pts.length;i++){
   var d=norm(sub(pts[Math.min(i+1,pts.length-1)],pts[Math.max(i-1,0)])),u=norm(cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),v=cross(d,u),R=r2===undefined?r:mix(r,r2,i/(pts.length-1)),g=[];
   for(j=0;j<s;j++){var a=j/s*6.2832;g.push([0,1,2].map(function(k){return pts[i][k]+(u[k]*Math.cos(a)+v[k]*Math.sin(a))*R}))}
   if(prev)for(j=0;j<s;j++){var k=(j+1)%s;this.quad(prev[j],prev[k],g[k],g[j],c,m||0)}
   if(cap&&(i==0||i==pts.length-1))for(j=1;j<s-1;j++)this.tri(g[0],g[j],g[j+1],c,m||0);
   prev=g}},
 blob:function(x,y,z,rx,ry,rz,h,m,p,det){var c=typeof h=='string'?hex(h):h,self=this,f=det?ICO2:ICO1,q=rnd()*6;
  f.forEach(function(t){var v=t.map(function(o){var k=1+.13*Math.sin(o[0]*5.1+q)*Math.cos(o[1]*4.3+o[2]*3.7+q);return[x+o[0]*rx*k,y+o[1]*ry*k,z+o[2]*rz*k]});
   var s=rr(.86,1.12);self.tri(v[0],v[1],v[2],[c[0]*s,c[1]*s,c[2]*s],m,p)})},
 /* vuelve a subir una pieza que cambia de forma (la manguera) */
 otra:function(o){gl.bindBuffer(gl.ARRAY_BUFFER,o.b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.d),gl.DYNAMIC_DRAW);o.n=this.d.length/13;return o},
 fin:function(){var a=gl.createVertexArray(),b=gl.createBuffer();gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.d),gl.STATIC_DRAW);
  [[0,3,0],[1,3,12],[2,3,24],[3,1,36],[4,3,40]].forEach(function(q){gl.enableVertexAttribArray(q[0]);gl.vertexAttribPointer(q[0],q[1],gl.FLOAT,false,52,q[2])});
  var n=this.d.length/13;this.d=null;return{a:a,n:n,b:b}}
};
var ICO1=(function(){var t=1.618,v=[[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]].map(norm);
 return[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].map(function(f){return f.map(function(i){return v[i]})})})();
var ICO2=[];ICO1.forEach(function(t){function h(a,b){return norm([a[0]+b[0],a[1]+b[1],a[2]+b[2]])}var a=h(t[0],t[1]),b=h(t[1],t[2]),c=h(t[2],t[0]);ICO2.push([t[0],a,c],[a,t[1],b],[c,b,t[2]],[a,b,c])});
function curva(p,n){var o=[],i,j;for(i=0;i<p.length-1;i++){var a=p[Math.max(i-1,0)],b=p[i],c=p[i+1],d=p[Math.min(i+2,p.length-1)];
 for(j=0;j<n;j++){var t=j/n;o.push([0,1,2].map(function(k){return .5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t*t*t)}))}}o.push(p[p.length-1]);return o}

/* ───────── el mundo ─────────
   materiales: 0 liso · 1 venecita · 2 piedra · 3 pasto · 4 vidrio · 5 follaje · 6 luz · 7 lejano · 9 hojas flotando · 10 brillo · 11 logo */
function mundo(){
 var g=new G(),i,j;
 // pileta 10 × 5
 var T=hex('#2f9fc4');
 g.quad([-5,PISO,-2.5],[5,PISO,-2.5],[5,PISO,2.5],[-5,PISO,2.5],T,1);
 g.quad([-5,PISO,-2.5],[5,PISO,-2.5],[5,-.08,-2.5],[-5,-.08,-2.5],T,1);
 g.quad([-5,PISO,2.5],[5,PISO,2.5],[5,-.08,2.5],[-5,-.08,2.5],T,1);
 g.quad([-5,PISO,-2.5],[-5,PISO,2.5],[-5,-.08,2.5],[-5,-.08,-2.5],T,1);
 g.quad([5,PISO,-2.5],[5,PISO,2.5],[5,-.08,2.5],[5,-.08,-2.5],T,1);
 g.cyl([-.0,PISO,0],[0,PISO+.015,0],.12,.12,14,'#5b6a72',10);
 // borde y solado
 var B='#e2d5c0',S='#c7b296';
 [[-5.4,-2.9,5.4,-2.46],[-5.4,2.46,5.4,2.9],[-5.4,-2.46,-4.96,2.46],[4.96,-2.46,5.4,2.46]].forEach(function(r){g.box(r[0],-.09,r[1],r[2],.04,r[3],B,2)});
 [[-8,-8,8,-2.9],[-8,2.9,8,5],[-8,-2.9,-5.4,2.9],[5.4,-2.9,8,2.9]].forEach(function(r){g.box(r[0],-.2,r[1],r[2],0,r[3],S,2)});
 // terreno con hueco
 [[-200,-200,200,-8],[-200,5,200,200],[-200,-8,-8,5],[8,-8,200,5]].forEach(function(r){g.box(r[0],-.5,r[1],r[2],-.05,r[3],'#6f9a3c',3)});
 // huella de entrada
 g.box(9.6,-.3,-60,10.3,-.03,70,'#b9ad9b',2);g.box(11.3,-.3,-60,12,-.03,70,'#b9ad9b',2);
 // casa
 var W='#34475a',R='#f2f1ec';
 g.box(-9,0,-14,6,3.1,-9,W);
 g.box(-9.6,3.1,-14.6,6.8,3.42,-6.9,R);g.box(-9.6,-.1,-9,6.8,.02,-7.9,S,2);
 [[-8.9],[-3.6],[1.6],[6.3]].forEach(function(a){g.box(a[0],0,-7.35,a[0]+.16,3.1,-7.19,R)});
 [[-8.2,-4.4],[-3.8,.0],[.6,3]].forEach(function(a){g.box(a[0],.08,-9.06,a[1],2.6,-8.98,'#6d9bb4',4);
  var n=Math.round((a[1]-a[0])/1.2);for(j=0;j<=n;j++){var x=mix(a[0],a[1],j/n);g.box(x-.035,.05,-9.0,x+.035,2.66,-8.93,'#16222e')}g.box(a[0],2.6,-9,a[1],2.68,-8.93,'#16222e')});
 for(i=0;i<16;i++)g.box(3.4+i*.155,0,-9.0,3.4+i*.155+.11,3.1,-8.92,i%3?'#a56f42':'#b67e4e');
 g.box(-7,3.42,-13.4,-3,4.5,-10.6,R);
 // cerco vivo y macetas
 for(i=0;i<20;i++)g.blob(-34+i*1.15,.7,-15.5+rr(-.2,.2),.85,.9,.7,'#4d7a35',5,[-34+i*1.15,0,-15.5]);
 [[-7.4,-7.1],[7.3,-7.2],[7.2,4.3],[-7.4,4.3]].forEach(function(a){g.cyl([a[0],0,a[1]],[a[0],.5,a[1]],.2,.29,10,'#c0633a');for(j=0;j<5;j++)g.blob(a[0]+rr(-.16,.16),.72+rr(-.08,.2),a[1]+rr(-.16,.16),.24,.28,.24,j%2?'#5c9440':'#7db04a',5,[a[0],.5,a[1]])});
 // álamos
 function alamo(x,z,h){var c=rnd()<.5?'#5d8f38':'#75a344';g.cyl([x,-.1,z],[x,h*.75,z],.14,.03,5,'#8d8172');
  for(var k=0;k<9;k++){var y=h*(.14+.08*k),a=rnd()*6.28,l=h*.12;g.cyl([x,y,z],[x+Math.cos(a)*l*.45,y+l*1.5,z+Math.sin(a)*l*.45],.045,.01,3,'#8d8172')}
  g.blob(x,h*.34,z,h*.1,h*.24,h*.1,c,5,[x,h*.2,z],1);g.blob(x+.1,h*.6,z,h*.088,h*.26,h*.088,c,5,[x,h*.4,z],1);g.blob(x,h*.83,z,h*.05,h*.19,h*.05,c,5,[x,h*.6,z],1)}
 for(i=0;i<21;i++)alamo(-37+i*3.4+rr(-.5,.5),-24+rr(-1.2,1.2),rr(8.5,12));
 for(i=0;i<7;i++)alamo(19+rr(-.6,.6),-20+i*4.1,rr(8,11));
 // árboles redondos
 [[-13.5,-6,4.4],[-16,2,3.8],[15,-9,4.2],[-12,-12.5,4.8],[15.3,4,3.3]].forEach(function(t){var x=t[0],z=t[1],h=t[2];g.cyl([x,-.1,z],[x,h*.5,z],.17,.1,6,'#7a6552');
  for(var k=0;k<8;k++){var a=k*.79+rnd();g.cyl([x,h*.42,z],[x+Math.cos(a)*h*.26,h*rr(.68,.95),z+Math.sin(a)*h*.26],.06,.012,4,'#7a6552')}
  for(k=0;k<6;k++){a=k*1.05;g.blob(x+Math.cos(a)*h*.17,h*rr(.62,.84),z+Math.sin(a)*h*.17,h*.21,h*.18,h*.21,k%2?'#5f9a3a':'#7fb249',5,[x,h*.55,z],1)}});
 // viñedo sanjuanino
 for(i=0;i<8;i++)for(j=0;j<15;j++){var vx=-20-i*2.5,vz=-13+j*1.9;if(j%2==0)g.box(vx-.04,0,vz-.04,vx+.04,1.35,vz+.04,'#97806a');g.cyl([vx,0,vz+.5],[vx,.8,vz+.6],.05,.03,4,'#6b5442');g.blob(vx,1,vz,.42,.44,1.02,j%3?'#5b8f36':'#86a83f',5,[vx,.85,vz])}
 for(i=0;i<8;i++)g.box(-20.02-i*2.5,1.28,-13,-19.98-i*2.5,1.31,14,'#7c7468');
 // matas de pasto
 for(i=0;i<900;i++){var a=rnd()*6.28,d=rr(8.5,30),x=Math.cos(a)*d*1.1,z=Math.sin(a)*d*.8;if((x>-9.8&&x<9.2&&z>-15&&z<5.8)||(x>9.3&&x<12.3))continue;var h=rr(.08,.24),c=hex(rnd()<.5?'#7da844':'#5f8d33');
  for(j=0;j<3;j++){var u=x+rr(-.09,.09),w=z+rr(-.09,.09);g.tri([u-.025,-.05,w],[u+.025,-.05,w],[u+rr(-.06,.06),h,w+rr(-.05,.05)],c,3)}}
 // precordillera
 [[-150,34,'#8d8fa3',3],[-105,17,'#a08d80',9]].forEach(function(q){var px,py;for(i=0;i<=60;i++){var x=-260+i*8.7,y=q[1]*(.45+.55*Math.abs(Math.sin(i*.37+q[3])*Math.cos(i*.21+q[3]*2))+.16*Math.sin(i*1.9));
   if(i){var c=hex(q[2]),s=rr(.82,1.1),mx=(x+px)/2,my=Math.max(y,py)*.45;c=c.map(function(v){return v*s});var c2=c.map(function(v){return v*.8});
    g.tri([px,-1,q[0]+10],[x,-1,q[0]+10],[mx,my,q[0]+4],c,7);g.tri([px,py,q[0]],[mx,my,q[0]+4],[px,-1,q[0]+10],c2,7);g.tri([x,y,q[0]],[x,-1,q[0]+10],[mx,my,q[0]+4],c,7);g.tri([px,py,q[0]],[x,y,q[0]],[mx,my,q[0]+4],c2,7)}px=x;py=y}});
 // luces de jardín
 [[-8.6,5.6],[-8.6,-1],[8.7,5.6],[8.7,-3.4],[-4,5.7],[4,5.7]].forEach(function(a){g.cyl([a[0],-.05,a[1]],[a[0],.45,a[1]],.045,.045,6,'#20303c');g.cyl([a[0],.45,a[1]],[a[0],.6,a[1]],.075,.075,8,'#ffd9a0',6)});
 return g.fin()}

function escalera(){var g=new G(),i;
 // escalera de la pileta
 [1.35,1.85].forEach(function(z){g.tube(curva([[5.5,.0,z],[5.5,.75,z],[5.2,.95,z],[4.93,.7,z],[4.93,-1.25,z]],5),.028,7,'#dfe7ea',10)});
 for(i=0;i<4;i++)g.box(4.87,-.35-i*.28,1.35,4.99,-.32-i*.28,1.85,'#dfe7ea',10);
 return g.fin()}

function hojas(){var g=new G();for(var i=0;i<110;i++){var x=rr(-4.8,4.8),z=rr(-2.35,2.35),a=rnd()*6.28,l=rr(.05,.12),c=hex(['#8a5a26','#a9772f','#6d4a22','#7c7a2c'][i%4]),u=Math.cos(a)*l,v=Math.sin(a)*l,p=[x,0,z];
 g.quad([x-u,.012,z-v],[x+v*.45,.03,z-u*.45],[x+u,.014,z+v],[x-v*.45,.02,z+u*.45],c,9,p)}return g.fin()}

function camioneta(){var g=new G(),w='#f6f7f7',A=.86;
 g.ext([[-2.25,.42],[2.2,.42],[2.28,.62],[2.22,.92],[1.25,1.06],[-2.25,1.06]],-A,A,w,10);
 g.ext([[-2.25,1.06],[1.22,1.06],[.62,1.72],[.45,1.78],[-2.18,1.84]],-A+.05,A-.05,w,10);
 g.box(-2.3,.36,-A+.02,2.3,.46,A-.02,'#2a333b');g.box(2.2,.42,-A+.05,2.34,.62,A-.05,'#39434c');g.box(-2.36,.42,-A+.05,-2.22,.6,A-.05,'#39434c');
 g.quad([1.235,1.08,-.72],[1.235,1.08,.72],[.66,1.69,.68],[.66,1.69,-.68],hex('#20323f'),4,[1,0,0]);
 [-1,1].forEach(function(s){var z=s*(A-.045);
  g.quad([1.08,1.1,z],[.18,1.1,z],[.18,1.66,z],[.6,1.66,z],hex('#20323f'),4,[1,0,0]);
  var a=[-2.1,1.76,z],b=[.02,1.76,z],c=[.02,.62,s*(A+.006)],d=[-2.1,.62,s*(A+.006)];
  var L=[-1.62,1.7,s*(A+.012)],Q=[-.38,1.7,s*(A+.012)],N=[-.38,.86,s*(A+.012)],K=[-1.62,.86,s*(A+.012)];
  if(s>0)g.uvq(K,N,Q,L,[1,1,1],11);else g.uvq(N,K,L,Q,[1,1,1],11);
  g.quad([-2.25,.56,s*(A+.008)],[2.2,.56,s*(A+.008)],[2.2,.64,s*(A+.008)],[-2.25,.7,s*(A+.008)],hex('#0077b6'),10);
  g.quad([-2.25,.72,s*(A+.008)],[1.7,.66,s*(A+.008)],[1.7,.69,s*(A+.008)],[-2.25,.79,s*(A+.008)],hex('#00b4d8'),10);
  g.box(.98,1.08,s*A,1.12,1.26,s*(A+.17),'#2a333b');
  g.box(2.2,.68,s*.78-.1,2.27,.86,s*.78+.1,'#fff2d2',6);g.box(-2.27,.72,s*.76-.08,-2.24,1,s*.76+.08,'#c2281f');
  g.box(-2,1.86,s*.6-.02,.35,1.9,s*.6+.02,'#2a333b')});
 g.box(-1.8,1.8,-.62,-1.74,1.9,.62,'#2a333b');g.box(.1,1.78,-.62,.16,1.9,.62,'#2a333b');
 g.cyl([-2.5,1.94,-.35],[1.1,1.94,-.35],.025,.025,6,'#cfd6da',10);g.cyl([-2.3,1.94,-.2],[.9,1.94,-.2],.03,.03,6,'#1f78d1');
 [.12,.42].forEach(function(z){g.box(-2.2,1.91,z,.6,1.96,z+.04,'#e0a63a')});for(var i=0;i<8;i++)g.box(-2+i*.33,1.92,.12,-1.96+i*.33,1.95,.46,'#e0a63a');
 return g.fin()}
function rueda(){var g=new G();g.cyl([0,0,-.11],[0,0,.11],.35,.35,18,'#1b2024');[-1,1].forEach(function(s){g.cyl([0,0,s*.1],[0,0,s*.125],.21,.19,12,'#c9d0d4',10);for(var i=0;i<5;i++){var a=i*1.2566;g.cyl([Math.cos(a)*.11,Math.sin(a)*.11,s*.12],[Math.cos(a)*.11,Math.sin(a)*.11,s*.135],.035,.035,6,'#4a545b')}});return g.fin()}

function equipo(){var g=new G();
 g.box(5.75,.02,2.0,6.55,.08,2.45,'#2a333b');g.cyl([5.85,.27,2.22],[6.3,.27,2.22],.17,.17,14,'#1f78d1');g.cyl([6.3,.27,2.22],[6.52,.27,2.22],.2,.2,14,'#2a333b');g.box(5.95,.4,2.12,6.2,.52,2.32,'#14507f');
 g.cyl([6.41,.4,2.22],[6.41,.58,2.22],.06,.06,8,'#c9d0d4',10);
 var az='#1f86dc';
 g.tube(curva([[6.41,.58,2.22],[6.2,.85,2.2],[5.7,.7,2.3],[5.1,.3,2.25],[4.72,-.3,2.15],[4.6,-1.1,2.05],[4.3,-1.52,1.8],[3.7,-1.56,1.5]],7),.05,8,az);
 g.tube(curva([[6.5,.27,2.22],[7.1,.12,2.6],[7.9,.06,3.6],[9,.03,4.6],[10.8,.03,6.2],[13.5,.03,7.4]],7),.05,8,az);
 var c=[];for(var i=0;i<60;i++){var a=i*.42;c.push([6.7+Math.cos(a)*(.42+i*.001),.06+(i%15)*.004+Math.floor(i/15)*.09,.9+Math.sin(a)*(.42)])}g.tube(c,.045,7,az);
 g.box(7.1,.0,-.4,7.5,.75,.0,'#f2b51d');g.box(7.12,.75,-.38,7.48,.82,-.02,'#1b2024');g.cyl([7.3,.12,-.45],[7.3,.12,.05],.14,.14,10,'#1b2024');
 [[6.2,-.9,'#1f78d1'],[6.55,-1.15,'#ffffff'],[6.2,-1.35,'#ffffff']].forEach(function(b){g.cyl([b[0],0,b[1]],[b[0],.34,b[1]],.15,.15,12,b[2]);g.cyl([b[0],.34,b[1]],[b[0],.4,b[1]],.09,.09,10,'#0b4f80')});
 return g.fin()}

/* ───────── operario ─────────
   Mallas suaves; brazos y piernas se resuelven por cinemática inversa, así las manos agarran la herramienta y los pies pisan. */
function malla(g,P,col,m,pv){var n=P.length,k=P[0].length,N=[],i,j;function at(i,j){return P[cl(i,0,n-1)][(j+k)%k]}
 for(i=0;i<n;i++){N.push([]);for(j=0;j<k;j++)N[i].push(norm(cross(sub(at(i,j+1),at(i,j-1)),sub(at(i+1,j),at(i-1,j)))))}
 function v(i,j){j=j%k;var p=P[i][j],q=N[i][j],c=typeof col=='function'?col(p):col,w=pv===0?[0,0,0]:p;g.d.push(p[0],p[1],p[2],q[0],q[1],q[2],c[0],c[1],c[2],m,w[0],w[1],w[2])}
 for(i=0;i<n-1;i++)for(j=0;j<k;j++){v(i,j);v(i,j+1);v(i+1,j+1);v(i,j);v(i+1,j+1);v(i+1,j)}}
/* anillos [y, zc, rx, rz, xc?] interpolados suave; e = exponente de la superelipse */
function anillos(R,sub_,k,e,def){var o=[],n=R.length,i,t,h;function C(a,b,c,d,t){return .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t)}
 for(i=0;i<n-1;i++)for(h=0;h<sub_+(i==n-2?1:0);h++){t=h/sub_;var r=[0,1,2,3,4].map(function(q){function z(u){return R[cl(u,0,n-1)][q]||0}return C(z(i-1),z(i),z(i+1),z(i+2),t)}),l=[];
  for(var j=0;j<k;j++){var a=j/k*6.28319,c=Math.cos(a),s=Math.sin(a),p=[r[4]+Math.max(r[2],.0005)*Math.sign(c)*Math.pow(Math.abs(c),2/e),r[0],r[1]+Math.max(r[3],.0005)*Math.sign(s)*Math.pow(Math.abs(s),2/e)];l.push(def?def(p,r):p)}o.push(l)}return o}
function bola(g,c,r,col,m,pv){var P=[];for(var i=0;i<=8;i++){var a=i/8*Math.PI,l=[];for(var j=0;j<14;j++){var b=j/14*6.28319;l.push([c[0]+r[0]*Math.sin(a)*Math.cos(b),c[1]+r[1]*Math.cos(a),c[2]+r[2]*Math.sin(a)*Math.sin(b)])}P.push(l)}malla(g,P,col,m,pv)}
function gs(x,w){return Math.exp(-x*x/(w*w))}
var PIEL=hex('#c08a66'),REM=hex('#2388dc'),PAN=hex('#8f7853'),BOTA=hex('#2b2723'),GORRO=hex('#8a8763');
function tronco(){var g=new G();
 malla(g,anillos([[.822,.004,.196,.156],[.86,.004,.196,.155],[.93,.002,.188,.144],[1.02,-.003,.172,.126],[1.12,-.004,.170,.121],[1.22,-.004,.184,.127],[1.31,0,.194,.126],[1.375,.006,.196,.114],[1.422,.01,.160,.094],[1.455,.01,.105,.074],[1.475,.006,.074,.066]],4,36,2.35,function(p){
   // pectorales, omóplatos y caída de la tela en la cintura
   var f=p[2]<0?1:-1;p[2]-=f*.010*gs(p[1]-1.28,.07)*(gs(p[0]-.08,.06)+gs(p[0]+.08,.06));p[2]+=.006*Math.sin(p[0]*42+p[1]*9)*gs(p[1]-.88,.07);p[0]+=.005*Math.sin(p[2]*50+p[1]*30)*gs(p[1]-.95,.09);return p}),REM,14);
 malla(g,anillos([[1.468,.006,.076,.068],[1.482,.004,.074,.066],[1.486,.004,.066,.058],[1.47,.004,.062,.054]],2,24,2),hex('#15659f'),16);
 return g.fin()}
function cadera(){var g=new G();malla(g,anillos([[.775,0,.05,.06],[.80,0,.13,.10],[.85,0,.163,.116],[.91,0,.164,.115],[.955,0,.160,.112]],3,30,2.4),PAN,16);
 malla(g,anillos([[.895,0,.166,.117],[.90,0,.170,.121],[.93,0,.169,.120],[.935,0,.164,.115]],1,30,2.4),hex('#2a211a'),10);return g.fin()}
function cabeza(){var g=new G();
 malla(g,anillos([[1.42,.012,.062,.060],[1.47,.008,.055,.056],[1.53,.004,.053,.056],[1.57,.004,.05,.055]],3,20,2),PIEL,15);
 malla(g,anillos([[1.503,-.052,.006,.008],[1.507,-.050,.030,.030],[1.522,-.036,.047,.053],[1.545,-.020,.060,.073],[1.575,-.010,.068,.087],[1.61,-.003,.0725,.094],[1.65,.002,.0755,.0975],[1.69,.005,.075,.096],[1.725,.006,.066,.084],[1.752,.006,.044,.056],[1.763,.006,.006,.008]],5,48,2.12,function(p){
   if(p[2]<-.02){var x=p[0],y=p[1],ax=Math.abs(x),d=0;
    d+=.021*gs(y-1.592,.011)*gs(x,.0125)+.012*gs(y-1.609,.017)*gs(x,.009)+.006*gs(y-1.632,.014)*gs(x,.010);   // nariz
    d+=.007*gs(y-1.588,.007)*gs(ax-.013,.007);                                                              // aletas
    d-=.0095*gs(y-1.630,.012)*gs(ax-.031,.016);                                                             // cuencas
    d+=.0055*gs(y-1.649,.009)*gs(ax-.028,.024);                                                             // cejas
    d+=.0045*gs(y-1.603,.016)*gs(ax-.045,.016);                                                             // pómulos
    d+=.0050*gs(y-1.563,.0045)*gs(x,.019)+.0055*gs(y-1.553,.005)*gs(x,.017)-.003*gs(y-1.5585,.002)*gs(x,.021)-.004*gs(y-1.541,.006)*gs(x,.025); // boca
    d+=.005*gs(y-1.518,.012)*gs(x,.02);                                                                     // mentón
    p[2]-=d}return p}),PIEL,15);
 [-1,1].forEach(function(s){bola(g,[s*.0765,1.612,.008],[.008,.030,.018],PIEL,15);bola(g,[s*.082,1.622,.012],[.006,.018,.012],PIEL,15)});
 // gorro de ala ancha, blando
 malla(g,anillos([[1.672,.004,.086,.107],[1.70,.005,.087,.108],[1.735,.006,.084,.104],[1.765,.006,.075,.093],[1.782,.006,.05,.062],[1.786,.006,.002,.002]],3,36,2.15),GORRO,16);
 var P=[];for(var i=0;i<=7;i++){var t=i/7,l=[];for(var j=0;j<48;j++){var a=j/48*6.28319,r=t*.064;l.push([(.085+r)*Math.cos(a),1.678-t*t*.026+t*.010*Math.sin(a*3+.8)-t*.016*Math.abs(Math.cos(a)),.004+(.106+r)*Math.sin(a)])}P.push(l)}
 for(i=0;i<3;i++)P.push(P[7-i].map(function(p){return[p[0]*(1-i*.004),p[1]-.004,p[2]*(1-i*.004)]}));malla(g,P,GORRO,16);
 malla(g,anillos([[1.679,.004,.0875,.1085],[1.681,.004,.089,.110],[1.697,.005,.0895,.1105],[1.699,.005,.088,.109]],1,36,2.15),hex('#5d5b41'),16);
 return g.fin()}
function brazo(){var g=new G(); // hombro en 0, codo en -0.29
 malla(g,anillos([[-.31,0,.034,.034],[-.28,0,.040,.040],[-.2,0,.044,.045],[-.1,0,.047,.049]],3,18,2),PIEL,15,0);
 malla(g,anillos([[-.165,0,.050,.053],[-.170,0,.062,.066],[-.16,0,.064,.068],[-.10,0,.062,.066],[-.05,.0,.060,.064],[-.01,0,.054,.059],[.018,0,.038,.044],[.030,0,.004,.004]],3,24,2.1),REM,16);return g.fin()}
function antebrazo(s){var g=new G(); // codo en 0, puño cerrado en -0.325
 malla(g,anillos([[.028,0,.012,.012],[.015,0,.033,.034],[-.02,0,.039,.040],[-.07,-.002,.042,.041],[-.14,0,.036,.034],[-.2,0,.029,.025],[-.245,0,.027,.020],[-.28,0,.037,.020],[-.325,0,.042,.022],[-.345,.002,.036,.018],[-.352,.002,.01,.006]],3,20,2.1),PIEL,15,0);
 for(var i=0;i<4;i++){var x=-.032+i*.0212,l=i==0||i==3?.9:1,c=[[x,-.335,-.002],[x,-.358*1,-.014],[x,-.357,-.036*l],[x,-.338,-.050*l],[x,-.317,-.046*l],[x,-.306,-.030*l]];g.tube(curva(c,3),.0102,8,PIEL,17,.0085,true)}
 g.tube(curva([[s*-.036,-.283,-.006],[s*-.050,-.302,-.024],[s*-.040,-.318,-.042],[s*-.018,-.326,-.054]],3),.0125,8,PIEL,17,.010,true);
 if(s<0){malla(g,anillos([[-.214,0,.031,.026],[-.216,0,.034,.029],[-.232,0,.033,.027],[-.234,0,.03,.023]],1,18,2),hex('#1b2024'),16,0);bola(g,[0,-.224,.027],[.017,.017,.006],hex('#1b2024'),10,0)}
 return g.fin()}
function muslo(){var g=new G();malla(g,anillos([[-.47,0,.05,.052],[-.44,-.004,.069,.072],[-.36,-.002,.071,.076],[-.22,.0,.081,.088],[-.10,.004,.087,.097],[-.04,.004,.080,.092],[.0,.004,.06,.07],[.02,.004,.01,.01]],4,26,2.15,function(p){p[2]+=.004*Math.sin(p[1]*48+p[0]*22);return p}),PAN,16);return g.fin()}
function canilla(){var g=new G();malla(g,anillos([[.055,0,.02,.02],[.035,-.003,.056,.056],[0,-.004,.068,.069],[-.1,.006,.066,.072],[-.22,.006,.062,.066],[-.33,.002,.064,.068],[-.395,0,.070,.077],[-.41,0,.071,.078],[-.405,0,.05,.055]],4,24,2.1,function(p){p[2]+=.0045*Math.sin(p[1]*62+p[0]*30)*gs(p[1]+.36,.12);p[0]+=.003*Math.sin(p[1]*55+p[2]*40)*gs(p[1]+.34,.12);return p}),PAN,16);return g.fin()}
function bota(){var g=new G(); // tobillo en 0, suela en -0.085
 malla(g,anillos([[.05,.0,.042,.046],[.01,.0,.045,.052],[-.02,-.012,.047,.068],[-.045,-.040,.049,.108],[-.062,-.052,.051,.128],[-.068,-.054,.051,.130]],4,26,2.3),BOTA,10);
 malla(g,anillos([[-.064,-.054,.055,.136],[-.068,-.054,.057,.138],[-.084,-.054,.056,.137],[-.0855,-.054,.02,.05],[-.0856,-.054,.001,.001]],1,26,2.5),hex('#121110'),0);
 for(var i=0;i<4;i++)g.tube([[-.022,-.004-i*.011,-.052-i*.017],[0,.000-i*.011,-.058-i*.018],[.022,-.004-i*.011,-.052-i*.017]],.0028,5,'#8f8a80',0);return g.fin()}
function lanza(){var g=new G();g.cyl([0,.05,0],[0,-.30,0],.021,.019,12,'#f2b51d',10);g.box(-.017,-.02,.0,.017,.03,.12,'#22282d');g.cyl([0,-.30,0],[0,-.33,0],.026,.022,12,'#22282d');g.cyl([0,-.33,0],[0,-.94,0],.0095,.0095,10,'#c9d0d4',10);g.cyl([0,-.92,0],[0,-1.0,0],.017,.012,12,'#22282d');return g.fin()}

function pt(m,p){return[0,1,2].map(function(i){return m[i]*p[0]+m[4+i]*p[1]+m[8+i]*p[2]+m[12+i]})}
function ipt(m,p){var d=[p[0]-m[12],p[1]-m[13],p[2]-m[14]],q=m[0]*m[0]+m[1]*m[1]+m[2]*m[2];return[0,1,2].map(function(i){return(m[i*4]*d[0]+m[i*4+1]*d[1]+m[i*4+2]*d[2])/q})}
/* pieza con origen en a que apunta (-y) hacia b; h = hacia dónde queda su espalda (+z) */
function hueso(a,b,h){var y=norm(sub(a,b)),x=norm(cross(y,h)),z=cross(x,y);return new Float32Array([x[0],x[1],x[2],0,y[0],y[1],y[2],0,z[0],z[1],z[2],0,a[0],a[1],a[2],1])}
function ik(a,t,l1,l2,po){var d=sub(t,a),L=Math.min(Math.hypot(d[0],d[1],d[2]),l1+l2-.003),u=norm(d),c=cl((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),s=Math.sqrt(1-c*c),k=dot(po,u),v=norm([po[0]-u[0]*k,po[1]-u[1]*k,po[2]-u[2]*k]);
 return[[0,1,2].map(function(i){return a[i]+u[i]*l1*c+v[i]*l1*s}),[0,1,2].map(function(i){return a[i]+u[i]*L})]}
/* o: inc inclinación · gir giro de hombros · aga agachado · mira cabeza abajo · man [derecha, izquierda] en coordenadas del operario · paso {f fase, a amplitud, d dirección local} */
function operario(Q,o,add){var put=function(k,m){add(O[k],mul(Q,m))},ag=o.aga||0,st=o.paso,b=-.012-.024*st.a*Math.abs(Math.cos(st.f)),y0=b-ag*.40,z0=ag*.16;
 var C=M(0,y0,z0);put('cadera',C);
 var T=mul(mul(M(0,.90+y0,z0,o.gir||0),M(0,0,0,0,1,0,-(o.inc||0))),M(0,-.90,0));put('tronco',T);
 put('cabeza',mul(mul(mul(T,M(0,1.48,.005,-(o.gir||0)*.85)),M(0,0,0,0,1,0,-(o.mira||0))),M(0,-1.48,-.005)));
 [1,-1].forEach(function(s,i){
  // pierna
  var f=st.f+(i?Math.PI:0),A=.235*Math.abs(st.d[1])+.13*Math.abs(st.d[0]),w=Math.sin(f)*A*st.a,l=Math.max(0,Math.cos(f)),pie=[s*(.098+.03*ag)+st.d[0]*w,.087+l*l*.085*st.a,st.d[1]*w-.01-(i?0:.05)*ag],h=[s*.088,.905+y0,z0],r=ik(h,pie,.43,.42,[s*.12,0,-1]);
  put('muslo',hueso(h,r[0],[0,.0,1]));put('canilla',hueso(r[0],r[1],[0,0,1]));
  put('bota',M(r[1][0],r[1][1],r[1][2],-s*.10,1,0,-l*st.a*.30*(st.d[1]<0?1:-1)*Math.abs(st.d[1])));
  // brazo
  var H=pt(T,[s*.172,1.382,.008]),mano=o.man&&o.man[i]||pt(T,[s*(.245),.80+.01*Math.sin(f),-.05-Math.sin(f)*.13*st.a*Math.abs(st.d[1])]),q=ik(H,mano,.29,.325,o.man&&o.man[i]?[s*.55,-.8,.35]:[s*.2,-.1,1]);
  put('brazo',hueso(H,q[0],[0,.15,1]));put(i?'anteI':'anteD',hueso(q[0],q[1],o.man&&o.man[i]?[0,1,.35]:[0,.1,1]))})}
function andar(o,o2,an,k){var dx=o2[0]-o[0],dz=o2[2]-o[2],m=Math.hypot(dx,dz),c=Math.cos(an),s=Math.sin(an),lx=c*dx-s*dz,lz=s*dx+c*dz,L=Math.max(m,1e-6),sg=(dx+dz)<0?-1:1;
 lx/=L;lz/=L;return{f:(o[0]+o[2])*sg*(Math.abs(lz)>.6?6.7:11.5),a:cl(m/.006,0,1),d:[lx,lz]}}

function reposeras(){var g=new G();[[-5.6,-5.0],[-3.9,-5.0]].forEach(function(a){var x=a[0],z=a[1];g.box(x-.33,.26,z-.4,x+.33,.33,z+1.1,'#ffffff');
  g.quad([x-.33,.33,z-.4],[x+.33,.33,z-.4],[x+.33,.82,z-.95],[x-.33,.82,z-.95],hex('#ffffff'),0);g.quad([x-.27,.36,z-.38],[x+.27,.36,z-.38],[x+.27,.8,z-.88],[x-.27,.8,z-.88],hex('#ff8a4c'),0);g.box(x-.27,.33,z-.38,x+.27,.38,z+1.02,'#ff8a4c');
  [[-.28,-.3],[.28,-.3],[-.28,1],[.28,1]].forEach(function(o){g.box(x+o[0]-.025,0,z+o[1]-.025,x+o[0]+.025,.27,z+o[1]+.025,'#ffffff')})});
 g.cyl([-4.75,0,-5],[-4.75,2.5,-5],.035,.035,8,'#f6f1e6');return g.fin()}
function sombrilla(){var g=new G(),n=12;for(var i=0;i<n;i++){var a=i/n*6.2832,b=(i+1)/n*6.2832,c=hex(i%2?'#ffffff':'#00b4d8');g.tri([0,0,0],[Math.cos(a)*1.5,-.5,Math.sin(a)*1.5],[Math.cos(b)*1.5,-.5,Math.sin(b)*1.5],c,0);
  g.quad([Math.cos(a)*1.5,-.5,Math.sin(a)*1.5],[Math.cos(b)*1.5,-.5,Math.sin(b)*1.5],[Math.cos(b)*1.5,-.64,Math.sin(b)*1.5],[Math.cos(a)*1.5,-.64,Math.sin(a)*1.5],c,0)}return g.fin()}
function salvavidas(){var g=new G(),n=24,m=10,i,j;function P(i,j){var a=i/n*6.2832,b=j/m*6.2832,r=.42+.15*Math.cos(b);return[Math.cos(a)*r,.07+.15*Math.sin(b),Math.sin(a)*r]}
 for(i=0;i<n;i++)for(j=0;j<m;j++)g.quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1),hex(Math.floor(i/3)%2?'#ffffff':'#ff7a45'),10);return g.fin()}

/* piezas del mantenimiento */
function palo(){var g=new G();g.cyl([0,0,0],[0,.45,0],1,1,16,'#1f78d1');g.cyl([0,.45,0],[0,1,0],.78,.78,16,'#dfe7ea',10);return g.fin()}
function cabezal(t){var g=new G();
 if(t==0){g.box(-.27,0,-.1,.27,.05,.1,'#1f78d1');g.box(-.27,-.03,-.09,.27,.0,-.07,'#ffffff');g.box(-.27,-.03,.07,.27,.0,.09,'#ffffff');g.cyl([0,.04,0],[0,.13,0],.05,.045,8,'#0b4f80');[-.24,.24].forEach(function(x){[-.1,.1].forEach(function(z){g.cyl([x-.02,-.01,z],[x+.02,-.01,z],.04,.04,8,'#1b2024')})})}
 if(t==1){g.box(-.24,-.05,.03,.24,.05,.07,'#1f78d1');g.box(-.23,-.045,-.04,.23,.045,.03,'#f4f6f2')}
 if(t==2){g.box(-.13,-.06,.0,.13,.06,.05,'#2f9e5b');g.box(-.13,-.06,-.04,.13,.06,.0,'#ffd23f')}
 return g.fin()}
function tapa(){var g=new G();g.cyl([0,0,0],[0,.03,0],.17,.16,18,'#ffffff',10);g.box(-.05,.03,-.012,.05,.04,.012,'#c9d3d8');return g.fin()}
function canasto(){var g=new G(),i;for(i=0;i<12;i++){var a=i*.5236;g.cyl([Math.cos(a)*.1,0,Math.sin(a)*.1],[Math.cos(a)*.13,.17,Math.sin(a)*.13],.008,.008,4,'#ffffff')}
 g.cyl([0,-.01,0],[0,.01,0],.1,.1,12,'#ffffff');var c=[],d=[];for(i=0;i<=12;i++){a=i*.5236;c.push([Math.cos(a)*.13,.17,Math.sin(a)*.13]);d.push([Math.cos(i*.2618)*.13,.17+Math.sin(i*.2618)*.16,0])}g.tube(c,.012,5,'#ffffff');g.tube(d,.009,5,'#ffffff');
 for(i=0;i<26;i++){a=rnd()*6.28;var r=rnd()*.1,x=Math.cos(a)*r,z=Math.sin(a)*r,y=.08+rnd()*.12;g.tri([x-.05,y,z],[x+.05,y+rr(-.03,.03),z+.02],[x+rr(-.03,.03),y+.02,z+.06],hex(['#8a5a26','#a9772f','#6d4a22','#7c7a2c'][i%4]),0)}return g.fin()}
/* comparador de pH y cloro: el líquido vira de vC a vV */
function test(){var g=new G();g.box(-.17,0,-.035,.17,.36,.0,'#ffffff',10);g.box(-.19,0,-.06,.19,.035,.07,'#0077b6',10);
 [[-.085,'#d3357a','#ef7d5a'],[.085,'#f6efbb','#ffd21f']].forEach(function(t){var h=hex(t[2]),x=t[0];
  [[0,.035,.045],[1,.215,.045]].forEach(function(){});
  for(var j=0;j<14;j++){var a=j/14*6.2832,b=(j+1)/14*6.2832,r=.05,P=function(q,y){return[x+Math.cos(q)*r,y,.045+Math.sin(q)*r]};g.quad(P(a,.04),P(b,.04),P(b,.25),P(a,.25),hex(t[1]),12,h);g.tri([x,.25,.045],P(a,.25),P(b,.25),hex(t[1]),12,h)}
  g.cyl([x,.27,.045],[x,.33,.045],.054,.054,14,'#0b4f80')});return g.fin()}

/* ───────── shaders ───────── */
var COM=`#version 300 es
precision highp float;precision highp int;precision highp sampler2DShadow;
uniform vec3 uCam,uSun,uSunC,uZen,uHor,uAmb;uniform float uT,uNight,uSummer,uLevel,uFront,uScale,uWet,uMurk,uFogD,uDir,uHoj,uTurb,uSub,uSum,uVira;uniform vec3 uPol;uniform mat4 uSM;
`;
var FUN=`
uniform sampler2DShadow uSh;uniform float uTx;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return ns(p)*.5+ns(p*2.03+7.1)*.28+ns(p*4.1+3.3)*.15+ns(p*8.3)*.07;}
float sombra(vec3 p,vec3 n){vec4 q=uSM*vec4(p+n*.05,1.);vec3 s=q.xyz*.5+.5;if(any(greaterThan(abs(q.xyz),vec3(.99))))return 1.;float r=0.;
 r+=texture(uSh,vec3(s.xy+vec2(-.7,-.7)*uTx,s.z-.0012));r+=texture(uSh,vec3(s.xy+vec2(.7,-.7)*uTx,s.z-.0012));r+=texture(uSh,vec3(s.xy+vec2(-.7,.7)*uTx,s.z-.0012));r+=texture(uSh,vec3(s.xy+vec2(.7,.7)*uTx,s.z-.0012));return r*.25;}
vec3 cielo(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,y),.7));float s=max(dot(d,uSun),0.);
 c+=uSunC*(pow(s,6.)*.035+pow(s,90.)*.12)*(1.-uNight*.8);
 if(d.y>.02){vec2 q=d.xz/(d.y+.22)*1.5+uT*.004;float k=smoothstep(.5,.82,fb(q+3.));c=mix(c,mix(uHor*1.1,vec3(1.)*dot(uAmb,vec3(.5))+uSunC*.12,.6),k*.6*smoothstep(.02,.2,d.y)*(1.-uNight*.85));}
 return c;}
float cau(vec2 p){p*=1.9;float t=uT*.55;vec2 q=p;float c=0.;for(int i=0;i<3;i++){float f=float(i);q=p+vec2(cos(t-q.x*1.1+f)+sin(t*.8+q.y*1.3),sin(t-q.y*1.2+f*2.)+cos(t*.9+q.x));c+=1./length(vec2(p.x/(sin(q.x+t*.4)*5.+.001)+.0,p.y/(cos(q.y+t*.3)*5.+.001)+.0)+.6);}
 float w=abs(sin(q.x*1.7)*cos(q.y*1.7));return pow(1.-w,5.)*1.5+.55;}
// revestimiento de la pileta: venecita + verdín + sarro
vec3 venecita(vec3 p,vec3 n,out float br){vec2 u=abs(n.y)>.5?p.xz:abs(n.z)>.5?p.xy:p.zy;vec2 g=u/.125;vec2 fw=fwidth(g);float lod=clamp(1.-max(fw.x,fw.y)*1.3,0.,1.);
 vec2 id=floor(g),f=abs(fract(g)-.5);float r=h1(id);vec3 c=mix(vec3(.05,.33,.55),vec3(.24,.68,.83),r);c=mix(vec3(.13,.50,.69),c,.3+.7*lod);
 if(abs(n.y)<.5&&p.y>-.38){vec3 b=r<.35?vec3(.02,.09,.27):r<.7?vec3(.04,.24,.5):vec3(.5,.78,.88);c=mix(vec3(.08,.27,.48),b,lod);}
 float jt=smoothstep(.43,.47,max(f.x,f.y))*lod;c=mix(c,vec3(.72,.82,.85),jt*.6);
 float nz=fb(u*2.1+n.xz*3.),n2=fb(u*7.);
 float limpio=smoothstep(-.12,.12,p.x-uFront+(n2-.5)*.5);
 float vd=smoothstep(.12,.5,nz+.24-(abs(n.y)<.5?(p.y+1.6)*.08:-.12))*.94;vec3 mu=mix(vec3(.045,.075,.018),vec3(.14,.19,.05),n2);if(n.y>.5)mu=mix(mu,vec3(.13,.085,.04),smoothstep(.4,.62,nz));
 c=mix(c,mu,vd*(1.-limpio));
 float ban=abs(n.y)<.5?smoothstep(-.44,-.3,p.y+(n2-.5)*.13)*smoothstep(-.02,-.09,p.y):0.;
 float cr=step(0.,1.)*smoothstep(.3,.52,fb(vec2(u.x*5.,u.y*13.)));float ido=smoothstep(-.1,.1,uDir*(uScale-p.x)+(n2-.5)*.6);
 c=mix(c,vec3(.56,.49,.37)*(.6+.75*n2),ban*cr*(1.-ido)*.95);
 // mantenimiento: polvo en el piso y película en las paredes
 if(uPol.z>.001){if(n.y>.5)c=mix(c,vec3(.12,.08,.03),smoothstep(.28,.5,fb(u*1.25+3.)+.12*n2)*.9*smoothstep(-.1,.14,uPol.x-p.x+(n2-.5)*.25)*uPol.z);
  else c=mix(c,vec3(.045,.12,.015),(.5+.45*smoothstep(.3,.55,nz))*smoothstep(-.1,.14,p.x-uPol.y+(n2-.5)*.25)*uPol.z);}
 // boca del skimmer
 if(p.x<-4.9&&abs(n.x)>.5){vec2 k=abs(p.zy-vec2(.8,-.2));if(k.x<.24&&k.y<.17)c=k.x>.19||k.y>.12?vec3(.8):vec3(.012,.02,.025);}
 br=mix(.08,1.,limpio);return c;}
vec3 luzNoche(vec3 p,vec3 n){vec3 o=vec3(0);if(uNight>.001){vec2 d=max(abs(p.xz)-vec2(5.,2.5),0.);float q=length(d);o+=vec3(.05,.55,.72)*exp(-q*1.1)*.55*step(-.02,p.y)*(.35+.65*max(0.,dot(n,normalize(vec3(-p.x,.8,-p.z)))));
  float w=smoothstep(-9.05,-8.9,p.z)*exp(-max(p.z+8.9,0.)*.42)*smoothstep(-11.,-7.,p.x)*smoothstep(8.,4.,p.x);o+=vec3(1.,.55,.22)*w*.85;}
 return o*uNight;}
vec3 bajoAgua(vec3 p,vec3 n){vec3 a=vec3(-3.,-.75,-2.4),b=vec3(3.,-.75,-2.4);vec3 u=a-p,v=b-p;float k=(.25+max(dot(n,normalize(u)),0.))/(.35+dot(u,u))+(.25+max(dot(n,normalize(v)),0.))/(.35+dot(v,v));return vec3(.32,.95,1.)*(k*1.9+.24);}
vec3 poolLit(vec3 p,vec3 n,float sub){float br;vec3 c=venecita(p,n,br);float s=sombra(p,n);float nl=max(dot(n,uSun),0.);float ao=mix(.52,1.,smoothstep(-1.7,.05,p.y));ao*=mix(.72,1.,smoothstep(0.,.5,min(5.-abs(p.x),min(2.5-abs(p.z)+(abs(n.z)>.5?1.:0.),p.y+1.62+(abs(n.y)>.5?1.:0.)))));
 float k=sub>0.?mix(1.,cau(abs(n.y)>.5?p.xz:p.xy+p.z),min(sub*2.5,1.)*br):1.;
 vec3 L=uSunC*nl*s*k+uAmb*ao;L+=bajoAgua(p,n)*uNight*step(.001,sub);return c*L;}
vec3 subagua(vec3 c,vec3 p){vec3 d=p-uCam;float l=length(d);d/=max(l,1e-4);vec3 tr=exp(-l*vec3(.34,.075,.05));float s=0.,j=.5+.22*(fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5);
 for(int i=0;i<8;i++){vec3 q=uCam+d*min(l,8.)*(float(i)+j)/8.;vec2 k=q.xz+uSun.xz/max(uSun.y,.25)*(uLevel-q.y);s+=max(cau(k*.36)-.72,0.);}
 vec3 b=vec3(.015,.27,.40)*(uSunC*.34+uAmb)*(.85+.5*d.y);return c*tr+b*(1.-tr)+uSunC*vec3(.10,.30,.33)*s/8.*(1.-exp(-l*.35));}
vec3 fin(vec3 c){c*=1.02;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
vec3 niebla(vec3 c,vec3 p,float k){vec3 d=p-uCam;float l=length(d);float f=1.-exp(-l*uFogD*k);return mix(c,mix(uHor,cielo(normalize(vec3(d.x,max(d.y,.0),d.z))),.25),f);}
`;
var VS=COM+`layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in float aM;layout(location=4)in vec3 aV;
uniform mat4 uVP,uM;out vec3 vP,vN,vC,vV;flat out float vM;
void main(){vec3 p=aP;if(aM==5.){float s=smoothstep(0.,1.,clamp(uSummer*1.5-fract(aV.x*.37+aV.z*.21)*.5,0.,1.));p=aV+(p-aV)*max(s,.001);p.x+=sin(uT*1.1+aV.x+aP.y*.7)*.012*aP.y*s;p.z+=cos(uT*.9+aV.z+aP.y)*.008*aP.y*s;}
 if(aM==9.){float k=smoothstep(.1,-.1,aV.x-uFront);vec3 v=aV;if(uHoj>=0.){float r=fract(aV.x*7.3+aV.z*3.1),t=clamp(uHoj*1.7-r*.7,0.,1.);t=t*t*(3.-2.*t);k=1.-smoothstep(.93,1.,t);v=mix(aV,vec3(-4.98,0.,.8+(r-.5)*.25),t);v.z+=sin(t*3.14)*(r-.5)*1.6;p+=v-aV;}p=v+(p-v)*max(k,.001);p.y+=uLevel;p.x+=sin(uT*.3+aV.z*3.)*.03;}
 vec4 w=uM*vec4(p,1.);if(uSum>.5&&w.y<uLevel){w.y=uLevel+(w.y-uLevel)*.76;w.x+=sin(uT*1.7+w.y*7.)*.012;}vP=w.xyz;vN=mat3(uM)*aN;vC=aC;vV=aV;vM=aM;gl_Position=uVP*w;}`;
var FS=COM+FUN+`in vec3 vP,vN,vC,vV;flat in float vM;uniform sampler2D uLogo;out vec4 o;
void main(){int m=int(vM+.5);vec3 V=normalize(uCam-vP),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec3 c=vC,e=vec3(0);float sp=0.,ao=1.;
 if(uSum>.5&&vP.y>uLevel)discard;
 if(m==1&&uSub>.5){o=vec4(fin(subagua(poolLit(vP,n,max(uLevel-vP.y,.0)+.01),vP)),1.);return;}
 if(m==1){if(vP.y<uLevel-.002)discard;
  c=poolLit(vP,n,0.);vec3 R=reflect(-V,n);float F=pow(1.-max(dot(n,V),0.),4.);float dr=fb(vec2(vP.x*9.+vP.z*7.,vP.y*1.6+uT*1.4));float w=uWet*(abs(n.y)<.5?smoothstep(.3,.6,dr):.8);
  c=mix(c,c*.72+cielo(vec3(R.x,abs(R.y),R.z))*(.1+.5*F),w);float g=smoothstep(.12,0.,vP.y-uLevel)*step(uLevel,vP.y);c*=1.-g*.35*step(-1.55,uLevel);
  o=vec4(fin(c),1.);return;}
 if(m==2){vec2 g=vP.xz/.8;vec2 f=abs(fract(g)-.5);float lod=clamp(1.-max(fwidth(g).x,fwidth(g).y)*3.,0.,1.);c*=.9+.2*h1(floor(g))*lod;c*=1.-.32*smoothstep(.475,.49,max(f.x,f.y))*lod;c*=.88+.24*fb(vP.xz*3.);
  float s=fb(vP.xz*.9+4.);c=mix(c*mix(vec3(1.),vec3(.62,.64,.5),smoothstep(.4,.62,s)),c,smoothstep(5.,-5.5,uFront));}
 if(m==3){float q=fb(vP.xz*.35),r=fb(vP.xz*2.6);vec3 inv=mix(vec3(.27,.215,.095),vec3(.18,.17,.07),r);vec3 ver=mix(vec3(.13,.30,.05),vec3(.27,.43,.09),r);c=mix(inv,ver,clamp(uSummer*1.35-q*.5+.05,0.,1.))*(.75+.5*q);}
 if(m==5)c=mix(vec3(.38,.33,.12),c,clamp(uSummer*1.25-.1,0.,1.));
 if(m==12)c=mix(vC,vV,uVira);
 if(m==14||m==16){ // tela: pliegues, trama y estampado
  vec3 q=vV*vec3(9.,6.,9.);vec2 a=q.xy+q.z*1.3;float e=.18,h0=fb(a*1.25),hx=fb((a+vec2(e,0))*1.25),hy=fb((a+vec2(0,e))*1.25);vec3 T1=normalize(cross(n,vec3(0.,1.,.01)));vec3 B1=cross(n,T1);n=normalize(n+(T1*(hx-h0)+B1*(hy-h0))*1.5);
  c*=.86+.32*h0;
  if(m==14){vec2 d=vV.z>0.?vec2(vV.x,vV.y-1.225)/.136:vec2(-vV.x,vV.y-1.275)/.112;d.y*=1.2134;if(abs(d.x)<1.&&abs(d.y)<1.){vec2 u=vec2(mix(.09375,.8711,d.x*.5+.5),mix(.8130,.1463,d.y*.5+.5));vec3 t=textureLod(uLogo,u,clamp(log2(length(fwidth(vV.xy))*700.),0.,5.)).rgb;c=mix(c,vec3(.95),smoothstep(.12,.5,1.-min(t.r,min(t.g,t.b))));}}}
 if(m==15&&vV.y>1.4){ // cara: cejas, ojos, boca, barba corta y pelo
  vec3 q=vV;float ax=abs(q.x),fr=smoothstep(-.03,-.06,q.z);
  float ba=smoothstep(1.585,1.555,q.y+ax*-.35)*smoothstep(1.500,1.512,q.y)*smoothstep(.03,-.01,q.z)*(1.-.75*exp(-pow((q.y-1.558)/.008,2.)-pow(q.x/.022,2.)));ba=max(ba,smoothstep(.007,.003,abs(q.y-1.574+ax*.12))*smoothstep(.034,.026,ax)*fr);
  c=mix(c,vec3(.045,.03,.022),ba*(.50+.25*ns(q.xy*900.)));
  c=mix(c,vec3(.42,.16,.12),.6*fr*smoothstep(1.,.6,length(vec2(q.x/.022,(q.y-1.5575)/.0085))));
  c=mix(c,vec3(.05,.02,.015),.7*fr*smoothstep(1.,.3,length(vec2(q.x/.021,(q.y-1.5583)/.0014))));
  float ce=length(vec2((ax-.031)/.019,(q.y-1.6475+pow(ax-.026,2.)*9.)/.0042));c=mix(c,vec3(.035,.024,.018),fr*smoothstep(1.1,.6,ce)*.9);
  vec2 oj=vec2((ax-.031)/.0125,(q.y-1.6305)/.0056);float ob=length(oj);c=mix(c,vec3(.09,.05,.04),fr*smoothstep(1.45,1.,ob)*.7);c=mix(c,vec3(.72,.70,.67),fr*smoothstep(1.,.85,ob));float ir=length(vec2(ax-.031,(q.y-1.6308)));c=mix(c,vec3(.07,.035,.018),fr*smoothstep(.0056,.0048,ir)*step(ob,1.));c=mix(c,vec3(.005),fr*smoothstep(.0027,.0021,ir));
  float pe=smoothstep(1.622,1.632,q.y+q.z*.15)*smoothstep(-.028,-.012,q.z)+smoothstep(.035,.055,q.z)*smoothstep(1.555,1.58,q.y);c=mix(c,vec3(.016,.011,.008)*(.7+.9*ns(vec2(atan(q.x,q.z)*60.,q.y*70.))),clamp(pe,0.,1.));
  c=mix(c,c*vec3(1.12,.86,.82),fr*.5*exp(-pow((ax-.042)/.018,2.)-pow((q.y-1.598)/.016,2.)));}
 float s=sombra(vP,n),nl=dot(n,uSun);if(m==7){s=1.;c=mix(c,vec3(.8),smoothstep(23.,31.,vP.y)*(1.-uSummer)*.8);}
 float d=max(nl,0.);if(m==5)d=mix(d,max(nl*.5+.5,0.),.45);vec3 pl=vec3(0);if(m==15||m==17){pl=uSunC*c*vec3(.34,.13,.07)*smoothstep(-.45,.25,nl)*(1.-smoothstep(.25,.7,nl))*(.4+.6*s);}
 vec3 L=uSunC*d*s+uAmb*(.62+.38*n.y)*ao+luzNoche(vP,n);
 if(m==11){vec4 t=texture(uLogo,vV.xy);c=t.rgb*t.rgb;}
 vec3 col=c*L+pl;
 if(m==15||m==17){vec3 R=reflect(-V,n);col+=uSunC*pow(max(dot(R,uSun),0.),22.)*.05*s;}
 if(m==4){vec3 R=reflect(-V,n);vec3 rf=cielo(vec3(R.x,abs(R.y)*.8+.03,R.z));float F=.22+.7*pow(1.-max(dot(n,V),0.),3.);col=mix(vec3(.02,.035,.045)*(uAmb+.1),rf,F);
  if(vV.x<.5){float cu=.75+.25*sin(vP.x*9.);float in_=smoothstep(3.,.2,vP.y);col=mix(col,vec3(1.35,.72,.28)*cu*(.55+.6*in_),uNight*.88);}}
 if(m==10||m==11){vec3 R=reflect(-V,n);float F=.05+.55*pow(1.-max(dot(n,V),0.),4.);col=mix(col,cielo(vec3(R.x,abs(R.y),R.z)),F);col+=uSunC*pow(max(dot(R,uSun),0.),60.)*.35*s;}
 if(m==6)col+=vC*uNight*2.6;
 if(m==12)col+=c*.35*(uAmb+.2);
 if(uSum>.5){float t=(uLevel-vP.y)/.76*1.25;vec3 tr=exp(-t*mix(vec3(.42,.075,.045),vec3(1.1,.62,.7),uTurb));col*=mix(1.,cau(vP.xz),.5);vec3 sc=vec3(.02,.33,.42)*(uSunC*max(uSun.y,0.)+uAmb)*.62;
  vec3 Vv=normalize(uCam-vP);float F=min(.02+.98*pow(1.-max(Vv.y,0.),5.),.75);float a=(1.-F)*smoothstep(0.,.02,uLevel-vP.y);o=vec4(fin(col*tr+sc*(1.-tr))*a,a);return;}
 if(uSub>.5){o=vec4(fin(subagua(col,vP)),1.);return;}
 o=vec4(fin(niebla(col,vP,m==7?.55:1.)),1.);}`;
var VC=COM+`out vec2 vQ;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vQ=p;gl_Position=vec4(p,.99999,1.);}`;
var FC=COM+FUN+`in vec2 vQ;uniform vec3 uR,uU,uF;uniform vec4 uL;out vec4 o;void main(){vec3 d=normalize(uF+uR*(vQ.x-uL.z)*uL.x+uU*(vQ.y-uL.w)*uL.y);vec3 c=cielo(vec3(d.x,max(d.y,0.),d.z));
 if(uNight>.01&&d.y>.03){vec2 q=d.xz/(d.y+.3)*42.;float r=h1(floor(q));vec2 f=fract(q)-.5;c+=step(.955,r)*smoothstep(.16,.0,length(f))*uNight*(.5+.5*sin(uT*1.6+r*400.))*smoothstep(.03,.3,d.y)*1.2;}
 o=vec4(fin(c),1.);}`;
var VW=COM+`uniform mat4 uVP;out vec3 vP;void main(){vec2 c=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID==2||gl_VertexID==4||gl_VertexID==5?1.:-1.);vP=vec3(c.x*5.,uLevel,c.y*2.5);gl_Position=uVP*vec4(vP,1.);}`;
var FW=COM+FUN+`in vec3 vP;out vec4 o;uniform vec3 uRing;
float al(vec2 p){float t=uT;float a=ns(p*1.7+t*.32)+ns(p*2.3-vec2(t*.27,-t*.21))+.45*ns(p*5.1+vec2(t*.5,-t*.4))+.2*ns(p*11.-t*.7);float r=length(p-uRing.xy);a+=uRing.z*.25*sin(r*9.-t*2.6)*exp(-r*1.1);return a;}
void main(){vec3 V=normalize(uCam-vP);vec2 p=vP.xz;float e=.03;float h=al(p);float amp=mix(.055,.02,uMurk*step(p.x,uFront))*smoothstep(0.,.25,uLevel+1.62);vec3 n=normalize(vec3(-(al(p+vec2(e,0))-h)/e*amp,1.,-(al(p+vec2(0,e))-h)/e*amp));
 float mk=uMurk*smoothstep(.35,-.35,p.x-uFront+(fb(p*1.4)-.5)*1.3);
 if(uCam.y<uLevel){vec3 d=-V,c;vec3 r=refract(d,-n,1.333);vec3 R=reflect(d,-n);float F=1.;if(dot(r,r)>.01)F=.02+.98*pow(1.-max(r.y,0.),4.);
  vec3 lo=vec3(-5.,-1.62,-2.5),hi=vec3(5.,3.,2.5);vec3 t3=(mix(lo,hi,step(0.,R))-vP)/R;float t=min(t3.x,min(t3.y,t3.z));vec3 q=vP+R*t;vec3 nn=t==t3.y?vec3(0,1,0):t==t3.x?vec3(-sign(R.x),0,0):vec3(0,0,-sign(R.z));
  vec3 rf=poolLit(q,nn,uLevel-q.y+.01)*exp(-t*vec3(.34,.075,.05))+vec3(.015,.27,.40)*(uSunC*.34+uAmb)*(1.-exp(-t*.2));
  c=mix(dot(r,r)>.01?cielo(normalize(vec3(r.x,max(r.y,0.),r.z)))*1.15+uSunC*pow(max(dot(r,uSun),0.),60.)*1.5:rf,rf,F);o=vec4(fin(subagua(c,vP)),1.);return;}
 vec3 r=refract(-V,n,.752);vec3 lo=vec3(-5.,-1.62,-2.5),hi=vec3(5.,3.,2.5);vec3 t3=(mix(lo,hi,step(0.,r))-vP)/r;float t=min(t3.x,min(t3.y,t3.z));vec3 q=vP+r*t;vec3 nn=t==t3.y?vec3(0,1,0):t==t3.x?vec3(-sign(r.x),0,0):vec3(0,0,-sign(r.z));
 vec3 c=poolLit(q,nn,uLevel-q.y+.01);
 vec3 kk=mix(mix(vec3(.42,.075,.045),vec3(1.1,.62,.7),uTurb),vec3(3.2,2.3,4.2),mk);vec3 tr=exp(-t*kk*1.15);
 float s=sombra(vP,vec3(0,1,0));vec3 luz=uSunC*(.25+.75*s)*max(uSun.y,.0)+uAmb;
 vec3 sc=mix(vec3(.02,.33,.42),vec3(.075,.12,.022)*(.7+.8*fb(p*1.3)),mk)*luz*.62;sc=mix(sc,vec3(.12,.30,.24)*luz*.7,uTurb);sc+=vec3(.03,.5,.62)*uNight*.42;
 c=c*tr+sc*(1.-tr);
 float alg=smoothstep(.5,.64,fb(p*.95+vec2(2.,uT*.01)))*mk;c=mix(c,vec3(.12,.17,.03)*(.6+.8*fb(p*9.))*luz*.8,alg*.85);
 vec3 R=reflect(-V,n);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(n,V),0.),5.);F=min(F,.75)*.74*(1.-alg*.8);vec3 rf=cielo(R);
 if(R.z<-.01){float k=(-7.2-vP.z)/R.z;vec3 w=vP+R*k;if(w.x>-9.6&&w.x<6.8&&w.y<3.42){vec3 wl=w.y>3.08?vec3(.8)*(uAmb*.7+uSunC*.1):vec3(.07,.12,.17)*(uAmb+.1);if(w.y<2.6&&w.x<3.&&w.x>-8.2)wl=mix(uHor*.25,vec3(1.3,.68,.26),uNight*.9);rf=wl;}
  else if(R.y<.24)rf=mix(rf,mix(vec3(.2,.17,.12),vec3(.06,.14,.04),uSummer)*(uAmb+uSunC*.12),smoothstep(.24,.17,R.y+.05*ns(vec2(R.x*24.,1.))));}
 c=mix(c,rf,F);c+=uSunC*pow(max(dot(R,uSun),0.),mix(420.,120.,mk))*(1.-alg)*s*2.2*(1.-mk*.75);
 float bd=min(5.-abs(p.x),2.5-abs(p.y));c+=luz*vec3(.25,.3,.3)*smoothstep(.05,0.,bd)*.35;
 o=vec4(fin(c),1.);}`;
var VD=COM+`layout(location=0)in vec3 aP;layout(location=3)in float aM;layout(location=4)in vec3 aV;uniform mat4 uM;void main(){vec3 p=aP;if(aM==5.){float s=smoothstep(0.,1.,clamp(uSummer*1.5-fract(aV.x*.37+aV.z*.21)*.5,0.,1.));p=aV+(p-aV)*max(s,.001);}if(aM==9.||aM==7.)p=vec3(0,-50,0);gl_Position=uSM*uM*vec4(p,1.);}`;
var FD=COM+`void main(){}`;
var VX=COM+`layout(location=0)in vec4 aS;uniform mat4 uVP;uniform vec3 uO,uD;uniform float uPx,uK;out float vA;
void main(){float t=fract(aS.x*7.+uT*(1.6+aS.y));vec3 q=vec3(aS.y,aS.z,aS.w)-.5;vec3 p;float a;if(aS.x<.45){p=mix(uO,uD,t)+q*t*.16;a=.9;}else{vec3 v=normalize(uO-uD)*.9+q*3.6;v.y+=.7;p=uD+q*.2+v*t*.42+vec3(0,-3.2*t*t*.42,0);a=(1.-t)*.75;}
 vec4 c=uVP*vec4(p,1.);gl_Position=c;gl_PointSize=max(uPx*(aS.x<.45?.028:.02+.05*t)/c.w,1.2);vA=a*uK;}`;
var FX=COM+`in float vA;out vec4 o;void main(){float r=length(gl_PointCoord-.5);float a=smoothstep(.5,.1,r)*vA*.6;o=vec4(vec3(.93,.98,1.)*a,a);}`;

function prog(v,f){var p=gl.createProgram();[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(s){var h=gl.createShader(s[0]);gl.shaderSource(h,s[1]);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)});
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(var i=0;i<n;i++){var a=gl.getActiveUniform(p,i);u[a.name]=[gl.getUniformLocation(p,a.name),a.type]}
 return{p:p,u:u}}
function set(P,o){for(var k in o){var u=P.u[k];if(!u)continue;var v=o[k];switch(u[1]){case gl.FLOAT:gl.uniform1f(u[0],v);break;case gl.FLOAT_VEC3:gl.uniform3fv(u[0],v);break;case gl.FLOAT_VEC4:gl.uniform4fv(u[0],v);break;case gl.FLOAT_MAT4:gl.uniformMatrix4fv(u[0],false,v);break;default:gl.uniform1i(u[0],v)}}}

var R,O,SH,fb,NS=movil?1024:2048,vacio,gotas,logo;
function iniciar(){
 R={obj:prog(VS,FS),sky:prog(VC,FC),agua:prog(VW,FW),dep:prog(VD,FD),gota:prog(VX,FX)};
 sd=7;O={mundo:mundo(),escal:escalera(),hojas:hojas(),van:camioneta(),rueda:rueda(),equipo:equipo(),repos:reposeras(),somb:sombrilla(),aro:salvavidas()};
 if(QUE!='inicio'){O.tronco=tronco();O.cadera=cadera();O.cabeza=cabeza();O.brazo=brazo();O.anteD=antebrazo(1);O.anteI=antebrazo(-1);O.muslo=muslo();O.canilla=canilla();O.bota=bota();O.lanza=lanza()}
 if(QUE=='mantenimiento'){O.palo=palo();O.cab=[cabezal(0),cabezal(1),cabezal(2)];O.tapa=tapa();O.canasto=canasto();O.test=test();var g0=new G();g0.tri([0,0,0],[0,0,0],[0,0,0],[0,0,0],0);O.mang=g0.fin()}
 SH=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,SH);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,NS,NS);
 [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]].forEach(function(a){gl.texParameteri(gl.TEXTURE_2D,a[0],a[1])});
 fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,SH,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 vacio=gl.createVertexArray();
 var s=[];for(var i=0;i<520*4;i++)s.push(rnd());gotas=gl.createVertexArray();gl.bindVertexArray(gotas);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(s),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
 logo=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,logo);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([246,247,247,255]));
 var im=new Image();im.onload=function(){try{gl.bindTexture(gl.TEXTURE_2D,logo);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}catch(e){}};im.src='img/logo.webp';
}

/* ───────── guiones ───────── */
var GUION={limpieza:function(){
var PASOS=[[.13,.31],[.31,.53],[.53,.66],[.66,.77],[.77,.93]];
// p, cámara, objetivo, fov
var CAM=[
 [0,   [-9.4,3.5,14.2],[1.2,1.75,-1.2],40],
 [.11, [-6.4,3.0,11.2],[4.2,1.05,-.6],40],
 [.19, [.4,2.7,8.6],[5.0,.25,.4],41],
 [.30, [-2.6,2.7,6.4],[1.4,-1.0,-.7],40],
 [.37, [-1.6,.0,2.2],[3.2,-.9,-1.4],50],
 [.43, [-2.3,-.1,2.2],[1.5,-.9,-1.7],50],
 [.47, [-.7,-.15,2.2],[-1.4,-.9,-1.7],50],
 [.51, [1.2,-.35,2.1],[-3.1,-.95,-1.8],50],
 [.57, [-.9,.3,1.9],[-3.2,-.55,-2.3],46],
 [.65, [.2,.35,2.0],[3.1,-.55,-2.3],46],
 [.75, [-6.2,3.6,6.2],[.7,-.9,-.4],40],
 [.86, [-6.4,1.35,5.2],[.6,-.1,-2.2],42],
 [.95, [-9.2,3.6,10.6],[.2,.5,-3],38],
 [1,   [-9.8,4.1,11.6],[.2,.6,-3],38]];
// p, cenit, horizonte, sol, fuerza, ambiente, dirección, niebla
var LUZ=[
 [0,  '#5f8db5','#c3d5df','#ffe6c8',2.1,'#a3bdd2',.85,[-.62,.5,.5],.0032],
 [.3, '#4f94cc','#cfe2ec','#fff1dc',2.6,'#a9c8e0',.85,[-.38,.85,.42],.0045],
 [.62,'#2f86d0','#cbe6f4','#fff4e2',3.0,'#a8cfec',.85,[-.12,.9,.38],.0035],
 [.78,'#3d86c8','#e6e2d2','#ffe3b8',2.8,'#b0c8e0',.8,[.3,.62,.1],.0035],
 [.87,'#41619c','#ffae72','#ff9a55',2.3,'#9a92b8',.75,[.52,.2,-.72],.004],
 [.925,'#1a2a58','#c9698a','#ff7a50',.0,'#4a5488',.6,[.55,.1,-.8],.005],
 [.926,'#1a2a58','#c9698a','#9db8ff',.0,'#4a5488',.6,[-.45,.62,.5],.005],
 [.97,'#050b20','#1b2f58','#9db8ff',.34,'#27407a',.42,[-.45,.62,.5],.006],
 [1,  '#050b20','#1b2f58','#9db8ff',.34,'#27407a',.42,[-.45,.62,.5],.006]];
return{PASOS:PASOS,CAM:CAM,LUZ:LUZ,portada:[.045,.105],cierre:[.935,.97],regla:[.09,.13,.945,.965]}},

mantenimiento:function(){return{
PASOS:[[.13,.32],[.32,.50],[.50,.645],[.645,.80],[.80,.93]],portada:[.045,.105],cierre:[.935,.97],regla:[.80,.825,.945,.965],
CAM:[
 [0,   [-8.4,2.7,12.4],[1.4,1.3,-1.2],40],
 [.11, [-5.2,2.2,9.2],[2.6,.5,-1.2],41],
 [.17, [-.2,3.5,6.6],[1.7,.12,-1.5],47],
 [.31, [-3.9,3.3,6.4],[-2.0,.12,-1.5],47],
 [.37, [-3.9,2.1,4.0],[-2.0,.35,-2.4],49],
 [.49, [.5,2.1,4.0],[2.7,.35,-2.4],49],
 [.54, [.3,1.0,1.7],[2.0,.42,-2.5],50],
 [.635,[-4.4,1.0,1.8],[-3.2,.42,-2.5],50],
 [.69, [-1.6,1.5,3.0],[-5.3,.62,.55],46],
 [.79, [-2.4,1.35,2.7],[-5.5,.66,.65],46],
 [.835,[-3.0,.62,4.05],[-2.05,.2,2.2],40],
 [.90, [-2.6,.66,3.95],[-1.9,.22,2.2],40],
 [.96, [6.0,2.9,9.6],[-.6,.6,-2.4],40],
 [1,   [6.8,3.2,10.6],[-.6,.7,-2.4],40]],
LUZ:[
 [0,  '#5f9fd6','#ffe6c4','#ffe0b0',2.6,'#a9c6e2',.85,[-.6,.42,.45],.0034],
 [.3, '#3a8ed6','#d3eaf5','#fff2de',3.0,'#a8cdec',.88,[-.4,.8,.42],.003],
 [.7, '#2f86d0','#cfe8f5','#fff4e2',3.0,'#a8cfec',.88,[.25,.88,.36],.003],
 [.9, '#3d86c8','#ffe2b8','#ffd9a0',2.8,'#b0c4dc',.8,[.5,.5,.42],.0034],
 [1,  '#3f74b4','#ffc98c','#ffb870',2.7,'#a9a8c8',.78,[-.62,.3,.4],.0036]]}},

inicio:function(){return{
PASOS:[[.13,.235],[.29,.505],[.60,.75]],portada:[.05,.12],cierre:[.87,.93],regla:null,
CAM:[
 [0,   [-7.6,2.9,9.4],[1.5,.95,-1.4],43],
 [.13, [-5.2,.85,4.6],[1.4,.25,-1.6],45],
 [.22, [-3.6,.22,2.0],[1.2,-.2,-.9],50],
 [.255,[-3.1,-.22,1.6],[1.2,-.55,-.7],54],
 [.33, [-1.6,-1.05,1.3],[2.0,-.45,-.6],56],
 [.42, [.2,-1.32,1.2],[2.4,.1,-.5],58],
 [.50, [1.7,-.95,1.5],[4.0,-.35,-1.0],56],
 [.55, [2.2,-.24,1.9],[3.2,-.1,-1.6],52],
 [.585,[2.2,.35,2.5],[1.8,.3,-2.6],48],
 [.69, [-1.2,2.4,8.8],[.5,.9,-3],42],
 [.88, [0,9.3,5.0],[0,-.6,-.35],44],
 [1,   [0,9.7,4.0],[0,-.6,-.25],44]],
VERT:[[.69,[1.8,3.2,10.6],[.2,.6,-3],42],[.88,[4.4,9.6,1.0],[.2,-.6,0],42],[1,[3.6,10.2,.02],[.2,-.6,0],42]],
LUZ:[
 [0,  '#4b8fd2','#ffdcb4','#ffcf98',2.7,'#a4bfe0',.85,[-.62,.36,.42],.0034],
 [.24,'#3a8ed6','#e9ecea','#ffe9c8',3.0,'#a8cbea',.88,[-.4,.72,.4],.003],
 [.5, '#2f86d0','#cfe8f5','#fff2de',3.1,'#a8cfec',.9,[.2,.88,.3],.003],
 [.68,'#4779b8','#ffc58a','#ffb468',2.7,'#a9a6c6',.8,[.62,.32,.36],.0036],
 [.88,'#3a8ed6','#d3eaf5','#fff4e2',2.8,'#a8cfec',.85,[.35,.86,.42],.003],
 [1,  '#3a8ed6','#d3eaf5','#fff4e2',2.8,'#a8cfec',.85,[.35,.86,.42],.003]]}}
};
var GU=GUION[QUE](),PASOS=GU.PASOS,CAM=GU.CAM,LUZ=GU.LUZ,CAMV=GU.VERT?CAM.map(function(k){return GU.VERT.filter(function(v){return v[0]==k[0]})[0]||k}):CAM;
LUZ.forEach(function(k){[1,2,3,5].forEach(function(i){k[i]=hex(k[i])})});
function tramo(K,p){var i=0;while(i<K.length-2&&p>K[i+1][0])i++;return[i,lin(p,K[i][0],K[i+1][0])]}
// Hermite monótono: la cámara nunca se frena en seco ni se pasa
function herm(K,p,get){var q=tramo(K,p),i=q[0],t=q[1],x=function(j){return K[j][0]},v=function(j){return get(K[j])};
 function m(j){if(j==0||j==K.length-1)return 0;var a=(v(j)-v(j-1))/(x(j)-x(j-1)),b=(v(j+1)-v(j))/(x(j+1)-x(j));return a*b<=0?0:2*a*b/(a+b)}
 var h=x(i+1)-x(i),t2=t*t,t3=t2*t;return(2*t3-3*t2+1)*v(i)+(t3-2*t2+t)*h*m(i)+(-2*t3+3*t2)*v(i+1)+(t3-t2)*h*m(i+1)}
function h3(K,p,n){return[0,1,2].map(function(k){return herm(K,p,function(r){return r[n][k]})})}
var OBR=[[.10,[7.9,0,.3]],[.14,[6.6,0,1.55]],[.27,[6.6,0,1.55]],[.30,[5.55,0,1.6]],[.315,[4.75,0,1.6]],[.345,[4.7,PISO,1.5]],[.37,[4.3,PISO,-.5]],[.51,[-4.2,PISO,-.5]],[.55,[-4.6,PISO,-.7]],[.655,[4.3,PISO,-.7]],[.70,[1.2,PISO,-.2]],[.74,[4.2,PISO,.2]],[.755,[4.7,PISO,1.6]],[.785,[4.75,0,1.6]],[.82,[7.9,0,.3]]];
var OBM=[[.09,[7.9,0,.3]],[.115,[6.2,0,-2.9]],[.135,[4.2,.04,-2.92]],[.31,[-4,.04,-2.92]],[.33,[-4.1,.04,-2.92]],[.49,[4.2,.04,-2.92]],[.505,[4.3,.04,-2.92]],[.635,[-4.3,.04,-2.92]],[.655,[-6.1,0,-2.6]],[.68,[-6.15,0,.8]],[.80,[-6.15,0,.8]],[.83,[-7,0,3]]];
function nivel(p){if(QUE!='limpieza')return LLENO;return p<.5?mix(LLENO,PISO-.02,sm(p,.155,.305)):mix(PISO-.02,LLENO,sm(p,.775,.885))}

function estado(p){var q=tramo(LUZ,p),a=LUZ[q[0]],b=LUZ[q[0]+1],t=q[1];
 function c(i){return[0,1,2].map(function(k){return mix(a[i][k],b[i][k],t)})}
 var f=mix(a[4],b[4],t),am=mix(a[6],b[6],t);
 var E={uZen:c(1),uHor:c(2),uSunC:c(3).map(function(v){return v*f}),uAmb:c(5).map(function(v){return v*am}),uSun:norm(c(7)),uFogD:mix(a[8],b[8],t),
  uNight:0,uSummer:1,uLevel:LLENO,uFront:-5.9,uScale:5.9,uWet:0,uMurk:0,uDir:1,uHoj:-1,uTurb:0,uSub:0,uSum:0,uVira:0,uPol:[0,0,0]};
 if(QUE=='limpieza'){E.uNight=sm(p,.89,.965);E.uSummer=lin(p,.7,.9);E.uLevel=nivel(p);E.uFront=mix(5.9,-5.9,lin(p,.355,.515));E.uScale=mix(-5.2,5.6,lin(p,.548,.655));
  E.uWet=Math.max(sm(p,.345,.4)*.25*(1-sm(p,.52,.56)),sm(p,.665,.70));E.uMurk=p<.5?1:0}
 if(QUE=='inicio'){E.uFront=E.uScale=mix(-6.6,0,sm(p,.70,.89));E.uDir=-1;E.uMurk=p>.69?1:0}
 if(QUE=='mantenimiento'){E.uDir=-1;E.uScale=mix(5.8,-5.4,lin(p,.51,.635));E.uPol=[mix(5.4,-5.5,lin(p,.137,.31)),mix(-5.4,5.6,lin(p,.337,.49)),1];E.uHoj=lin(p,.655,.755);E.uTurb=.3*(1-sm(p,.845,.925));E.uVira=sm(p,.84,.915)}
 return E}

/* visita de mantenimiento: operario, barrehoja, cepillo, esponja, skimmer y test */
function mante(p,T,E,add,moja,furgo){
 var vz=p<.5?mix(27,-.6,1-Math.pow(1-lin(p,-.03,.105),1.7)):mix(-.6,-58,Math.pow(lin(p,.87,.95),1.8));if(vz>-55)furgo(vz,0);
 if(p>.09&&p<.83){var o=h3(OBM,p,1),o2=h3(OBM,Math.min(p+.002,1),1),mv=Math.hypot(o2[0]-o[0],o2[2]-o[2]),an=p<.12?1.57:p<.64?Math.PI:p<.66?mix(Math.PI,1.57*2,lin(p,.64,.66)):-Math.PI/2;
  if(p>=.655&&p<.68)an=mix(Math.PI,Math.PI*1.5,lin(p,.655,.68));
  var Q=M(o[0],o[1],o[2],an,Math.max(sm(p,.09,.1)*(1-sm(p,.81,.83)),.001)),op={paso:andar(o,o2,an),inc:.03+.008*Math.sin(T*1.6),mira:.10};
  var k=sm(p,.122,.136)*(1-sm(p,.636,.646));
  if(k>.01){var x=o[0],A=[x,1.0,-2.5],a=[x-.12,PISO+.05,-.55+1.3*Math.sin(x*2.9)],b=[x,-.82+.62*Math.sin(x*5.2),-2.41],c=[x,-.13+.05*Math.sin(x*7),-2.41];
   var q=p<.4?m3(a,b,sm(p,.313,.335)):m3(b,c,sm(p,.492,.508)),h=p<.324?0:p<.5?1:2;
   if(k<1)q=m3([x+.3,-.05,-2.42],q,k);
   var dv=norm(sub(q,A)),en=function(t){return[A[0]+dv[0]*t,A[1]+dv[1]*t,A[2]+dv[2]*t]},U=en(-.50);op.man=an>3.1&&an<3.2?[ipt(Q,en(.02)),ipt(Q,en(-.30))]:null;op.inc+=.10*k;
   moja(O.palo,vara(U,q,.022));
   moja(O.cab[h],h?M(q[0],q[1],q[2]):M(q[0],q[1],q[2],0));
   var z=sm(p,.13,.142)*(1-sm(p,.306,.318));if(z>.02){var g=new G(),s=Math.sin(T*.8)*.05;g.tube(curva([[q[0],q[1]+.1,q[2]],[q[0]-.25,q[1]+.4,q[2]+.1],[mix(q[0],-4.6,.35),PISO+.12,mix(q[2],.8,.3)+.5+s],[mix(q[0],-4.6,.7),PISO+.08,mix(q[2],.8,.7)-.45-s],[-4.5,PISO+.35,.7],[-4.8,-.5,.8],[-4.86,.0,.8],[-5.1,.16,.8],[-5.55,.06,.8]],5),.042*z,7,'#1f86dc');moja(g.otra(O.mang))}}
  if(p>.665){var ba=sm(p,.688,.725)*(1-sm(p,.74,.775)),cy=mix(-.3,.86,sm(p,.74,.775)),su=sm(p,.688,.725)*(1-sm(p,.79,.81));op.aga=ba;op.inc+=.75*ba;op.mira=.25;if(su>.01){var re=pt(Q,[.24,.8,-.06]);op.man=[ipt(Q,m3(re,[-5.63,Math.max(cy+.32,.12),.8],su)),null]}}
  operario(Q,op,add)}
 var ab=sm(p,.662,.685)*(1-sm(p,.79,.81));add(O.tapa,M(-5.62-ab*.05,ab*.0+.002,.8-ab*.42));
 var ca=sm(p,.74,.775),cz=1-sm(p,.805,.825);if(ab>.05&&cz>.01)add(O.canasto,M(-5.63,mix(-.3,.86,ca),.8+Math.sin(T*2)*.004,.4,cz));
 var te=sm(p,.79,.815)*(1-sm(p,.94,.955));if(te>.01)add(O.test,M(-2.02,.04,2.68,-.32,te));
 return sm(p,.925,.955)}

/* ───────── dibujo ───────── */
var W=0,H=0,dpr=1,cal=1;
function medir(){dpr=Math.min(window.devicePixelRatio||1,movil?1.6:1.75)*cal;var w=cv.clientWidth,h=cv.clientHeight;W=Math.round(w*dpr);H=Math.round(h*dpr);if(cv.width!=W||cv.height!=H){cv.width=W;cv.height=H}}
function dibujar(p,T){
 var E=estado(p);E.uT=T;
 var L=[],add=function(o,m){L.push([o,m||ID])};
 var SM=[],moja=function(o,m){add(o,m);SM.push([o,m||ID])};
 add(O.mundo);moja(O.escal);if(QUE=='limpieza'?p<.53:QUE=='inicio'?p>.69:p<.8)add(O.hojas);
 var gota=null,rx=1.6+Math.sin(T*.12)*.7,rz=.3+Math.cos(T*.15)*.6,ar=1,furgo=function(vz,fr){var B=M(10.8,.0,vz,Math.PI/2,1,-fr);add(O.van,B);
  [[1.45,.8],[1.45,-.8],[-1.4,.8],[-1.4,-.8]].forEach(function(w){add(O.rueda,mul(M(10.8,0,vz,Math.PI/2),M(w[0],.35,w[1],0,1,vz/.35)))})};
 if(QUE=='limpieza'){
 // camioneta: entra, espera, se va
 var vz=p<.5?mix(27,-.6,1-Math.pow(1-lin(p,-.03,.125),1.7)):mix(-.6,-58,Math.pow(lin(p,.80,.92),1.8));
 if(vz>-55){var fr=p<.5?Math.sin(lin(p,.1,.128)*3.14)*.018:-Math.sin(lin(p,.8,.84)*3.14)*.015;furgo(vz,fr)}
 var eq=sm(p,.115,.14)*(1-sm(p,.77,.795));if(eq>.01){var m=M(0,0,0);m[5]=eq;add(O.equipo,m)}
 // operario
 if(p>.1&&p<.82){var o=h3(OBR,p,1),o2=h3(OBR,Math.min(p+.002,1),1),vx=o2[0]-o[0],vz2=o2[2]-o[2],lava=p>.352&&p<.74,mv=Math.hypot(vx,vz2),an;
  if(lava)an=.25*Math.sin(o[0]*2.2);else if(p<.3)an=p<.14?1.2:Math.PI/2*lin(p,.13,.16);else an=-Math.PI/2*(p<.36?1-lin(p,.345,.36):1);
  if(p>.8)an=-Math.PI/2;
  var es=sm(p,.1,.112)*(1-sm(p,.81,.82)),Q=M(o[0],o[1],o[2],an,Math.max(es,.001)),st=andar(o,o2,an),op={paso:st,inc:.03+.008*Math.sin(T*1.6),mira:.12};
  var li=sm(p,.338,.352)*(1-sm(p,.742,.752));
  if(li>.01){var y=p>.54&&p<.66?-.22:-.85+.62*Math.sin(o[0]*5.5),bl=[o[0]-Math.sin(an)*.6,y,-2.44],em=[.17,1.02,-.13],q=norm(sub(ipt(Q,bl),em));if(!lava)q=norm(m3([.0,-.75,-.65],q,.15));
   var pu=function(t){return[em[0]+q[0]*t,em[1]+q[1]*t,em[2]+q[2]*t]};add(O.lanza,mul(Q,hueso(em,pu(1),[0,1,.2])));op.man=[pu(.02),pu(.33)];op.gir=-.42*li;op.inc+=.10*li;op.mira=.10;
   gota=[pt(Q,pu(1.0)),bl,sm(p,.352,.365)*(1-sm(p,.725,.74))]}
  operario(Q,op,add)}
 // verano
 var ve=sm(p,.79,.83);if(ve>.01){add(O.repos,M(0,mix(-.9,0,ve),0));var ab=sm(p,.82,.875),u=M(-4.75,mix(-.9,0,ve)+2.52,-5);u[0]=u[10]=mix(.09,1,ab);u[5]=mix(2.6,1,ab);add(O.somb,u)}
 ar=sm(p,.84,.875);
 }else{add(O.repos);add(O.somb,M(-4.75,2.52,-5))}
 if(QUE=='inicio'){ar=1-sm(p,.70,.74)}
 if(QUE=='mantenimiento')ar=mante(p,T,E,add,moja,furgo);
 if(ar>.01)add(O.aro,M(rx,E.uLevel+Math.sin(T*1.3)*.012,rz,T*.1,ar,.02*Math.sin(T)));

 // sombras
 var s=E.uSun,lv=look([s[0]*40,s[1]*40,s[2]*40-2],[0,0,-2]);E.uSM=mul(ortho(17,1,90),lv);
 gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(0,0,NS,NS);gl.clear(gl.DEPTH_BUFFER_BIT);
 gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);gl.useProgram(R.dep.p);set(R.dep,E);L.forEach(function(l){set(R.dep,{uM:l[1]});gl.bindVertexArray(l[0].a);gl.drawArrays(gl.TRIANGLES,0,l[0].n)});gl.disable(gl.POLYGON_OFFSET_FILL);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT);

 // cámara: en pantallas verticales abre el ángulo y sube el sujeto para dejar lugar al texto
 var as=W/H,CM=as<1?CAMV:CAM,e=h3(CM,p,1),t=h3(CM,p,2),fv=herm(CM,p,function(r){return r[3]})*Math.PI/180,tf=Math.tan(fv/2),sx=0,sy=0;
 if(as<1){tf=Math.min(tf*Math.max(1,.98/as),.92);sy=.26;if(QUE=='inicio')sy=mix(sy,-.06,sm(p,.72,.88));var dn=QUE=='limpieza'?((p>.33&&p<.7)?0:1):QUE=='inicio'?(1-sm(p,.13,.2))*1:p<.12?1:0;var ap=1+.12*dn;e=[0,1,2].map(function(i){return t[i]+(e[i]-t[i])*ap})}
 else{sx=mix(.12,.24,lin(as,1,1.7));if(QUE=='inicio'){sx*=1-sm(p,.72,.88);sy=-.13*sm(p,.74,.88)}}
 var vw=look(e,t),pr=persp(tf,as,.08,420,sx,sy);
 E.uVP=mul(pr,vw);E.uCam=e;E.uSh=0;E.uLogo=1;E.uTx=1/NS;E.uSub=e[1]<E.uLevel?1:0;
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,logo);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,SH);
 gl.useProgram(R.obj.p);set(R.obj,E);L.forEach(function(l){set(R.obj,{uM:l[1]});gl.bindVertexArray(l[0].a);gl.drawArrays(gl.TRIANGLES,0,l[0].n)});
 gl.bindVertexArray(vacio);
 gl.depthFunc(gl.LEQUAL);gl.useProgram(R.sky.p);E.uR=[vw[0],vw[4],vw[8]];E.uU=[vw[1],vw[5],vw[9]];E.uF=[-vw[2],-vw[6],-vw[10]];E.uL=[tf*as,tf,sx,sy];set(R.sky,E);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthFunc(gl.LESS);
 if(E.uLevel>PISO){gl.depthMask(false);gl.useProgram(R.agua.p);E.uRing=[rx,rz,ar];set(R.agua,E);gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);
  // lo que está bajo el agua se dibuja encima, corrido por la refracción y teñido
  if(!E.uSub&&E.uMurk<.5){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-2);gl.useProgram(R.obj.p);set(R.obj,{uSum:1});SM.forEach(function(l){set(R.obj,{uM:l[1]});gl.bindVertexArray(l[0].a);gl.drawArrays(gl.TRIANGLES,0,l[0].n)});set(R.obj,{uSum:0});gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.BLEND)}}
 if(gota&&gota[2]>.01){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.useProgram(R.gota.p);E.uO=gota[0];E.uD=gota[1];E.uK=gota[2];E.uPx=H/tf*.5;set(R.gota,E);gl.bindVertexArray(gotas);gl.drawArrays(gl.POINTS,0,520);gl.depthMask(true);gl.disable(gl.BLEND)}
}

/* ───────── interfaz: mismo P que la escena ───────── */
var $=function(s){return root.querySelector(s)},$$=function(s){return[].slice.call(root.querySelectorAll(s))};
var portada=$('.hero-content'),pista=$('.scroll-hint'),bloques=$$('.paso'),barras=$$('.riel button'),cierre=$('.cierre'),riel=$('.riel'),regla=$('.regla'),agua=$('.regla-agua'),cm=$('.regla-n'),velo=$('.velo');
function ver(el,o,y){el.style.opacity=o.toFixed(3);el.style.transform='translate3d(0,'+y.toFixed(1)+'px,0)';var v=o>.02;if(el._v!==v){el._v=v;el.style.visibility=v?'visible':'hidden'}}
var ucm='';
function interfaz(p){var vh=cv.clientHeight,F=GU.portada,Z=GU.cierre;
 ver(portada,1-lin(p,F[0],F[1]),-p/F[1]*vh*.22);if(pista)pista.style.opacity=1-lin(p,0,.03);
 bloques.forEach(function(b,i){var a=PASOS[i][0],z=PASOS[i][1],t=(p-a)/(z-a);ver(b,Math.min(lin(p,a-.004,a+.022),1-lin(p,z-.022,z-.004)),(0.5-t)*vh*.11)});
 barras.forEach(function(b,i){var t=lin(p,PASOS[i][0],PASOS[i][1]);b.firstElementChild.firstElementChild.style.transform='scaleX('+t.toFixed(4)+')';var on=p>=PASOS[i][0]&&p<PASOS[i][1];if(b._o!==on){b._o=on;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')}});
 if(riel){var u=lin(p,.09,.13);ver(riel,u,(1-u)*-14)}
 if(regla){var g=GU.regla,n,c;ver(regla,lin(p,g[0],g[1])*(1-lin(p,g[2],g[3])),0);
  if(QUE=='limpieza'){n=cl((nivel(p)-PISO)/(LLENO-PISO),0,1);c=''+Math.round(n*150);agua.style.transform='scaleY('+n.toFixed(4)+')';agua.classList.toggle('verde',p<.5)}
  else{n=mix(8.2,7.4,sm(p,.84,.915));c=n.toFixed(1).replace('.',',');agua.style.bottom=((n-6.8)/1.6*100).toFixed(2)+'%'}
  if(c!==ucm){ucm=c;cm.textContent=c}}
 ver(cierre,lin(p,Z[0],Z[1]),(1-lin(p,Z[0],1))*vh*.05);
 velo.style.opacity=QUE=='inicio'?1-sm(p,.76,.88):mix(1,.86,lin(p,.1,.2))}

/* ───────── bucle ───────── */
var P=0,obj=0,vis=true,ult=0,lista=false,lentos=0,muestras=0;
function meta(){var r=root.getBoundingClientRect(),d=r.height-cv.clientHeight;obj=cl(-r.top/Math.max(d,1),0,1);vis=r.bottom>0&&r.top<innerHeight}
function cuadro(ms){requestAnimationFrame(cuadro);if(window.__quieto)return;meta();if(!vis&&Math.abs(obj-P)<1e-4)return;if(gl.isContextLost())return;
 var dt=Math.min((ms-ult)/1000,.1);ult=ms;P+=(obj-P)*(1-Math.exp(-dt*11));if(Math.abs(obj-P)<2e-5)P=obj;
 dibujar(P,ms/1000);interfaz(P);
 if(!lista){lista=true;cv.classList.add('lista')}
 // si el equipo no llega a 40 cuadros por segundo, baja la resolución
 if(document.visibilityState=='visible'&&dt<.1){muestras++;if(dt>.026)lentos++;if(muestras>=45){if(lentos>28&&cal>.5){cal*=.8;medir()}muestras=lentos=0}}}
try{iniciar()}catch(err){console.warn('Escena 3D no disponible:',err);sin3d();return}
medir();addEventListener('resize',medir);
cv.addEventListener('webglcontextlost',function(e){e.preventDefault()});cv.addEventListener('webglcontextrestored',function(){iniciar()});
barras.forEach(function(b,i){b.addEventListener('click',function(){var y=root.offsetTop+(PASOS[i][0]+.03)*(root.offsetHeight-cv.clientHeight);scrollTo({top:y,behavior:'smooth'})})});
window.__escena={ver:function(p,t){medir();P=p;dibujar(p,t||3);interfaz(p);cv.classList.add('lista')}};
meta();P=obj;requestAnimationFrame(cuadro);
})();

/* ───────── el resto de la página también sigue al scroll ───────── */
(function(){
if(!document.documentElement.classList.contains('ritmo'))return;
var els=[].slice.call(document.querySelectorAll('.reveal')),fotos=[].slice.call(document.querySelectorAll('.about-main img,.deep-hero-img img,.fi-main img,.gi img,.dgal img')),datos=[],pf=[],pag=1,vh=1,viejo=-1;
function top(e){var y=0;while(e){y+=e.offsetTop;e=e.offsetParent}return y}
function medir(){vh=innerHeight;pag=document.documentElement.scrollHeight-vh;datos=els.map(function(e){var y=top(e),i=0,s=e.previousElementSibling;
  // las tarjetas de una misma fila entran escalonadas
  while(s&&s.classList.contains('reveal')&&Math.abs(s.offsetTop-e.offsetTop)<4){i++;s=s.previousElementSibling}
  var a=y-vh*.98+i*vh*.05,b=a+vh*.3;if(b>pag){a-=b-pag;b=pag}return{e:e,a:a,b:b,u:-1}});
 pf=fotos.map(function(e){var c=e.parentElement;return{e:e,y:top(c),h:c.offsetHeight}});viejo=-1}
var barra=document.getElementById('avance');
function paso(){requestAnimationFrame(paso);var y=scrollY;if(y===viejo)return;viejo=y;if(barra)barra.style.transform='scaleX('+(y/Math.max(pag,1)).toFixed(4)+')';
 datos.forEach(function(d){var t=Math.max(0,Math.min(1,(y-d.a)/(d.b-d.a)));t=1-(1-t)*(1-t);if(t===d.u)return;d.u=t;if(t===1){d.e.style.opacity='';d.e.style.transform='';d.e.classList.add('ya')}else{d.e.classList.remove('ya');d.e.style.opacity=(.08+.92*t).toFixed(3);d.e.style.transform='translate3d(0,'+((1-t)*56).toFixed(1)+'px,0)'}});
 pf.forEach(function(f){var t=(y+vh-f.y)/(vh+f.h);if(t<-.1||t>1.1)return;f.e.style.objectPosition='50% '+(100-Math.max(0,Math.min(1,t))*100).toFixed(1)+'%'})}
medir();addEventListener('resize',medir);addEventListener('load',medir);if(window.ResizeObserver)new ResizeObserver(medir).observe(document.body);paso();
})();
