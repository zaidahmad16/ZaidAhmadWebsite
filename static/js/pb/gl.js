/* pb/gl.js — draws the throne room. The hall is a 3D model with pixel textures, the dragons and N are flat pixel
   sprites standing in it, and the light falls in through the broken wall. Needs WebGL 2, and create() returns null
   without it, or when the browser would have to work the picture out without a graphics chip. pb/flat.js is for those. */
(function (root) {
'use strict';
var A = root.PB.art, M = root.PB.mesh;

// ── small matrix helpers, column by column as WebGL wants them ──
function mul(a, b) { var o = new Float32Array(16); for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function persp(fy, asp, n, f, sx, sy) { var t = 1 / Math.tan(fy / 2); return new Float32Array([t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]); }
function nrm(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function crs(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function look(e, t) { var z = nrm([e[0] - t[0], e[1] - t[1], e[2] - t[2]]), x = nrm(crs([0, 1, 0], z)), y = crs(z, x); return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]), x: x, y: y, z: z }; }

// ── shaders ──
var HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DArray;\n';
var NOISE = 'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(7.1,3.7);a*=.5;}return s;}';
// what every lit surface shares. The hole is the big light, and three small ones move with the attacks
var LIGHT = 'uniform vec3 uKey,uBounce,uAmb,uEye,uBeam,uTo,uSky;uniform vec4 uL[3];uniform vec3 uLC[3];uniform vec3 uHole;uniform float uTime;' +
  'float holeR(float t){return 3.05+.42*sin(3.*t+.8)+.3*sin(5.*t+2.1)+.2*sin(11.*t);}' +
  'float hole(vec2 p,float soft){vec2 d=(p-uHole.xy)*vec2(1.,1./1.12);float r=length(d)-holeR(atan(d.y,d.x));r=min(r,max(abs(d.x)-2.1,d.y+1.34));return smoothstep(soft,-soft,r);}' +
  'vec3 lamps(vec3 p,vec3 n){vec3 s=vec3(0.);for(int i=0;i<3;i++){vec3 d=uL[i].xyz-p;float l=length(d);float f=max(0.,1.-l/uL[i].w);s+=uLC[i]*f*f*(.25+.75*max(0.,dot(n,d/l)));}return s;}' +
  // the sunbeam is worked out per pixel, so the ragged outline of the hole lands on the floor
  'float beam(vec3 p,vec3 n){float c=dot(n,uTo);if(c<=0.||p.y<-.06)return 0.;float k=(uHole.z-p.z)/uTo.z;return hole(p.xy+uTo.xy*k,.06+.012*k)*c;}' + NOISE;
// pixels stay square and sharp at any size, with a clean edge between them
var SHARP = 'vec4 sharp(sampler2DArray t,vec2 uv,float l){vec2 p=uv*128.,dx=dFdx(uv),dy=dFdy(uv),w=max(fwidth(p),1e-4),f=fract(p),k=clamp((f-.5)/w+.5,0.,1.);return textureGrad(t,vec3((floor(p)+mix(k,f,step(vec2(1.),w)))/128.,l),dx,dy);}';
var SCREEN = '#version 300 es\nprecision highp float;layout(location=0)in vec2 aP;out vec2 vU;void main(){vU=aP*.5+.5;gl_Position=vec4(aP,0.,1.);}';

var SRC = {
  hall: [HEAD + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aT;layout(location=3)in float aY;uniform mat4 uVP;uniform sampler2D uBake;out vec3 vP;out vec3 vN;out vec2 vT;flat out int vY;out vec3 vB;void main(){vP=aP;vN=aN;vT=aT;vY=int(aY+.5);ivec2 s=textureSize(uBake,0);vec3 b=texelFetch(uBake,ivec2(gl_VertexID%s.x,gl_VertexID/s.x),0).rgb;vB=b*b;gl_Position=uVP*vec4(aP,1.);}',
    HEAD + 'in vec3 vP;in vec3 vN;in vec2 vT;flat in int vY;in vec3 vB;uniform sampler2DArray uTex;uniform vec2 uFocus;out vec4 o;' + LIGHT + SHARP +
    'void main(){vec4 t=sharp(uTex,vT,float(vY));if(t.a<.5)discard;vec3 al=pow(t.rgb,vec3(2.2));vec3 n=normalize(vN);' +
    'vec3 li=uKey*vB.r*4.+uBounce*vB.g*2.+uAmb*vB.b+lamps(vP,n)+uBeam*beam(vP,n);vec3 c=al*li;' +
    // polished floor, every tile set a hair differently, so the light in it breaks up at the joints
    'if((vY==0||vY==1)&&n.y>.5){vec2 id=floor(vP.xz);vec3 m=normalize(n+vec3(h1(id)-.5,0.,h1(id+7.)-.5)*.03);vec3 v=normalize(vP-uEye),r=reflect(v,m);float k=(uHole.z-vP.z)/r.z;vec2 q=vP.xy+r.xy*k;float fr=.03+.6*pow(1.-max(0.,dot(-v,m)),5.);float s=r.z<0.?hole(q,.35+.05*k):0.;c+=uSky*s*fr*(vY==0?1.:.6);' +
    'for(int i=0;i<3;i++){vec3 d=normalize(uL[i].xyz-vP);float g=pow(max(0.,dot(r,d)),60.);c+=uLC[i]*g*fr*2.5;}}' +
    // stone below the water line sinks into green
    'if(vP.y<' + M.WATER.toFixed(2) + '){float d=clamp((' + M.WATER.toFixed(2) + '-vP.y)/1.4,0.,1.);c*=mix(vec3(.5,.9,.8),vec3(.12,.42,.38),d);}' +
    'float z=length(vP-uEye);o=vec4(c,clamp((abs(z-uFocus.x)-uFocus.y)*.042,0.,1.));}'],

  // the sky outside, in big pixels
  sky: [HEAD + 'layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec3 uHole;out vec2 vP;void main(){vP=aP*vec2(17.,12.)+vec2(uHole.x,uHole.y+1.);gl_Position=uVP*vec4(vP,uHole.z-7.,1.);}',
    HEAD + 'in vec2 vP;uniform float uTime,uNight,uFlash,uDim;uniform vec3 uHole;out vec4 o;' + NOISE +
    'void main(){vec2 p=floor(vP*10.)/10.;float g=clamp((p.y-.5)/8.,0.,1.);vec2 q=p*vec2(.36,.72)+vec2(uTime*.02,0.);float c=fbm(q)+.16*fbm(q*3.+9.);' +
    'float k=smoothstep(.46,.74,c),lit=smoothstep(-.02,.16,c-fbm(q+vec2(.10,-.22)));k=floor(k*4.+.5)/4.;lit=floor(lit*3.+.5)/3.;' +
    'vec3 day=mix(vec3(1.05,1.75,2.5),vec3(.12,.42,1.45),g);day=mix(day,mix(vec3(1.15,1.4,1.85),vec3(3.1,2.95,2.6),lit),k);float s=length(p-uHole.xy-vec2(-1.75,2.25));day+=vec3(3.4,2.7,1.5)*(exp(-s*.9)+step(s,.62)*3.);' +
    'vec3 nt=mix(vec3(.045,.11,.30),vec3(.010,.026,.10),g);nt=mix(nt,mix(vec3(.022,.045,.12),vec3(.15,.23,.44),lit),k*.85);vec2 m=p-uHole.xy-vec2(1.35,2.0);float r=length(m);nt+=vec3(.20,.32,.62)*exp(-r*.85);' +
    'float cr=step(length(m-vec2(-.25,.2)),.24)+step(length(m-vec2(.3,-.1)),.17)+step(length(m-vec2(-.05,-.42)),.13);if(r<.92)nt=mix(vec3(3.6,3.9,4.3),vec3(2.2,2.5,3.1),min(1.,cr))*mix(1.,.62,step(.2,dot(m,vec2(.62,-.5))));' +
    'float st=h1(floor(vP*17.)+.5);if(st>.9955&&k<.3&&r>1.1)nt+=vec3(1.1,1.3,1.7)*(st>.9985?1.8:.6)*(.75+.25*sin(uTime*2.+st*900.));nt+=vec3(.9,1.2,2.2)*uFlash*(.35+k);' +
    'o=vec4(mix(day,nt,uNight)*uDim,.16);}'],

  water: [HEAD + 'layout(location=0)in vec2 aP;uniform mat4 uVP;out vec3 vP;void main(){vP=vec3(aP.x*11.5,' + M.WATER.toFixed(2) + ',mix(' + (M.FAR + 1.1).toFixed(2) + ',14.,aP.y*.5+.5));gl_Position=uVP*vec4(vP,1.);}',
    HEAD + 'in vec3 vP;uniform vec2 uFocus;out vec4 o;' + LIGHT +
    'float w(vec2 p){return sin(p.x*3.1+uTime*.9)*.4+sin(p.y*4.3-uTime*1.1+p.x)*.35+sin((p.x+p.y)*7.7+uTime*1.7)*.18;}' +
    'void main(){vec2 g=floor(vP.xz*24.)/24.;float e=.06;vec3 n=normalize(vec3((w(g)-w(g+vec2(e,0.)))*.55,1.,(w(g)-w(g+vec2(0.,e)))*.55));vec3 v=normalize(vP-uEye),r=reflect(v,n);r.y=abs(r.y);' +
    'float fr=.06+.94*pow(1.-max(0.,dot(-v,n)),4.);vec3 env=vec3(.03,.09,.12)*(uAmb*6.+.3);' +
    'float k=(uHole.z-vP.z)/r.z;vec2 q=vP.xy+r.xy*k;if(r.z<0.){float s=hole(q,.55+.04*k);env+=uSky*s*.8;if(abs(q.x)<6.2&&q.y<14.)env+=vec3(.5,.47,.4)*uBounce*.07*(1.-s);}' +
    // the columns stand in it, so they show in it
    'float best=1e9;for(int i=0;i<8;i++){vec2 c=vec2(i<4?-7.6:7.6,-10.4+4.8*float(i%4)),d=vP.xz-c,u=normalize(r.xz);float b=dot(d,u),q2=dot(d,d)-.56,ds=b*b-q2;if(ds>0.){float t=-b-sqrt(ds);if(t>.0&&t<best){best=t;vec2 h=(d+u*t)/.75;float f=.6+.4*sin(atan(h.x,h.y)*16.);vec3 pp=vec3(vP.x+u.x*t,1.,vP.z+u.y*t);vec3 to=normalize(uHole-pp);env=vec3(.82,.86,.7)*f*(uKey*max(0.,dot(vec2(h.x,h.y),to.xz))*.12+uBounce*.05+uAmb*.6+lamps(pp,vec3(h.x,0.,h.y)));}}}' +
    'for(int i=0;i<3;i++){vec3 d=normalize(uL[i].xyz-vP);env+=uLC[i]*pow(max(0.,dot(r,d)),26.)*2.;}' +
    'float sp=step(.9965,h1(floor(vP.xz*7.)))*(.5+.5*sin(uTime*2.+vP.x*9.));vec3 c=env*fr*2.2+vec3(.35,.8,.75)*sp*(uKey*.05+uAmb*.4);o=vec4(c+vec3(.01,.045,.045)*(uBounce*.25+uAmb),clamp(.28+fr*1.5,0.,.93));}'],

  // sprites. uMode 0 is the sprite, 1 its shadow on the floor, 2 its mirror image in the floor
  sprite: [HEAD + 'layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec3 uAt,uRight;uniform vec2 uSize;uniform int uMode;uniform vec3 uSun;uniform float uGround;out vec2 vU;out vec3 vP;void main(){float h=aP.y*uSize.y+uAt.y-uGround;float x=uMode==0?aP.x:aP.x*1.24-.12;vec3 p=vec3(uAt.x,uGround,uAt.z)+uRight*(x-.5)*uSize.x;' +
    'if(uMode==1){vec3 s=p+vec3(0.,max(h,0.),0.);float k=max(h,0.)/(uSun.y-uGround-max(h,0.));p=s+(s-uSun)*k;p.y=uGround+.03;}else if(uMode==2)p.y-=max(h,0.);else p.y+=h;vU=vec2(x,aP.y);vP=p;gl_Position=uVP*vec4(p,1.);}',
    HEAD + 'in vec2 vU;in vec3 vP;uniform sampler2D uSheet;uniform vec4 uCell;uniform vec2 uPx;uniform int uMode;uniform vec3 uRight,uAt,uBody,uRimC;uniform vec4 uTint;uniform float uFade,uRim,uSoft;out vec4 o;' + LIGHT +
    'vec4 tx(vec2 p){p=clamp(p,vec2(-3.),uPx+3.);vec2 q=vec2(p.x,uPx.y-p.y)+uCell.xy;return texture(uSheet,q*uCell.zw);}' +
    'vec4 sh(vec2 p){vec2 w=max(fwidth(p),1e-4),f=fract(p-.5),b=floor(p-.5);return tx(b+.5+clamp((f-.5)/w+.5,0.,1.));}' +
    'void main(){vec2 p=vU*uPx;' +
    'if(uMode==1){float r=.6+vU.y*6.,a=0.;for(int i=0;i<14;i++){float t=float(i)*2.4;a+=tx(p+vec2(cos(t),sin(t)*.7)*r*sqrt(float(i)/14.)).a;}a/=14.;o=vec4(0.,0.,0.,a*uFade*(1.-vU.y*.6));return;}' +
    'vec4 c;if(uMode==2){float r=.5+vU.y*4.;c=vec4(0.);for(int i=0;i<10;i++){float t=float(i)*2.4;c+=tx(p+vec2(cos(t),sin(t)*1.6)*r*sqrt(float(i)/10.));}c*=.1;}else c=sh(p);' +
    'if(c.a<.02)discard;vec3 al=pow(c.rgb/c.a,vec3(2.));al=mix(al,uTint.rgb,uTint.a);' +
    'vec3 back=normalize((uEye-uAt)*vec3(1.,0.,1.));vec3 li=uBody*(.86+.14*vU.y);' +
    // light from the hole catches the edges of whoever stands in front of it, one pixel wide
    'float up=1.-tx(floor(p)+vec2(.5,1.5)).a;vec3 kd=normalize(uHole-(uAt+vec3(0.,1.6,0.)));float sx=sign(dot(kd,uRight));float side=1.-tx(floor(p)+vec2(.5+sx,.5)).a;li+=uRimC*uRim*(up*.6+side*.8)*clamp(.35-dot(kd,back),0.,1.);' +
    'for(int i=0;i<3;i++){vec3 d=uL[i].xyz-vP;float l=length(d),f=max(0.,1.-l/uL[i].w);f*=f;d/=max(l,.01);float fr=.5+.5*dot(d,back);float rm=1.-tx(floor(p)+.5+normalize(vec2(dot(d,uRight),d.y)+1e-4)*1.3).a;li+=uLC[i]*f*(fr*.8+rm*1.4);}' +
    'vec3 col=al*li+uTint.rgb*uTint.a*.5;if(uMode==2){o=vec4(col*c.a,c.a)*uFade*pow(1.-vU.y,2.);return;}o=vec4(col,c.a*uFade);}'],

  // square sparks, embers, dust and chips of stone. aS is 0 for something that glows and 1 for something solid
  bits: [HEAD + 'layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;layout(location=2)in float aS;uniform mat4 uVP;uniform float uScale;out vec4 vC;void main(){vC=vec4(aC.rgb*aC.a,aC.a*aS);gl_Position=uVP*vec4(aP.xyz,1.);gl_PointSize=max(1.,aP.w*uScale/gl_Position.w);}',
    HEAD + 'in vec4 vC;out vec4 o;void main(){o=vC;}'],

  // bolts, slashes and beams, strips that always turn their flat side to you
  line: [HEAD + 'layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;layout(location=2)in float aV;uniform mat4 uVP;out vec4 vC;out float vV;void main(){vC=aC;vV=aV;gl_Position=uVP*vec4(aP,1.);}',
    HEAD + 'in vec4 vC;in float vV;out vec4 o;void main(){float e=abs(vV);float core=step(e,.42);o=vec4(mix(vC.rgb*.30,max(vC.rgb,vec3(max(vC.r,max(vC.g,vC.b))*.62)),core)*vC.a,0.);}'],

  // fire, lightning, breath, beams, claws and walls of light, drawn in the same big pixels as the sprites. A quad
  // stands up or faces you, and a beam lies along its own way
  orb: [HEAD + 'layout(location=0)in vec2 aP;uniform mat4 uVP;uniform vec3 uAt,uRight,uUp;uniform vec2 uSize;out vec2 vU;void main(){vU=aP;gl_Position=uVP*vec4(uAt+uRight*aP.x*uSize.x+uUp*aP.y*uSize.y,1.);}',
    HEAD + 'in vec2 vU;uniform vec2 uSize;uniform vec3 uHue;uniform int uKind;uniform float uTime,uAmt,uSeed,uAge;out vec4 o;' + NOISE +
    'vec4 heat(float v,vec3 a,vec3 b,vec3 c,vec3 d){v=floor(clamp(v,0.,1.)*7.)/7.;if(v<=0.)return vec4(0.);if(v<.2)return vec4(d,.75);if(v<.36)return vec4(mix(d,c,.6),.5);if(v<.55)return vec4(c,.25);if(v<.8)return vec4(b,.1);return vec4(a,0.);}' +
    'void main(){vec2 px=max(vec2(4.),floor(uSize*22.));vec2 p=(floor(vU*px)+.5)/px;float t=uTime,r=length(p);vec4 c=vec4(0.);' +
    'if(uKind==0){float a=atan(p.y,p.x);float n=fbm(vec2(a*2.2+uSeed,r*2.6-t*3.2))*.6+fbm(p*3.4+vec2(t*.9,-t*2.1)+uSeed)*.55;float v=(1.02-r)*1.5+(n-.62)*1.25;v*=smoothstep(1.,.82,r);c=heat(v,vec3(4.6,3.5,1.6),vec3(3.6,1.75,.26),vec3(2.5,.66,.07),vec3(.85,.09,.02));}' +
    'else if(uKind==1){vec2 q=vec2(p.x,p.y*.5+.5);float w=.62*pow(1.-q.y,.55)+.06;float n=fbm(vec2(q.x*4.+uSeed,q.y*3.2*uSize.y/uSize.x-t*4.2))+.35*vn(vec2(q.x*11.,q.y*9.-t*8.)+uSeed);float v=(1.-abs(q.x)/w)*1.05+(n-.72)*1.5-q.y*.45;c=heat(v*step(abs(q.x),.98),vec3(4.4,3.3,1.4),vec3(3.5,1.65,.24),vec3(2.4,.6,.06),vec3(.8,.09,.02));}' +
    'else if(uKind==2){float st=floor(t*14.);float n=abs(fbm(p*2.6+vec2(st*1.7+uSeed,st*.9))-.47);float web=smoothstep(.06,.0,n)*smoothstep(1.,.55,r);float n2=abs(fbm(p*4.6-vec2(st*2.3,uSeed+st))-.47);web+=.6*smoothstep(.05,.0,n2)*smoothstep(1.,.4,r);float rim=smoothstep(.13,.0,abs(r-.9+.06*vn(vec2(atan(p.y,p.x)*3.,st))));float v=floor((web+rim*.55+smoothstep(.7,.0,r)*.35)*5.)/5.;c=vec4(mix(vec3(.10,.55,3.),vec3(2.,3.8,5.6),clamp(v,0.,1.))*v,0.);}' +
    'else if(uKind==3){vec2 g=floor((p*.5+.5)*vec2(8.,10.));vec2 f=fract((p*.5+.5)*vec2(8.,10.));float e=step(f.x,.12)+step(f.y,.12);float gl=step(.72,fract(h1(g+uSeed)+t*.35));float ed=step(.95,max(abs(p.x),abs(p.y)));c=vec4((vec3(2.2,1.5,.5)*(ed*1.3+e*.35+gl*.35+.10)),0.);}' +
    'else if(uKind==4){vec2 g=floor((p*.5+.5)*vec2(8.,10.));vec2 f=fract((p*.5+.5)*vec2(8.,10.));float e=step(f.x,.12)+step(f.y,.12);float gl=step(.72,fract(h1(g+uSeed)+t*.35));float ed=step(.95,max(abs(p.x),abs(p.y)));c=vec4((vec3(.4,1.2,2.6)*(ed*1.3+e*.35+gl*.35+.10)),0.);}' +
    'else if(uKind==5){float a=atan(p.y,p.x);float n=fbm(vec2(a*1.8+r*2.4-t*2.2,r*3.-t*1.8)+uSeed);float v=(1.-r)*1.35+(n-.55)*1.6;v*=smoothstep(1.,.8,r);v=floor(clamp(v,0.,1.)*6.)/6.;if(v>.1)c=v>.85?vec4(2.4,1.9,4.2,.4):v>.6?vec4(1.1,.66,3.1,.6):v>.35?vec4(.42,.26,1.95,.7):vec4(.13,.08,.8,.6);}' +
    'else if(uKind==6){float w=smoothstep(.10,.0,abs(r-.82));float st=floor(w*3.+.5)/3.;c=vec4(uHue*st,0.);}' +
    // a beam. x runs from the mouth to whoever gets hit, and uAge says how far it is, then from 1 to 2 how much of it is over
    'else if(uKind==7){float u=p.x*.5+.5,L=uSize.x,n=fbm(vec2(p.x*L*1.5-t*11.,p.y*2.+uSeed));float w=(.5+.34*n+.07*sin(p.x*L*4.-t*46.))*smoothstep(0.,.05,u+.012)*(1.-max(0.,uAge-1.));float v=1.-abs(p.y)/max(w,.01);v*=step(u,uAge);v+=.12*step(.0,v)*sin(p.x*L*3.2-t*34.+p.y*4.);v=floor(v*8.)/8.;if(v>0.)c=v>.62?vec4(4.6,3.9,2.7,.1):v>.36?vec4(3.9,2.25,.55,.3):v>.16?vec4(2.9,.95,.2,.5):vec4(1.5,.24,.3,.6);}' +
    // breath, narrow at the mouth and wide at the end
    'else if(uKind==8){float u=p.x*.5+.5,L=uSize.x,w=mix(.10,.92,pow(u,.75)),n=fbm(vec2(p.x*L*1.7-t*6.5,p.y*2.6/max(w,.2)+uSeed))+.3*vn(vec2(p.x*L*5.-t*15.,p.y*7.));float fr=min(1.,uAge)*1.12,to=max(0.,uAge-1.)*1.2;float v=(1.-abs(p.y)/w)*1.25+(n-.66)*1.7;v-=smoothstep(fr-.16,fr,u)*2.4+smoothstep(.80,1.,u)*1.7+(uAge>1.?smoothstep(to+.22,to-.02,u)*2.4:0.);v=floor(clamp(v,0.,1.)*6.)/6.;if(v>0.)c=v>.8?vec4(2.2,1.7,4.1,.45):v>.6?vec4(1.25,.78,3.3,.65):v>.38?vec4(.55,.33,2.2,.75):v>.2?vec4(.2,.12,1.2,.75):vec4(.08,.045,.55,.55);}' +
    // three claws, one after the other, from the top right to the bottom left
    'else if(uKind==9){for(int i=0;i<3;i++){float f=float(i),s=(.96-p.y)/1.92,h=uAge*3.4-f*.34,e=h-1.05;float x=mix(.60,-.52,s)+.30*sin(3.1416*clamp(s,0.,1.))+(f-1.)*.40;float w=.085*sqrt(max(0.,sin(3.1416*clamp(s,0.,1.))))*(1.-clamp(e*.7,0.,1.));float d=abs(p.x-x)/max(w,.004);if(s>0.&&s<1.&&s<h&&s>e*.8&&d<1.)c=d<.55?vec4(4.6,4.8,5.2,.2):vec4(uHue,.4);}}' +
    // the star where something hits, open in the middle before it's gone
    'else if(uKind==10){float a=atan(p.y,p.x)+uSeed,k=pow(abs(cos(a*3.5)),13.)*(.6+.4*h1(vec2(floor(a*1.114+.5),uSeed)))+.34*pow(abs(cos(a*8.+1.)),15.);float g=1.-pow(1.-min(1.,uAge*2.6),3.),R=(.2*(1.-uAge)+.8*k)*g,in_=max(0.,uAge*1.55-.35);float v=(R-r)/max(R,.01);if(v>0.&&r>in_)c=v>.5?vec4(4.4,4.2,3.9,.2):vec4(uHue,.3);}' +
    // a puff of dust. It hides what is behind it, and the light it stands in comes with uHue
    'else{float n=fbm(p*2.3+vec2(uSeed,uSeed*.7-t*.35));float v=(1.-r)*1.5+(n-.55)*1.7-uAge*1.25;v*=step(r,.98);if(v>.06){float s=.62+.5*floor(clamp(n*1.4+p.y*.25-.2,0.,1.)*4.)/4.;float al=v>.3?.88:.55;c=vec4(uHue*s*al,al);}}' +
    'if(c.r+c.g+c.b<.002)discard;o=vec4(c.rgb*uAmt,c.a*uAmt);}'],

  // ── after the scene ──
  bright: ['', HEAD + 'in vec2 vU;uniform sampler2D uT;uniform vec2 uD;out vec4 o;void main(){vec3 s=vec3(0.);for(int i=0;i<4;i++){vec2 k=vec2(i&1,i>>1)*2.-1.;vec3 c=min(texture(uT,vU+k*uD).rgb,vec3(9.));float l=max(c.r,max(c.g,c.b));s+=c*max(0.,l-1.05)/max(l,.001);}o=vec4(s*.25,1.);}'],
  down: ['', HEAD + 'in vec2 vU;uniform sampler2D uT;uniform vec2 uD;out vec4 o;void main(){o=texture(uT,vU)*.4+(texture(uT,vU+uD)+texture(uT,vU-uD)+texture(uT,vU+vec2(uD.x,-uD.y))+texture(uT,vU+vec2(-uD.x,uD.y)))*.15;}'],
  up: ['', HEAD + 'in vec2 vU;uniform sampler2D uT,uB;uniform vec2 uD;uniform float uK;out vec4 o;void main(){vec4 s=texture(uT,vU)*.25;for(int i=0;i<8;i++){float a=float(i)*.7854;s+=texture(uT,vU+vec2(cos(a),sin(a))*uD)*.09375;}o=texture(uB,vU)+s*uK;}'],
  rays: ['', HEAD + 'in vec2 vU;uniform sampler2D uT;uniform vec2 uC;uniform float uK;out vec4 o;void main(){vec2 d=(uC-vU)*uK/14.;vec3 s=vec3(0.);float w=0.;for(int i=0;i<14;i++){float g=1.-float(i)/18.;s+=texture(uT,vU+d*float(i)).rgb*g;w+=g;}o=vec4(s/w,1.);}'],
  blur: ['', HEAD + 'in vec2 vU;uniform sampler2D uT;uniform vec2 uD;out vec4 o;void main(){vec4 s=vec4(0.);float w=0.,m=texture(uT,vU).a;for(int i=-5;i<=5;i++){vec4 c=texture(uT,vU+uD*float(i));float k=exp(-float(i*i)*.09)*(c.a+.02);s+=vec4(min(c.rgb,vec3(6.)),c.a)*k;w+=k;}o=s/w;o.a=max(m,o.a*.8);}'],
  // uWave is a ring of bent air, x and y of its middle, how wide it is and how strong
  last: ['', HEAD + 'in vec2 vU;uniform sampler2D uT,uB,uR,uS;uniform float uBloom,uRays,uNight,uFade,uAsp;uniform vec3 uFlash;uniform vec4 uWave;out vec4 o;void main(){vec2 w=(vU-uWave.xy)*vec2(uAsp,1.);float r=length(w);vec2 u=vU-normalize(w+1e-5)*vec2(1./uAsp,1.)*uWave.w*smoothstep(.09,.0,abs(r-uWave.z));' +
    'vec4 c=texture(uT,u);vec4 b=texture(uB,u);vec3 x=mix(c.rgb,b.rgb,smoothstep(.12,.75,max(c.a,b.a*step(.05,c.a))));x+=texture(uS,u).rgb*uBloom+texture(uR,u).rgb*uRays;' +
    'x*=mix(vec3(1.02,1.,.97),vec3(.9,.98,1.1),uNight);x+=uFlash;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);x=clamp(x,0.,1.);float l=dot(x,vec3(.3,.6,.1));x=mix(vec3(l),x,1.1);' +
    'vec2 q=vU-.5;x*=1.-dot(q,q)*.5;x=pow(clamp(x,0.,1.),vec3(1./2.2));x+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)/255.;o=vec4(x*uFade,1.);}'],
};
['bright', 'down', 'up', 'rays', 'blur', 'last'].forEach(function (k) { SRC[k][0] = SCREEN; });

function create(canvas, opt) {
  opt = opt || {};
  var gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !opt.slow, preserveDrawingBuffer: !!opt.keep });
  if (!gl) return null;
  var hdr = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'), aniso = gl.getExtension('EXT_texture_filter_anisotropic');

  // Every program is started first and only looked at when all are done. A browser that can build them on the side keeps
  // the page alive meanwhile, and that takes a second or two on some computers.
  var side = gl.getExtension('KHR_parallel_shader_compile'), P = {}, names = Object.keys(SRC);
  names.forEach(function (n) {
    var p = gl.createProgram(), parts = [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].map(function (t, i) { var s = gl.createShader(t); gl.shaderSource(s, SRC[n][i]); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); P[n] = { p: p, parts: parts, u: {} };
  });
  function check(n) {
    var o = P[n], k, i, a; if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error(n + ' ' + o.parts.map(function (s) { return gl.getShaderInfoLog(s) || ''; }).join(' ') + gl.getProgramInfoLog(o.p));
    k = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); for (i = 0; i < k; i++) { a = gl.getActiveUniform(o.p, i); o.u[a.name.replace('[0]', '')] = gl.getUniformLocation(o.p, a.name); }
  }
  function ready() {
    return new Promise(function (done, fail) {
      (function look() {
        if (gl.isContextLost()) return fail(new Error('lost'));
        if (side && names.some(function (n) { return !gl.getProgramParameter(P[n].p, side.COMPLETION_STATUS_KHR); })) return setTimeout(look, 30);
        try { names.forEach(check); done(); } catch (e) { fail(e); }
      })();
    });
  }

  // the hall, with the polished floor first, because only that part catches shadows and mirror images
  var mesh = M.build(), shiny = [], rest = [];
  for (var t = 0; t < mesh.idx.length; t += 3) { var v0 = mesh.idx[t]; ((mesh.lay[v0] < 2 && mesh.nor[v0 * 3 + 1] > 0.5) ? shiny : rest).push(mesh.idx[t], mesh.idx[t + 1], mesh.idx[t + 2]); }
  function attr(i, n, data) { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, data instanceof Uint8Array ? gl.UNSIGNED_BYTE : gl.FLOAT, false, 0, 0); }
  var hallVao = gl.createVertexArray(); gl.bindVertexArray(hallVao); attr(0, 3, mesh.pos); attr(1, 3, mesh.nor); attr(2, 2, mesh.uv); attr(3, 1, mesh.lay);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(shiny.concat(rest)), gl.STATIC_DRAW);
  function flatVao(a) { var v = gl.createVertexArray(); gl.bindVertexArray(v); attr(0, 2, new Float32Array(a)); return v; }
  var full = flatVao([-1, -1, 1, -1, -1, 1, 1, 1]), strip = []; for (var s = 0; s <= 12; s++) strip.push(0, s / 12, 1, s / 12);
  var stripVao = flatVao(strip);
  function moving(parts) { var v = gl.createVertexArray(), b = gl.createBuffer(), n = parts.reduce(function (x, y) { return x + y; }, 0), at = 0; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); parts.forEach(function (k, i) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, n * 4, at * 4); at += k; }); return { v: v, b: b, n: n }; }
  var bitVao = moving([4, 4, 1]), lineVao = moving([3, 4, 1]); gl.bindVertexArray(null);

  function edge(t, f) { gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(t, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }
  var art = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, art); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA, A.size, A.size, A.names.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, A.make()); gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  var bake = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, bake); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([60, 90, 200, 255])); edge(gl.TEXTURE_2D, gl.NEAREST);
  function setLight(img) { gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.bindTexture(gl.TEXTURE_2D, bake); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); }
  function sheet(img) { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); edge(gl.TEXTURE_2D, gl.LINEAR); return { t: x, w: img.width, h: img.height }; }

  // ── drawing surfaces ──
  var W = 0, H = 0, ms = null, T = {};
  function target(w, h) {
    var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); if (hdr) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); edge(gl.TEXTURE_2D, gl.LINEAR);
    var f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { t: x, f: f, w: w, h: h };
  }
  function size(w, h) {
    w = Math.max(16, Math.round(w)); h = Math.max(16, Math.round(h)); if (w === W && h === H) return; W = canvas.width = w; H = canvas.height = h;
    Object.keys(T).forEach(function (k) { [].concat(T[k]).forEach(function (o) { gl.deleteTexture(o.t); gl.deleteFramebuffer(o.f); }); }); if (ms) { gl.deleteFramebuffer(ms.f); gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); }
    T = { scene: target(w, h), half: target(w >> 1, h >> 1), half2: target(w >> 1, h >> 1), ray: target(w >> 2, h >> 2), ray2: target(w >> 2, h >> 2), mip: [], sum: [] };
    for (var i = 1; i <= 5; i++) { T.mip.push(target(Math.max(2, w >> i), Math.max(2, h >> i))); T.sum.push(target(Math.max(2, w >> i), Math.max(2, h >> i))); }
    var fmt = hdr ? gl.RGBA16F : gl.RGBA8, n = Math.min(opt.samples == null ? 4 : opt.samples, gl.getParameter(gl.MAX_SAMPLES)); ms = { f: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
    gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH24_STENCIL8, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, ms.d);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE && opt.samples !== 0) { opt.samples = 0; W = 0; size(w, h); }
  }

  // ── one frame ──
  var cam = { eye: [0, 3, 12.5], at: [0, 1.6, -3], fov: 32, shift: [0, 0], vp: null, right: [1, 0, 0], up: [0, 1, 0], front: [0, 0, -1] };
  function aim() { var L = look(cam.eye, cam.at); cam.vp = mul(persp(cam.fov * Math.PI / 180, W / H, 0.4, 60, cam.shift[0], cam.shift[1]), L.m); cam.right = L.x; cam.up = L.y; cam.front = [-L.z[0], -L.z[1], -L.z[2]]; }
  function use(n) { gl.useProgram(P[n].p); return P[n].u; }
  function bind(u, i, t, kind) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(kind || gl.TEXTURE_2D, t); gl.uniform1i(u, i); }
  function light(u, st) {
    ['key', 'bounce', 'amb', 'beam', 'to', 'sky'].forEach(function (k) { var n = 'u' + k[0].toUpperCase() + k.slice(1); if (u[n]) gl.uniform3fv(u[n], st[k]); });
    gl.uniform3fv(u.uEye, cam.eye); if (u.uHole) gl.uniform3f(u.uHole, M.HOLE.x, M.HOLE.y, M.HOLE.z); if (u.uTime) gl.uniform1f(u.uTime, st.time); if (u.uFocus) gl.uniform2fv(u.uFocus, st.focus);
    var a = [], c = []; for (var i = 0; i < 3; i++) { var l = st.lights && st.lights[i]; a.push.apply(a, l ? [l.at[0], l.at[1], l.at[2], l.r] : [0, -99, 0, 1]); c.push.apply(c, l ? l.c : [0, 0, 0]); } if (u.uL) gl.uniform4fv(u.uL, a); if (u.uLC) gl.uniform3fv(u.uLC, c);
  }
  function pass(to, n, set) { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : W, to ? to.h : H); set(use(n)); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
  function pour(o, data, kind) { gl.bindVertexArray(o.v); gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.drawArrays(kind, 0, data.length / o.n); }

  function draw(st) {
    aim(); var vp = cam.vp, u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, ms.f); gl.viewport(0, 0, W, H); gl.clearColor(0.004, 0.01, 0.014, 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.STENCIL_TEST); gl.disable(gl.CULL_FACE);
    u = use('hall'); gl.uniformMatrix4fv(u.uVP, false, vp); bind(u.uTex, 0, art, gl.TEXTURE_2D_ARRAY); bind(u.uBake, 1, bake); light(u, st); gl.bindVertexArray(hallVao);
    gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.drawElements(gl.TRIANGLES, shiny.length, gl.UNSIGNED_INT, 0);
    gl.stencilFunc(gl.ALWAYS, 0, 255); gl.drawElements(gl.TRIANGLES, rest.length, gl.UNSIGNED_INT, shiny.length * 4);
    u = use('sky'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3f(u.uHole, M.HOLE.x, M.HOLE.y, M.HOLE.z); gl.uniform1f(u.uTime, st.time); gl.uniform1f(u.uNight, st.night); gl.uniform1f(u.uFlash, st.skyFlash || 0); gl.uniform1f(u.uDim, st.skyDim == null ? 1 : st.skyDim); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    u = use('water'); gl.uniformMatrix4fv(u.uVP, false, vp); light(u, st); gl.bindVertexArray(full); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    var list = (st.sprites || []).filter(function (q) { return q.sheet && q.alpha !== 0; }).sort(function (a, b) { return a.at[2] - b.at[2]; });
    u = use('sprite'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform3fv(u.uRight, cam.right); gl.uniform3fv(u.uSun, st.sun); gl.uniform3fv(u.uBody, st.body); gl.uniform3fv(u.uRimC, st.rim); light(u, st); gl.bindVertexArray(stripVao);
    function sprite(q, mode) {
      var c = q.cell, f = Math.floor(q.frame) % c.n, k = q.scale || 1; gl.uniform1i(u.uMode, mode); gl.uniform3fv(u.uAt, q.at); gl.uniform1f(u.uGround, q.ground || 0); gl.uniform2f(u.uSize, c.w / 32 * k * (q.wide || 1), c.h / 32 * k * (q.tall || 1)); gl.uniform4f(u.uCell, (f % c.cols) * (c.w + 8) + 4, Math.floor(f / c.cols) * (c.h + 8) + 4, 1 / q.sheet.w, 1 / q.sheet.h); gl.uniform2f(u.uPx, c.w, c.h);
      gl.uniform4fv(u.uTint, q.tint || [0, 0, 0, 0]); gl.uniform1f(u.uRim, q.rim == null ? 1 : q.rim); gl.uniform3f(u.uBody, st.body[0] * (q.gain || 1), st.body[1] * (q.gain || 1), st.body[2] * (q.gain || 1)); gl.uniform1f(u.uFade, (mode === 1 ? st.shade : mode === 2 ? st.mirror : 1) * (q.alpha == null ? 1 : q.alpha)); bind(u.uSheet, 0, q.sheet.t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 26);
    }
    gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.disable(gl.DEPTH_TEST);
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); list.forEach(function (q) { sprite(q, 2); });
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); list.forEach(function (q) { sprite(q, 1); });
    gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); list.forEach(function (q) { sprite(q, 0); });

    // everything that glows. Colour is added, and what's solid also hides what's behind it
    gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    if (st.orbs && st.orbs.length) { u = use('orb'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.bindVertexArray(full); gl.uniform1f(u.uTime, st.time * 0.35); st.orbs.forEach(function (o) { gl.uniform3fv(u.uRight, o.right || cam.right); gl.uniform3fv(u.uUp, o.up || (o.stand ? [0, 1, 0] : cam.up)); gl.uniform3fv(u.uHue, o.hue || [3.4, 1.3, 3.2]); gl.uniform1f(u.uAge, o.age || 0); gl.uniform3fv(u.uAt, o.at); gl.uniform2fv(u.uSize, o.size); gl.uniform1i(u.uKind, o.kind); gl.uniform1f(u.uAmt, o.amt == null ? 1 : o.amt); gl.uniform1f(u.uSeed, o.seed || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); }
    if (st.lines && st.lines.length) { u = use('line'); gl.uniformMatrix4fv(u.uVP, false, vp); pour(lineVao, st.lines, gl.TRIANGLES); }
    if (st.bits && st.bits.length) { u = use('bits'); gl.uniformMatrix4fv(u.uVP, false, vp); gl.uniform1f(u.uScale, H / (2 * Math.tan(cam.fov * Math.PI / 360))); pour(bitVao, st.bits, gl.POINTS); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.scene.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    // what's bright spills over its edges, what's far goes soft, and light falls through the dust
    var i; pass(T.mip[0], 'bright', function (v) { bind(v.uT, 0, T.scene.t); gl.uniform2f(v.uD, 0.5 / W, 0.5 / H); });
    for (i = 1; i < 5; i++) pass(T.mip[i], 'down', function (v) { bind(v.uT, 0, T.mip[i - 1].t); gl.uniform2f(v.uD, 1 / T.mip[i - 1].w, 1 / T.mip[i - 1].h); });
    for (i = 3; i >= 0; i--) pass(T.sum[i], 'up', function (v) { bind(v.uT, 0, i === 3 ? T.mip[4].t : T.sum[i + 1].t); bind(v.uB, 1, T.mip[i].t); gl.uniform2f(v.uD, 1.4 / T.mip[i + 1].w, 1.4 / T.mip[i + 1].h); gl.uniform1f(v.uK, 0.85); });
    var hc = project([M.HOLE.x, M.HOLE.y + 0.6, M.HOLE.z]);
    pass(T.ray, 'rays', function (v) { bind(v.uT, 0, T.mip[1].t); gl.uniform2f(v.uC, hc[0], 1 - hc[1]); gl.uniform1f(v.uK, 0.14); }); pass(T.ray2, 'rays', function (v) { bind(v.uT, 0, T.ray.t); gl.uniform2f(v.uC, hc[0], 1 - hc[1]); gl.uniform1f(v.uK, 0.8); });
    pass(T.half, 'blur', function (v) { bind(v.uT, 0, T.scene.t); gl.uniform2f(v.uD, 1.1 / T.half.w, 0); }); pass(T.half2, 'blur', function (v) { bind(v.uT, 0, T.half.t); gl.uniform2f(v.uD, 0, 1.1 / T.half.h); });
    pass(null, 'last', function (v) {
      bind(v.uT, 0, T.scene.t); bind(v.uB, 1, T.half2.t); bind(v.uR, 2, T.ray2.t); bind(v.uS, 3, T.sum[0].t); gl.uniform1f(v.uBloom, st.bloom); gl.uniform1f(v.uRays, st.rays); gl.uniform1f(v.uNight, st.night); gl.uniform1f(v.uFade, st.fade == null ? 1 : st.fade); gl.uniform3fv(v.uFlash, st.flash || [0, 0, 0]); gl.uniform1f(v.uAsp, W / H);
      var w = st.wave ? project(st.wave.at) : null; gl.uniform4f(v.uWave, w ? w[0] : 0, w ? 1 - w[1] : 0, st.wave ? st.wave.r : -9, st.wave ? st.wave.k : 0);
    });
  }
  // where a point of the hall lands on the screen, 0 to 1 from the top left
  function project(p) { var m = cam.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [x / w * 0.5 + 0.5, 0.5 - y / w * 0.5, w]; }

  // the graphics chip gets its memory back when the battle is closed
  function free() { var x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }

  return { gl: gl, ready: ready, size: size, draw: draw, aim: aim, cam: cam, project: project, sheet: sheet, setLight: setLight, free: free };
}
root.PB.gl = { create: create };
})(window);
