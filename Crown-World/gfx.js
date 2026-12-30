// The 3D pixel art engine. The world is drawn small with real light, shadow and outlines, then enlarged with hard
// pixels, and the glow is laid over it smoothly. Everything is our own code. There are no image or model files.
const Mat = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  look(from, to) {
    const n = v => { const l = Math.hypot(...v) || 1; return v.map(a => a / l); }, x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = n([from[0] - to[0], from[1] - to[1], from[2] - to[2]]), x = n(x3([0, 1, 0], z)), y = x3(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, from), -d(y, from), -d(z, from), 1]);
  },
  lens(fov, aspect, near, far) { const f = 1 / Math.tan(fov / 2); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]); },
  inverse(m) {
    const o = Array.from({ length: 4 }, (_, r) => [m[r], m[4 + r], m[8 + r], m[12 + r], ...[0, 1, 2, 3].map(c => c === r ? 1 : 0)]);
    for (let c = 0; c < 4; c++) { let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(o[r][c]) > Math.abs(o[p][c])) p = r; [o[c], o[p]] = [o[p], o[c]]; const d = o[c][c] || 1e-9; for (let k = 0; k < 8; k++) o[c][k] /= d; for (let r = 0; r < 4; r++) if (r !== c) { const f = o[r][c]; for (let k = 0; k < 8; k++) o[r][k] -= f * o[c][k]; } }
    return new Float32Array(16).map((_, i) => o[i % 4][4 + (i >> 2)]);
  },
  // Move, turn (yaw, then pitch, then roll) and scale.
  at(x, y, z, yaw = 0, pitch = 0, roll = 0, s = 1) {
    const cy = Math.cos(yaw), wy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
    return new Float32Array([(cy * cr + wy * sp * sr) * s, cp * sr * s, (-wy * cr + cy * sp * sr) * s, 0, (-cy * sr + wy * sp * cr) * s, cp * cr * s, (wy * sr + cy * sp * cr) * s, 0, wy * cp * s, -sp * s, cy * cp * s, 0, x, y, z, 1]);
  },
  point(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]]; }
};

const Gfx = (() => {
  let gl, canvas, W = 2, H = 2, scale = 2, ready = false, shadowSize = 2048, sharp = 1;
  const prog = {}, tex = {}, fbo = {}, meshes = {};
  const camera = { eye: [0, 10, 10], to: [0, 0, 0], fov: .5, right: [1, 0, 0], up: [0, 1, 0] };
  let VP, IVP, LVP;
  const maxLights = 24, lightPos = new Float32Array(maxLights * 4), lightCol = new Float32Array(maxLights * 3); let lights = 0;
  const maxCubes = 5000, cubeData = new Float32Array(maxCubes * 12); let cubes = 0, cubeVao, cubeBuffer;
  const fxStride = 11, maxFx = 60000, fxData = new Float32Array(maxFx * fxStride); let fxCount = 0, fxVao, fxBuffer;
  let grass = null, push = new Float32Array(24);
  // Things drawn this frame: { mesh, m, tint, glow }
  const models = [];

  const head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler2D;\n';
  const noise = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ float n=hash(p); return vec2(n,hash(p+n+3.1)); }
float soft(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return soft(p)*.55+soft(p*2.1+7.)*.28+soft(p*4.3+3.)*.17; }
vec3 cells(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; vec2 id=vec2(0.); for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){ vec2 g=vec2(x,y),o=hash2(i+g)*.8+.1; float d=length(g+o-f); if(d<a){b=a;a=d;id=i+g;} else if(d<b) b=d; } return vec3(b-a,hash(id),a); }
float bayer(vec2 p){ ivec2 q=ivec2(p)&3; int m[16]=int[](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5); return (float(m[q.y*4+q.x])+.5)/16.; }`;
  const sway = `
uniform float time; uniform vec4 push[6];
vec3 blow(vec3 w,float k){ float g=sin(w.x*.35+w.z*.22+time*1.3)*.5+.5; float s=sin(time*2.6+w.x*1.7+w.z*1.1)*.35+g*g*1.1; vec3 o=vec3(.8,-.12,.35)*s*.16*k;
  for(int i=0;i<6;i++){ vec2 d=w.xz-push[i].xy; float l=length(d)+.001,f=max(0.,1.-l/push[i].z); o.xz+=d/l*f*push[i].w*k; o.y-=f*abs(push[i].w)*k*.45; } return w+o; }`;
  // Materials: 0 plain, 1 ground, 2 leaves, 3 stone, 4 wood, 5 water, 6 people, 7 crystal, 8 grass, 9 marble and gold
  const worldVertex = head + sway + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 e;
uniform mat4 M,V; out vec3 w,nn,cc,lp; out vec3 ex;
void main(){ vec4 q=M*vec4(p,1.); lp=p; if(e.z>1.5&&e.z<2.5) q.xyz=blow(q.xyz,.55); w=q.xyz; nn=mat3(M)*n; cc=c; ex=e; gl_Position=V*q; }`;
  const cubeVertex = head + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=4) in vec3 ip; layout(location=5) in vec3 is; layout(location=6) in vec2 ir; layout(location=7) in vec4 ic;
uniform mat4 V; out vec3 w,nn,cc,lp; out vec3 ex;
void main(){ float a=cos(ir.x),b=sin(ir.x),g=cos(ir.y),h=sin(ir.y); mat3 R=mat3(a,0.,-b,b*h,g,a*h,b*g,-h,a*g); w=R*(p*is)+ip; lp=p; nn=R*n; cc=ic.rgb; ex=vec3(1.,ic.a,0.); gl_Position=V*vec4(w,1.); }`;
  // Land and people, cubes and grass in one program, because the driver builds the big pixel shader again for every program.
  // form: 0 land and people, 1 cubes, 2 grass. The math of 0 and 1 is the same as in worldVertex and cubeVertex, which draw the shadows.
  const everyVertex = head + sway + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 e; layout(location=4) in vec4 ip; layout(location=5) in vec4 ib; layout(location=6) in vec2 ir; layout(location=7) in vec4 ic;
uniform mat4 M,V; uniform int form; out vec3 w,nn,cc,lp; out vec3 ex;
void main(){ lp=p;
  if(form==0){ vec4 q=M*vec4(p,1.); if(e.z>1.5&&e.z<2.5) q.xyz=blow(q.xyz,.55); w=q.xyz; nn=mat3(M)*n; cc=c; ex=e; gl_Position=V*q; }
  else if(form==1){ float a=cos(ir.x),b=sin(ir.x),g=cos(ir.y),h=sin(ir.y); mat3 R=mat3(a,0.,-b,b*h,g,a*h,b*g,-h,a*g); w=R*(p*ib.xyz)+ip.xyz; nn=R*n; cc=ic.rgb; ex=vec3(1.,ic.a,0.); gl_Position=V*vec4(w,1.); }
  else { float a=ib.a*6.28,s=sin(a),k=cos(a); vec3 q=vec3(p.x*k-p.z*s,p.y,p.x*s+p.z*k)*vec3(.55+ip.w*.5,ip.w,.55+ip.w*.5)+ip.xyz; w=blow(q,p.y*p.y*ip.w*2.2); nn=vec3(0.,1.,0.); cc=ib.rgb*(.62+.5*p.y); ex=vec3(1.,0.,8.); gl_Position=V*vec4(w,1.); } }`;
  const worldFragment = head + noise + `
in vec3 w,nn,cc,lp; in vec3 ex; uniform vec4 tint; uniform vec3 hole; uniform float time; uniform vec4 zone; uniform vec2 arena;
layout(location=0) out vec4 oa; layout(location=1) out vec4 on;
vec3 rgb(int h){ return pow(vec3((h>>16)&255,(h>>8)&255,h&255)/255.,vec3(2.2)); }
void main(){
  int mat=int(ex.z+.5); vec3 n=normalize(gl_FrontFacing||mat!=0?nn:-nn), c=cc; float glow=ex.y;
  // Anything standing between the camera and the hero opens up.
  if(hole.z>0.&&(mat==2||mat==3||mat==4||mat==9||mat==7)&&w.y>1.1){ float l=length(gl_FragCoord.xy-hole.xy)/hole.z; if(gl_FragCoord.z<arena.x&&l<1.&&bayer(gl_FragCoord.xy)>smoothstep(.45,1.,l)) discard; }
  // Pillars in front of the fight are cut down to stumps.
  if(hole.z>0.&&(mat==3||mat==9||mat==4)&&w.z<zone.y&&w.y>1.&&gl_FragCoord.z<arena.x&&bayer(gl_FragCoord.xy)>smoothstep(2.4,1.1,w.y)) discard;
  vec2 p=floor(w.xz*14.)/14.; float grain=hash(floor(w.xz*14.)+floor(w.y*14.)*7.);
  if(mat==1){
    float f=fbm(p*.55), edge=ex.y+(fbm(p*1.7)-.5)*.75+(grain-.5)*.1; glow=0.;
    float blue=smoothstep(zone.x+3.,zone.x-3.,w.z+(f-.5)*9.), star=step(w.z,zone.y);
    vec3 lawn=mix(rgb(0x3f6a26),rgb(0x86942e),smoothstep(.3,.72,f)); lawn=mix(lawn,rgb(0xb37b26),smoothstep(.58,.76,fbm(p*.3+4.)));
    float tuft=step(.8,hash(floor(p*7.)))*step(.45,fract(p.y*7.)); lawn*=.9+tuft*.22+(grain-.5)*.12;
    vec3 dirt=mix(rgb(0x7a5a42),rgb(0xb58a5c),smoothstep(.28,.72,f)); dirt=mix(dirt,rgb(0x634636),step(.62,fbm(p*vec2(1.1,2.3)+20.))*.5); dirt=mix(dirt,rgb(0xc9a06a),step(.66,fbm(p*vec2(.9,1.7)+40.))*.4); dirt*=.95+(grain-.5)*.14; float litter=hash(floor(p*7.)+3.); if(litter>.984) dirt=litter>.994?rgb(0xc9551c):litter>.989?rgb(0xd08c2a):rgb(0x8c3419); vec3 v=cells(p*2.3); if(v.y>.93&&v.z<.2) dirt=mix(rgb(0x8d6a52),rgb(0xd8b088),step(v.z,.13)); if(v.y<.1&&v.z<.11) dirt=rgb(0xc4541c);
    vec3 g=edge>.5?lawn:dirt; if(edge>.46&&edge<=.5) g=dirt*.62; if(edge>.5&&edge<.55) g=lawn*1.25;
    vec3 k=cells(p*.52+3.), s=mix(rgb(0x46648c),rgb(0x6f93ad),k.y); s*=.86+fbm(p*2.)*.3+(grain-.5)*.07; s=mix(s,s*.35,step(k.x,.05)); s=mix(s,s*1.35,step(.05,k.x)*step(k.x,.085)); vec3 moss=mix(rgb(0x2c7a86),rgb(0x46b6b0),f); s=mix(s,moss,step(.62,ex.y+(fbm(p*1.3)-.5)*.9));
    // Thin seams of light under the blue stones.
    if(k.y>.7&&k.x<.05){ s=rgb(0x5fe0ff); glow=.55*(.6+.4*sin(time*1.6+k.y*40.))*blue; }
    g=mix(g,s,step(.5,blue+(grain-.5)*.3));
    if(star>.5){ vec2 q=(w.xz-vec2(arena.y,zone.z)); float r=length(q); vec2 t=floor(q/2.6),f2=abs(fract(q/2.6)-.5); bool d=mod(t.x+t.y,2.)>.5; float vein=smoothstep(.0,.05,abs(fract(fbm(p*.8+hash(t)*9.)*3.)-.5));
      g=d?mix(rgb(0x2a1838),rgb(0x46285a),f):mix(rgb(0x9c8494),rgb(0xd2bcc0),f); g*=mix(1.18,1.,vein); g*=.95+(grain-.5)*.08; if(max(f2.x,f2.y)>.475) g=rgb(0x241a52);
      float ring=abs(r-9.); if(ring<.32) { g=rgb(0xe8b04a); if(ring<.12){ g=rgb(0xffd36a); glow=.16; } } ring=abs(r-13.6); if(ring<.22) g=rgb(0xd89a3a); float a=atan(q.y,q.x)/6.2832*12.; if(r>9.3&&r<13.4){ g=mix(g,rgb(0x2a1d62),.82); float s1=length(vec2((fract(a)-.5)*r*.52,r-11.4)); if(abs(fract(a))<.02) g=rgb(0xe8b04a); if(abs(s1-.95)<.07) g=rgb(0xe8b04a); vec2 sp=vec2((fract(a)-.5)*r*.52,r-11.4); float st=abs(sp.x)*abs(sp.y); if(s1<.7&&st<.018){ g=rgb(0x9fd8ff); glow=.4; } }
      if(r<2.7){ if(abs(r-1.75)<.09) g=rgb(0xc98a34); for(int i=0;i<2;i++){ vec2 s2=i==0?vec2(q.x+q.y,q.x-q.y)*.7071:q; vec2 m=abs(s2); float big=max(m.x,m.y), low=min(m.x,m.y), R=i==0?1.7:2.6, W=i==0?.42:.56; if(low<(R-big)*W/(R-W)&&big<R){ bool side=(m.x>m.y)==(s2.x*s2.y>0.); g=side?rgb(0xf8d878):rgb(0xb87428); glow=.06; } } } }
    c=g; c*=ex.x; if(n.y<.62&&star<.5){ vec3 r2=cells(vec2(w.x+w.z,w.y*1.5)*1.1); vec3 rock=mix(mix(rgb(0x6d4a38),rgb(0x94694a),r2.y),mix(rgb(0x33507e),rgb(0x4d78a4),r2.y),blue); c=rock*(r2.x<.06?.45:.9+(grain-.5)*.2); }
  } else if(mat==2){ float v=hash(floor(lp.xz*5.)+floor(lp.y*5.)); c*=.86+v*.3; }
  else if(mat==3||mat==9){ vec3 a=abs(n); vec2 q=a.y>.6?w.xz:a.x>a.z?w.zy:w.xy; q=floor(q*14.)/14.; float f=fbm(q*1.6); vec3 k=cells(q*(mat==3?1.25:.6)+5.); c*=.78+f*.42+(hash(q*14.)-.5)*.1; if(k.x<.045) c*=mat==3?.52:.75; else if(k.x<.08) c*=1.16; }
  else if(mat==4){ vec3 a=abs(n); vec2 q=a.y>.6?w.xz:a.x>a.z?w.zy:w.xy; q=floor(q*14.)/14.; c*=.82+soft(vec2(q.x*7.,q.y*1.6))*.34; if(hash(floor(q*14.))>.94) c*=.75; }
  else if(mat==7){ float f=fract(lp.y*1.7+lp.x*.9+lp.z*.6); c*=f>.86?1.7:f<.3?.75:1.; c*=.75+.5*max(0.,n.y*.5+.5); glow=ex.y*(.75+.25*sin(time*1.7+w.x+w.z))*(f>.86?1.6:.7); }
  else if(mat==5){ glow=ex.y; }
  c=mix(c,tint.rgb,tint.a); glow=max(glow,tint.a*.3);
  oa=vec4(sqrt(clamp(c,0.,1.)),glow); on=vec4(n*.5+.5,(float(mat)+.5)/16.);
}`;
  const depthFragment = head + 'in vec3 w,nn,cc,lp; in vec3 ex; void main(){}';
  const screen = head + 'out vec2 u; void main(){ u=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(u*2.-1.,0.,1.); }';
  const lightFragment = head + noise + `
in vec2 u; out vec4 o; uniform sampler2D ga,gn,gd; uniform sampler2DShadow shadow; uniform mat4 inv,L; uniform vec3 eye,focus,sunDir,sunC,skyC,groundC,fogC; uniform vec4 zone; uniform vec2 px; uniform float time,rays,near,far,night,texel,steps; uniform int ln; uniform vec4 lp[24]; uniform vec3 lc[24]; uniform vec4 tone;
vec3 place(vec2 v,float d){ vec4 p=inv*vec4(vec3(v,d)*2.-1.,1.); return p.xyz/p.w; }
float lin(float d){ return 2.*near*far/(far+near-(d*2.-1.)*(far-near)); }
float sunAt(vec3 p,float b){ vec4 s=L*vec4(p,1.); vec3 q=s.xyz*.5+.5; if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.) return 1.; q.z-=b; return texture(shadow,q); }
vec3 space(vec2 v){ vec2 p=floor(v/px/2.)*2.*px; p.x*=px.y/px.x; p+=focus.xz*vec2(.006,-.006); float a=fbm(p*2.6+time*.008), b=fbm(p*4.2+a*2.+9.); vec3 c=mix(vec3(.012,.01,.05),vec3(.07,.03,.2),a); c+=vec3(.42,.08,.5)*pow(b,3.5)*1.5+vec3(.03,.22,.5)*pow(a,4.)*2.;
  vec2 q=floor(p*170.); float h=hash(q); if(h>.988) c+=vec3(.8,.9,1.3)*(.35+.9*pow(.5+.5*sin(time*2.+h*900.),3.))*(h>.996?2.2:.8); return c; }
void main(){
  float d=texture(gd,u).r; vec4 a=texture(ga,u), g=texture(gn,u); int mat=int(g.a*16.); vec3 w=place(u,d);
  if(d>=1.){ vec3 far_=mix(fogC,space(u),night); o=vec4(far_,1.); return; }
  vec3 n=normalize(g.xyz*2.-1.), base=a.rgb*a.rgb; float z=lin(d), dith=bayer(gl_FragCoord.xy);
  vec3 v=normalize(eye-w);
  // Water: moving cells of light, foam on the shore, sparkles.
  float extra=0.; vec3 wet=vec3(0.);
  if(mat==5){ vec2 p=floor(w.xz*14.)/14.; float shore=a.g*a.g; bool fall=n.y<.5; if(fall) p=floor(vec2(w.x+w.z,w.y)*14.)/14.; vec2 flow=fall?vec2(0.,time*3.4):vec2(time*.55,time*.12); vec3 k=cells((p*(fall?vec2(2.6,.7):vec2(1.1))+flow)+fbm(p+time*.2)*.7); float line=1.-smoothstep(.04,.11,k.x);
    base=mix(vec3(.012,.10,.20),vec3(.03,.33,.40),fbm(p*.6+time*.05)+shore*.5); base=mix(base,vec3(.10,.55,.62),line*.55); float foam=step(.62,shore+(k.x-.2)*.8+sin(time*1.4+w.x)*.07); if(fall) foam=step(.62,soft(vec2(p.x*5.,p.y*1.3+time*6.)))*.8; base=mix(base,vec3(.86,.97,1.),foam); extra=step(.986,hash(floor(p*7.)+floor(time*2.5)))*1.6; n=normalize(n+vec3((k.y-.5)*.25,0.,(k.z-.5)*.25)); wet=skyC*pow(1.-max(dot(n,v),0.),2.)*.8; }
  // Outlines: dark where a near thing ends, light along the edges that face us.
  float dark=0., hi=0.; if(mat!=8&&mat!=5){ float lim=mat==6?.13:mat==2?.9:.42; vec2 dirs[4]=vec2[](vec2(1,0),vec2(-1,0),vec2(0,1),vec2(0,-1)); for(int i=0;i<4;i++){ vec2 t=u+dirs[i]*px; float zz=lin(texture(gd,t).r); if(zz-z>lim) dark+=1.; else if(abs(zz-z)<.3&&mat!=2&&mat!=1){ vec3 m=normalize(texture(gn,t).xyz*2.-1.); if(dot(m,n)<.75&&(i==0||i==2)) hi=1.; } } }
  // Shade gathers in corners.
  float ao=0.; for(int i=0;i<8;i++){ float an=(float(i)+dith)*.7854, r=(i%2==0?3.:7.); float zz=lin(texture(gd,u+vec2(cos(an),sin(an))*px*r).r); float df=z-zz; ao+=step(.06,df)*smoothstep(1.6,.2,df); } ao=1.-ao/8.*(mat==8||mat==2?.35:.75);
  float cloud=mix(1.,.45+.55*smoothstep(.38,.56,fbm(w.xz*.06+time*.025)),1.-night);
  float ndl=dot(n,sunDir), sh=0.; if(mat==2) ndl=ndl*.6+.42; if(mat==8) ndl=max(ndl,.55);
  if(ndl>0.){ vec3 off=w+n*.06; float t1=texel; sh=sunAt(off,.0012); if(steps>9.) sh=(sh+sunAt(off+vec3(t1,0.,0.),.0012)+sunAt(off+vec3(0.,0.,t1),.0012)+sunAt(off-vec3(t1,0.,t1),.0012))/4.; }
  float lit=clamp(ndl,0.,1.)*sh; lit=mix(lit,floor(lit*4.+dith*.85)/4.,.65);
  vec3 light=mix(groundC,skyC,n.y*.5+.5)*ao+sunC*lit*cloud;
  vec3 pt=vec3(0.); for(int i=0;i<ln;i++){ vec3 q=lp[i].xyz-w; float l=length(q), f=max(0.,1.-l/lp[i].w); f*=f; float k=max(0.,dot(n,q/max(l,.01)))*.75+.3; f*=k; f=mix(f,floor(f*7.+dith)/7.,.55); pt+=lc[i]*f; }
  light+=pt*mix(.7,1.,ao);
  vec3 c=base*light;
  vec3 h=normalize(v+sunDir); if(mat==5||mat==7||mat==9) c+=sunC*pow(max(0.,dot(n,h)),mat==5?90.:40.)*sh*(mat==5?2.2:.8);
  float rim=pow(1.-max(dot(n,v),0.),3.); if(mat==6) c+=(skyC*.6+sunC*.2+pt*.6)*rim*(.1+base); if(mat==7) c+=base*rim*1.8;
  c+=wet+extra*(sunC*.5+skyC);
  c*=1.+hi*.38; c=mix(c,c*vec3(.07,.05,.13),min(1.,dark)*(mat==6?.96:.62));
  c+=base*a.a*3.1;
  // Light shafts: walk toward the camera and count the sunlit air.
  float len=min(length(eye-w),15.), sum=0.; for(float i=0.;i<steps;i++){ vec3 p=w+v*len*(i+dith)/steps; float s=sunAt(p,0.); sum+=s*(1.-smoothstep(2.,9.,p.y)); } sum/=steps; c+=sunC*pow(sum,1.6)*rays;
  float away=smoothstep(zone.w*.62,zone.w*1.25,length((w.xz-focus.xz)*vec2(.72,1.))); float mist=mat==5?0.:smoothstep(1.2,-1.5,w.y-fbm(w.xz*.22+time*.06)*1.7)*.16*tone.w; c=mix(c,fogC,max(away*.92,mist)*(1.-min(1.,a.a)*.7));
  o=vec4(c,1.);
}`;
  // Slashes, rings, smoke, lightning, warnings, cracks and tornadoes. Colors are added, and alpha covers what is behind.
  const fxVertex = head + `layout(location=0) in vec3 p; layout(location=1) in vec2 uv; layout(location=2) in vec4 c; layout(location=3) in vec2 k; uniform mat4 V; out vec2 u; out vec4 cc; flat out int kind; out float t; void main(){ u=uv; cc=c; kind=int(k.x+.5); t=k.y; gl_Position=V*vec4(p,1.); }`;
  const fxFragment = head + noise + `
in vec2 u; in vec4 cc; flat in int kind; in float t; out vec4 o; uniform float time;
void main(){ float a=0.; vec3 c=cc.rgb; float r=length(u); vec3 white=vec3(1.,.97,.9);
  if(kind==0){ a=max(0.,1.-r); a*=a; }
  else if(kind==1){ float along=u.x, body=pow(sin(3.1416*clamp(pow(along,1.5),0.,1.)),.8), inner=1.-body*.92; float v=smoothstep(inner,1.,u.y)*step(inner,u.y); float str=soft(vec2(along*5.-t*2.,u.y*13.)); v*=step(t*1.15-.12,str*.75+along*.45); if(v<=0.) discard; float core=smoothstep(.55,.95,v)*(1.-t*.6); o=vec4(c*v*1.05*(1.-t*.5)+white*core*core*2.1*(1.-t),v*(1.-t)*.75); return; }
  else if(kind==2){ float an=atan(u.y,u.x), th=mix(.34,.06,t); float e=r+(soft(vec2(an*5.,t*4.))-.5)*.08; a=smoothstep(1.-th,1.-th*.35,e)*step(e,1.)*(1.-t); o=vec4(c*a*1.05+white*a*a*a*a*.8*(1.-t),a*.35); return; }
  else if(kind==3){ float an=atan(u.y,u.x)+t*.4, s=floor(an*2.8648*2.), k=hash(vec2(s,floor(cc.a*91.))), f=abs(fract(an*2.8648*2.)-.5)*2.; float edge=(.2+.8*k*k)*(1.-f)*(1.-t*t); if(r>edge+.1*(1.-t)) discard; o=vec4(mix(c*1.3,white*4.2,step(r,edge*.7+.06*(1.-t))),.96); return; }
  else if(kind==4){ float n=soft(u*2.4+t*7.)*.6+soft(u*5.+t*3.)*.4; a=step(t*.75+.18,(1.-r)*1.15+(n-.5)*.7)*step(r,1.); if(a<=0.) discard; float sh=step(.55,n+u.y*.25); o=vec4(c*(sh>.5?1.35:.7)*cc.a,cc.a); return; }
  else if(kind==5){ a=max(0.,1.-abs(u.y)); float core=smoothstep(.55,.9,a); o=vec4(c*a*a+white*core*.9*max(c.r,max(c.g,c.b)),a*a*.3); return; }
  else if(kind==6){ if(r>1.) discard; float an=atan(u.y,u.x); float edge=smoothstep(.9,.95,r), fill=step(r,t)*.42, dash=step(.5,fract(an*3.8197+time*.6))*smoothstep(.74,.77,r)*step(r,.83); a=edge*.8+fill*.5+dash*.4+.06; o=vec4(c*a,.42); return; }
  else if(kind==7){ float edge=step(.88,abs(u.y))+step(.985,u.x); float chev=step(.62,fract(u.x*7.-time*2.4-abs(u.y)*.55)); a=min(.9,edge)+step(u.x,t)*.2+chev*.22+.06; o=vec4(c*a,.42); return; }
  else if(kind==8){ float j=(soft(vec2(u.x*9.,cc.a*50.))-.5)*.7, y=abs(u.y+j), wide=.5*(1.-u.x*.75)*smoothstep(0.,.1,1.-u.x); if(y>wide) discard; float hot=smoothstep(wide*.75,0.,y)*(1.-t); o=vec4(c*hot*3.4+vec3(1.,.75,.35)*pow(hot,4.)*2.4*(1.-t),.94*(1.-t*t)); return; }
  else if(kind==9){ vec2 q=vec2(cos(u.x*6.2832),sin(u.x*6.2832)); float n=soft(q*2.2+vec2(u.y*7.,cc.a*20.)); float b=fract(u.y*5.+u.x*2.+n*.55); float wide=.74-.3*u.y; if(b>wide||n<.16+u.y*u.y*.34) discard; float k=b/wide; float sh=k>.8?1.9:k>.45?1.:k>.18?.62:.36; o=vec4(c*sh,.9); return; }
  else if(kind==10){ vec2 q=vec2(u.x,u.y); float n=soft(vec2(q.x*3.,q.y*2.6-time*3.2+cc.a*40.)); float f=(1.-abs(q.x)*(1.1+q.y*.9))*(1.-smoothstep(-.4,1.,q.y))+n*.75-.55; if(f<.05) discard; o=vec4(f>.5?mix(white,c,.35)*1.9:f>.24?c*1.25:c*.6,.75); return; }
  else if(kind==11){ float j=(soft(vec2(u.x*14.,floor(time*24.)+cc.a*77.))-.5)*1.3; float y=abs(u.y+j); a=smoothstep(.34,.0,y); float core=smoothstep(.13,.02,y); o=vec4(c*a*1.2+white*core*2.6,a*.5)*(1.-t); return; }
  o=vec4(c*a,cc.a*a); }`;
  const blurFragment = head + `in vec2 u; out vec4 o; uniform sampler2D a; uniform vec2 d; uniform float pick; void main(){ vec3 s=vec3(0.); float k[5]=float[](.227,.194,.121,.054,.016); for(int i=-4;i<=4;i++){ vec3 c=min(texture(a,u+d*float(i)).rgb,vec3(9.)); if(pick>0.){ float m=max(c.r,max(c.g,c.b)); c*=smoothstep(pick,pick*2.,m); } s+=c*k[abs(i)]; } o=vec4(s,1.); }`;
  const finalFragment = head + noise + `in vec2 u; out vec4 o; uniform sampler2D a,b1,b2; uniform vec2 px,burst; uniform float bloom,split,time,impact,hurt,zoom; uniform vec4 wash; uniform vec3 lift,gain;
vec3 curve(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); } vec3 film(vec3 x){ x*=.72; float m=max(x.r,max(x.g,x.b)); vec3 keep=x*(curve(vec3(m)).r/max(m,.0001)); return mix(curve(x*1.06),keep,.42); }
void main(){ vec2 c0=u-burst; float far=length(c0); vec2 s=c0*split*(.4+far); vec3 c;
  if(zoom>.002){ c=vec3(0.); for(int i=0;i<7;i++) c+=texture(a,burst+c0*(1.-zoom*float(i)*.03*smoothstep(.05,.6,far))).rgb; c/=7.; } else c=vec3(texture(a,u+s).r,texture(a,u).g,texture(a,u-s).b);
  c+=(texture(b1,u).rgb*.3+texture(b2,u).rgb*.55)*bloom;
  c=mix(c,wash.rgb*(.25+dot(c,vec3(.3,.6,.1))*1.5),wash.a); c=film(c*gain+lift); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.2); c=mix(c,c*c*(3.-2.*c),.3);
  vec2 q=u-.5; c*=1.-dot(q,q)*.75; c=mix(c,vec3(.75,.02,.05),hurt*smoothstep(.25,.75,length(q)));
  if(impact>.5){ float an=atan(c0.y,c0.x), ln=step(.55,soft(vec2(an*26.,time*30.)))*smoothstep(.12,.34,far); float k=step(impact>1.5?.62:.34,l); k=impact>1.5?1.-k:k; k=max(k-ln,0.); c=mix(vec3(.05,.02,.1),vec3(1.,.97,.9),k); }
  o=vec4(c,1.); }`;

  // Every shader is started first and checked later. Asking about one too early makes the driver build them one by one.
  const building = [];
  function build(name, vertex, fragment) {
    const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, text]) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); building.push([name, p, parts]);
  }
  function built() { for (const one of building.splice(0)) check(...one); }
  function check(name, p, parts) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + (parts.map(s => gl.getShaderInfoLog(s)).filter(Boolean).join(' ') || gl.getProgramInfoLog(p)));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const label = gl.getActiveUniform(p, i).name; u[label.replace('[0]', '')] = gl.getUniformLocation(p, label); }
    prog[name] = { p, u };
  }
  function slots(list, stride, divisor = 0) { let at = 0; for (const [slot, n] of list) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, n, gl.FLOAT, false, stride * 4, at * 4); gl.vertexAttribDivisor(slot, divisor); at += n; } }
  // Points are 12 numbers: place, normal, color, then shade, glow and material.
  function mesh(name, made) {
    if (meshes[name]) { gl.deleteVertexArray(meshes[name].vao); meshes[name].old.forEach(b => gl.deleteBuffer(b)); }
    const vao = gl.createVertexArray(), a = gl.createBuffer(), b = gl.createBuffer(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, made.points, gl.STATIC_DRAW); slots([[0, 3], [1, 3], [2, 3], [3, 3]], 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, made.index, gl.STATIC_DRAW); gl.bindVertexArray(null);
    return meshes[name] = { vao, count: made.index.length, old: [a, b], tiles: made.tiles };
  }
  // Sorts the triangles of a big mesh into tiles, each with the box around it, so tiles out of view can be skipped.
  function tiled(made, wide = 8, deep = 6) {
    const p = made.points, from = made.index, n = from.length / 3, spots = new Int32Array(64 * 128).fill(-1), of = new Uint32Array(n), list = [];
    for (let t = 0; t < n; t++) {
      const a = from[t * 3] * 12, b = from[t * 3 + 1] * 12, c = from[t * 3 + 2] * 12, key = ((Math.floor((p[a] + p[b] + p[c]) / 3 / wide) + 32) & 63) * 128 + ((Math.floor((p[a + 2] + p[b + 2] + p[c + 2]) / 3 / deep) + 64) & 127);
      let id = spots[key]; if (id < 0) { spots[key] = id = list.length; list.push({ from: 0, count: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }); }
      const tile = list[id], lo = tile.lo, hi = tile.hi; of[t] = id; tile.count += 3;
      for (let k = 0; k < 3; k++) { const x = p[a + k], y = p[b + k], z = p[c + k]; if (x < lo[k]) lo[k] = x; if (y < lo[k]) lo[k] = y; if (z < lo[k]) lo[k] = z; if (x > hi[k]) hi[k] = x; if (y > hi[k]) hi[k] = y; if (z > hi[k]) hi[k] = z; }
    }
    let at = 0; const next = list.map(tile => { tile.from = at; at += tile.count; return tile.from; }), index = new Uint32Array(from.length);
    for (let t = 0; t < n; t++) { const k = next[of[t]]; index[k] = from[t * 3]; index[k + 1] = from[t * 3 + 1]; index[k + 2] = from[t * 3 + 2]; next[of[t]] += 3; }
    return { points: p, index, tiles: list };
  }
  // The six sides of the space a view can show.
  const sides = Array.from({ length: 6 }, () => [0, 0, 0, 0]);
  function open(V) { for (let i = 0; i < 6; i++) { const r = i >> 1, s = i & 1 ? -1 : 1; for (let k = 0; k < 4; k++) sides[i][k] = V[k * 4 + 3] + s * V[k * 4 + r]; } }
  function inView(tile, pad) { const lo = tile.lo, hi = tile.hi; for (let i = 0; i < 6; i++) { const s = sides[i], a = s[0], b = s[1], c = s[2]; if (a * (a > 0 ? hi[0] + pad : lo[0] - pad) + b * (b > 0 ? hi[1] + pad : lo[1] - pad) + c * (c > 0 ? hi[2] + pad : lo[2] - pad) + s[3] < 0) return false; } return true; }
  function image(w, h, inside, format, type, filter) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, null); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  function target(name, colors, depth) { if (fbo[name]) gl.deleteFramebuffer(fbo[name]); const f = fbo[name] = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); colors.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0); gl.drawBuffers(colors.length ? colors.map((_, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); }
  let half = false;
  function resize() {
    if (!ready) return;
    const ratio = window.devicePixelRatio || 1, cw = Math.max(2, Math.round(canvas.clientWidth * ratio)), ch = Math.max(2, Math.round(canvas.clientHeight * ratio)), tall = Math.min(cw, ch);
    // One drawn pixel covers a whole number of screen pixels. An upright phone gets the same pixel size as a sideways one.
    scale = Math.max(1, Math.round(tall / (380 * sharp))); const w = Math.ceil(cw / scale), h = Math.ceil(ch / scale);
    if (w === W && h === H && canvas.width === cw && canvas.height === ch) return;
    W = w; H = h; canvas.width = cw; canvas.height = ch;
    for (const k of ['ga', 'gn', 'gd', 'lit', 'b1', 'b1x', 'b2', 'b2x']) if (tex[k]) gl.deleteTexture(tex[k]);
    tex.ga = image(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); tex.gn = image(W, H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); tex.gd = image(W, H, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    const hdr = (w, h, f) => half ? image(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, f) : image(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, f);
    tex.lit = hdr(W, H, gl.NEAREST); const s1 = [Math.max(1, W >> 1), Math.max(1, H >> 1)], s2 = [Math.max(1, W >> 3), Math.max(1, H >> 3)];
    for (const k of ['b1', 'b1x']) tex[k] = hdr(...s1, gl.LINEAR); for (const k of ['b2', 'b2x']) tex[k] = hdr(...s2, gl.LINEAR);
    target('g', [tex.ga, tex.gn], tex.gd); target('lit', [tex.lit], tex.gd); target('light', [tex.lit]); for (const k of ['b1', 'b1x', 'b2', 'b2x']) target(k, [tex[k]]);
    tex.s1 = s1; tex.s2 = s2;
  }
  function start(node, { small = false } = {}) {
    canvas = node; gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return false;
    half = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear'); if (small) shadowSize = 1024;
    build('world', everyVertex, worldFragment); build('worldDepth', worldVertex, depthFragment); build('cubesDepth', cubeVertex, depthFragment);
    build('light', screen, lightFragment); build('fx', fxVertex, fxFragment); build('blur', screen, blurFragment); build('final', screen, finalFragment);
    tex.shadow = image(shadowSize, shadowSize, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); target('shadow', [], tex.shadow);
    const box = mesh('box', new MeshMaker().box(0, -.5, 0, 1, 1, 1, [1, 1, 1]).done());
    cubeVao = box.vao; cubeBuffer = gl.createBuffer(); gl.bindVertexArray(cubeVao); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuffer); gl.bufferData(gl.ARRAY_BUFFER, cubeData.byteLength, gl.DYNAMIC_DRAW); slots([[4, 3], [5, 3], [6, 2], [7, 4]], 12, 1);
    fxVao = gl.createVertexArray(); fxBuffer = gl.createBuffer(); gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuffer); gl.bufferData(gl.ARRAY_BUFFER, fxData.byteLength, gl.DYNAMIC_DRAW); slots([[0, 3], [1, 2], [2, 4], [3, 2]], fxStride); gl.bindVertexArray(null);
    ready = true; addEventListener('resize', resize); resize(); return true;
  }
  // Grass: data holds x, y, z, height, r, g, b, turn for each tuft, sorted into rows so only the near rows are drawn.
  function setGrass(data, rows) {
    const blades = [], tips = []; for (let i = 0; i < 6; i++) { const a = i * 2.4, r = .1 + (i % 3) * .07, x = Math.cos(a) * r, z = Math.sin(a) * r, l = .4 + (i % 3) * .3, dx = Math.cos(a) * .13, dz = Math.sin(a) * .13, wx = Math.sin(a) * .035, wz = -Math.cos(a) * .035; blades.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + dx, l, z + dz); }
    const vao = gl.createVertexArray(), a = gl.createBuffer(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, a); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(blades), gl.STATIC_DRAW); slots([[0, 3]], 3);
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); slots([[4, 4], [5, 4]], 8, 1); gl.bindVertexArray(null); grass = { vao, buffer: b, data, rows, points: blades.length / 3 };
  }
  // Cut the grass in a circle. Returns the places that were cut.
  function mow(x, z, r, most = 14) {
    const cut = []; if (!grass) return cut; const { data, rows } = grass; gl.bindBuffer(gl.ARRAY_BUFFER, grass.buffer);
    for (const row of rows) { if (row.z1 < z - r || row.z0 > z + r) continue; for (let i = row.from; i < row.to; i++) { const k = i * 8; if (data[k + 3] > .16 && Math.hypot(data[k] - x, data[k + 2] - z) < r) { data[k + 3] = .12; gl.bufferSubData(gl.ARRAY_BUFFER, (k + 3) * 4, data, k + 3, 1); if (cut.length < most) cut.push([data[k], data[k + 1], data[k + 2], data[k + 4], data[k + 5], data[k + 6]]); } } }
    return cut;
  }
  function cube(x, y, z, sx, sy, sz, yaw, pitch, color, glow = 0) { if (cubes >= maxCubes) return; const d = cubeData; let k = cubes++ * 12; d[k++] = x; d[k++] = y; d[k++] = z; d[k++] = sx; d[k++] = sy; d[k++] = sz; d[k++] = yaw; d[k++] = pitch; d[k++] = color[0]; d[k++] = color[1]; d[k++] = color[2]; d[k] = glow; }
  function light(x, y, z, reach, r, g, b) { if (lights >= maxLights) return; let k = lights * 4; lightPos[k++] = x; lightPos[k++] = y; lightPos[k++] = z; lightPos[k] = reach; k = lights++ * 3; lightCol[k++] = r; lightCol[k++] = g; lightCol[k] = b; }
  // One corner of an effect: place, picture position, color, kind and age.
  function corner(p, u, v, c, kind, t) { if (fxCount >= maxFx) return; const d = fxData; let k = fxCount++ * fxStride; d[k++] = p[0]; d[k++] = p[1]; d[k++] = p[2]; d[k++] = u; d[k++] = v; d[k++] = c[0]; d[k++] = c[1]; d[k++] = c[2]; d[k++] = c[3] ?? 0; d[k++] = kind; d[k] = t; }
  const whole = [-1, -1, 1, 1];
  function quad(a, b, c, d, color, kind, t = 0, uv = whole) { const u0 = uv[0], v0 = uv[1], u1 = uv[2], v1 = uv[3]; corner(a, u0, v0, color, kind, t); corner(b, u1, v0, color, kind, t); corner(c, u1, v1, color, kind, t); corner(a, u0, v0, color, kind, t); corner(c, u1, v1, color, kind, t); corner(d, u0, v1, color, kind, t); }
  // A picture that always faces the camera.
  function sprite(x, y, z, w, h, color, kind, t = 0, turn = 0) { const { right: r, up: u } = camera, c = Math.cos(turn), s = Math.sin(turn), p = (a, b) => { const i = (a * c - b * s) * w, j = (a * s + b * c) * h; return [x + r[0] * i + u[0] * j, y + r[1] * i + u[1] * j, z + r[2] * i + u[2] * j]; }; quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), color, kind, t); }
  // A picture lying on the floor.
  function floor(x, y, z, r, color, kind, t = 0) { quad([x - r, y, z + r], [x + r, y, z + r], [x + r, y, z - r], [x - r, y, z - r], color, kind, t); }
  // A stripe between two points that turns its flat side to the camera.
  function stripe(a, b, wide, color, kind = 5, t = 0) { const e = camera.eye, d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], s = [d[1] * v[2] - d[2] * v[1], d[2] * v[0] - d[0] * v[2], d[0] * v[1] - d[1] * v[0]], l = Math.hypot(...s) || 1, k = wide / l, o = s.map(q => q * k); quad([a[0] - o[0], a[1] - o[1], a[2] - o[2]], [b[0] - o[0], b[1] - o[1], b[2] - o[2]], [b[0] + o[0], b[1] + o[1], b[2] + o[2]], [a[0] + o[0], a[1] + o[1], a[2] + o[2]], color, kind, t, [0, -1, 1, 1]); }

  function aim(eye, to, fov) {
    camera.eye = eye; camera.to = to; camera.fov = fov; const v = Mat.look(eye, to); camera.right = [v[0], v[4], v[8]]; camera.up = [v[1], v[5], v[9]];
    // An upright screen sees the same width a sideways one sees in height.
    const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight), wide = aspect < 1 ? 2 * Math.atan(Math.tan(fov / 2) / Math.max(.62, aspect)) : fov;
    VP = Mat.mul(Mat.lens(wide, W / H, 1, 90), v); IVP = Mat.inverse(VP);
  }
  function project(x, y, z) { const p = Mat.point(VP, x, y, z); return [(p[0] / p[3] * .5 + .5) * canvas.clientWidth, (.5 - p[1] / p[3] * .5) * canvas.clientHeight, p[2] / p[3], p[3]]; }

  function draw(env) {
    if (!ready || api.skip || gl.isContextLost() || W < 3) return;
    if (building.length) built();
    const near = env.near, solid = env.chunks, time = env.time % 1000;
    // The sun looks at the hero, moving in whole steps so shadows do not crawl.
    const R = env.reach || 17, sun = env.sunDir, step = 2 * R / shadowSize, f = env.focus, lv = Mat.look([sun[0] * 40, sun[1] * 40, sun[2] * 40], [0, 0, 0]), c = Mat.point(lv, ...f), sx = Math.round(c[0] / step) * step, sy = Math.round(c[1] / step) * step;
    lv[12] -= sx; lv[13] -= sy; lv[14] -= c[2] + 40 + 0; LVP = Mat.mul(new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -1 / 40, 0, 0, 0, -1, 1]), lv);
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuffer); if (cubes) gl.bufferSubData(gl.ARRAY_BUFFER, 0, cubeData, 0, cubes * 12);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    const one = Mat.at(0, 0, 0);
    const pass = (world, cube_, V, deep) => {
      gl.useProgram(world.p); if (world.u.form) gl.uniform1i(world.u.form, 0); gl.uniformMatrix4fv(world.u.V, false, V); gl.uniform1f(world.u.time, time); gl.uniform4fv(world.u.push, push);
      const common = q => { if (!q.u.tint) return; gl.uniform4f(q.u.tint, 0, 0, 0, 0); gl.uniform3fv(q.u.hole, env.hole); gl.uniform4fv(q.u.zone, env.zone); gl.uniform2f(q.u.arena, env.holeDepth, env.arenaX); if (q.u.time) gl.uniform1f(q.u.time, time); };
      common(world); gl.uniformMatrix4fv(world.u.M, false, one);
      // Leaves bend in the wind and away from blows, so a tile counts as a little bigger than it is.
      open(V); let pad = .2; for (let i = 3; i < 24; i += 4) pad += Math.abs(push[i]) * .55;
      for (const chunk of solid) {
        gl.bindVertexArray(chunk.vao); let from = 0, count = 0;
        for (const tile of chunk.tiles) { if (!inView(tile, pad)) continue; if (count && from + count === tile.from) { count += tile.count; continue; } if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4); from = tile.from; count = tile.count; }
        if (count) gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, from * 4);
      }
      let tinted = false; for (const item of models) { if (deep && item.ghost) continue; if (world.u.tint && (item.tint || tinted)) { gl.uniform4fv(world.u.tint, item.tint || [0, 0, 0, 0]); tinted = !!item.tint; } gl.uniformMatrix4fv(world.u.M, false, item.m); gl.bindVertexArray(item.mesh.vao); gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_INT, 0); }
      if (cubes) { gl.useProgram(cube_.p); if (cube_.u.form) gl.uniform1i(cube_.u.form, 1); gl.uniformMatrix4fv(cube_.u.V, false, V); common(cube_); gl.bindVertexArray(cubeVao); gl.drawElementsInstanced(gl.TRIANGLES, meshes.box.count, gl.UNSIGNED_INT, 0, cubes); }
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.shadow); gl.viewport(0, 0, shadowSize, shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); pass(prog.worldDepth, prog.cubesDepth, LVP, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.g); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); pass(prog.world, prog.world, VP, false);
    if (grass) { const g = prog.world; gl.useProgram(g.p); gl.uniform1i(g.u.form, 2); gl.uniformMatrix4fv(g.u.V, false, VP); gl.uniform1f(g.u.time, time); gl.uniform4fv(g.u.push, push); gl.uniform4f(g.u.tint, 0, 0, 0, 0); gl.uniform3f(g.u.hole, 0, 0, 0); gl.uniform4fv(g.u.zone, env.zone);
      gl.bindVertexArray(grass.vao); gl.bindBuffer(gl.ARRAY_BUFFER, grass.buffer); for (const row of grass.rows) { if (row.z1 < f[2] - near || row.z0 > f[2] + near * .8 || row.to === row.from) continue; gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, row.from * 32); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 32, row.from * 32 + 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, grass.points, row.to - row.from); } }
    // Light
    const bind = (u, name, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u[name], i); };
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); const q = prog.light, u = q.u; gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.light); gl.useProgram(q.p); bind(u, 'ga', tex.ga, 0); bind(u, 'gn', tex.gn, 1); bind(u, 'gd', tex.gd, 2); bind(u, 'shadow', tex.shadow, 3);
    gl.uniformMatrix4fv(u.inv, false, IVP); gl.uniformMatrix4fv(u.L, false, LVP); gl.uniform3fv(u.eye, camera.eye); gl.uniform3fv(u.focus, f); gl.uniform3fv(u.sunDir, sun); for (const k of ['sunC', 'skyC', 'groundC', 'fogC']) gl.uniform3fv(u[k], env[k]);
    gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform1f(u.time, time); gl.uniform1f(u.rays, env.rays); gl.uniform1f(u.near, 1); gl.uniform1f(u.far, 90); gl.uniform1f(u.night, env.night); gl.uniform1f(u.texel, step * .9); gl.uniform1f(u.steps, shadowSize > 1100 ? 14 : 8); gl.uniform4fv(u.zone, env.zone); gl.uniform4f(u.tone, 0, 0, 0, env.mist);
    gl.uniform1i(u.ln, lights); if (lights) { gl.uniform4fv(u.lp, lightPos); gl.uniform3fv(u.lc, lightCol); } gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Effects, hidden behind whatever is nearer
    if (fxCount) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo.lit); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, null); gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const x = prog.fx; gl.useProgram(x.p); gl.uniformMatrix4fv(x.u.V, false, VP); gl.uniform1f(x.u.time, time); gl.bindVertexArray(fxVao); gl.bindBuffer(gl.ARRAY_BUFFER, fxBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, fxData, 0, fxCount * fxStride); gl.drawArrays(gl.TRIANGLES, 0, fxCount); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.bindVertexArray(null); }
    const b = prog.blur; gl.useProgram(b.p); for (const [from, to, size, dx, dy, pick] of [['lit', 'b1x', tex.s1, 1, 0, 1.25], ['b1x', 'b1', tex.s1, 0, 1, 0], ['b1', 'b2x', tex.s2, 1, 0, 0], ['b2x', 'b2', tex.s2, 0, 1, 0]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, fbo[to]); gl.viewport(0, 0, ...size); bind(b.u, 'a', tex[from], 0); gl.uniform2f(b.u.d, dx / size[0], dy / size[1]); gl.uniform1f(b.u.pick, pick); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const e = prog.final, x = e.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.useProgram(e.p); bind(x, 'a', tex.lit, 0); bind(x, 'b1', tex.b1, 1); bind(x, 'b2', tex.b2, 2); gl.uniform2f(x.px, 1 / W, 1 / H); gl.uniform2fv(x.burst, env.burst); gl.uniform1f(x.bloom, env.bloom); gl.uniform1f(x.split, env.split); gl.uniform1f(x.time, time); gl.uniform1f(x.impact, env.impact); gl.uniform1f(x.hurt, env.hurt); gl.uniform1f(x.zoom, env.zoom); gl.uniform4fv(x.wash, env.wash); gl.uniform3fv(x.lift, env.lift); gl.uniform3fv(x.gain, env.gain); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const api = { skip: false, start, resize, mesh, tiled, setGrass, mow, cube, light, corner, quad, sprite, floor, stripe, aim, project, draw, camera, push, models,
    clear() { cubes = fxCount = lights = 0; models.length = 0; }, put(m, mat, tint, ghost) { models.push({ mesh: m, m: mat, tint, ghost }); },
    setSharp(v) { sharp = v; W = 2; resize(); }, get size() { return [W, H, scale]; }, get ready() { return ready; }, stats: () => ({ size: [W, H], scale, cubes, fxCount, lights, models: models.length }) };
  return api;
})();
