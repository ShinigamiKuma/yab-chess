// The 3D arena: a small WebGL 2 renderer written for this game, with shadows, a mirrored board,
// bloom, and captures that break pieces into the voxels they are made of.
// Rules never live here. game.js commits a move first, then asks the scene to show it.
const skins = {
  classic: { name: 'Gold & Ice', w: ['#f4dcae', '#d9822f', '#ffb52e', '#7a4a2a'], b: ['#3f62c4', '#8fd6ff', '#48e6ff', '#1c2456'] },
  jade: { name: 'Ruby & Jade', w: ['#f2e6d6', '#c42f45', '#ff4b5f', '#5c2030'], b: ['#1f8a66', '#ffd36b', '#4dffb0', '#0c3a30'] },
  volt: { name: 'High Voltage', w: ['#f7f8ff', '#ff49b8', '#ff5fd0', '#6d2a73'], b: ['#4a35b8', '#4ffbe0', '#66ffe6', '#1a1048'] },
  brass: { name: 'Brass & Steel', w: ['#e6b45a', '#8a4b22', '#ffdb70', '#5a3414'], b: ['#6d7f94', '#d8e2ea', '#ff8a3c', '#262f3b'] },
  crown: { name: 'The House', w: ['#fff7e8', '#ffd34d', '#fff0a0', '#8a6a1e'], b: ['#3a1650', '#ff4d8d', '#ff3d7f', '#14051f'] }
};

const Scene = (() => {
  let gl = null, canvas, ready = false, lost = false;
  const programs = {}, meshes = {}, targets = {};
  let look = stageLooks.dojo, arenaName = 'dojo', skin = skins.classic;
  let names = null, pieces = [], bits = [], crowd = [], motes = [], waves = [], tweens = [], beams = [];
  let sequence = 0, clock = 0, last = 0, hold = 0, slow = 1, slowLeft = 0, kick = 0, flash = 0, energy = 0, aberration = 0, idle = 0, backers = .5;
  const joy = { w: 0, b: 0 }, gloom = { w: 0, b: 0 };
  let flashAt = [0, 1, 0], flashColor = [1, .8, .4], gaze = [0, 0], mood = 'calm', blink = 0;
  let marks = new Uint8Array(256), marksDirty = true, hover = -1, cursor = -1;
  let options = { calm: false, reflect: true, scan: false };
  let dragged = null, quality = 0, slowFrames = 0, countedFrames = 0, drawn = 0;
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  // Deluxe view: sculpted, polished pieces that stand up in a lower, moving camera.
  let fine = false, leanX = 0, wantX = 0;
  const debris = {};
  const camera = { yaw: 0, pitch: .95, dist: 16, x: 0, y: 0, z: 0, sx: 0, sy: 0, mode: 'title', turn: 0 };
  let view, inverse, eye = [0, 10, 10];

  // --- Small matrix kit, column major ---
  const multiply = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
  const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  function lookAt(from, to) {
    const z = unit(minus(from, to)), x = unit(cross([0, 1, 0], z)), y = cross(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, from), -dot(y, from), -dot(z, from), 1]);
  }
  function perspective(fov, aspect, near, far, sx, sy) {
    const f = 1 / Math.tan(fov / 2);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, -sx, -sy, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  }
  function invert(m) {
    const o = Array.from({ length: 4 }, (_, r) => [m[r], m[4 + r], m[8 + r], m[12 + r], ...[0, 1, 2, 3].map(c => c === r ? 1 : 0)]);
    for (let c = 0; c < 4; c++) {
      let p = c;
      for (let r = c + 1; r < 4; r++) if (Math.abs(o[r][c]) > Math.abs(o[p][c])) p = r;
      [o[c], o[p]] = [o[p], o[c]];
      const d = o[c][c] || 1e-9;
      for (let k = 0; k < 8; k++) o[c][k] /= d;
      for (let r = 0; r < 4; r++) if (r !== c) { const f = o[r][c]; for (let k = 0; k < 8; k++) o[r][k] -= f * o[c][k]; }
    }
    return new Float32Array(16).map((_, i) => o[i % 4][4 + (i >> 2)]);
  }
  const apply4 = (m, [x, y, z, w = 1]) => [0, 1, 2, 3].map(r => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w);
  function model(x, y, z, yaw = 0, pitch = 0, roll = 0, sx = 1, sy = sx, sz = sx) {
    const [cy, wy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
    return new Float32Array([
      (cy * cr + wy * sp * sr) * sx, cp * sr * sx, (-wy * cr + cy * sp * sr) * sx, 0,
      (-cy * sr + wy * sp * cr) * sy, cp * cr * sy, (wy * sr + cy * sp * cr) * sy, 0,
      wy * cp * sz, -sp * sz, cy * cp * sz, 0, x, y, z, 1]);
  }

  // --- Shaders ---
  const head = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n';
  const surfaceVertex = instanced => head + `
layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; layout(location=3) in vec3 e;
${instanced ? 'layout(location=4) in vec3 ip; layout(location=5) in vec3 is; layout(location=6) in vec2 ir; layout(location=7) in vec4 ic;' : 'uniform mat4 M;'}
uniform mat4 V, L; uniform vec3 pal[4]; uniform float flip;
out vec3 w, nn, cc; out vec3 ex; out vec4 sh;
void main(){
${instanced ? `float a=cos(ir.x),b=sin(ir.x),g=cos(ir.y),h=sin(ir.y);
  mat3 R=mat3(a,0.,-b, b*h,g,a*h, b*g,-h,a*g);
  vec4 q=vec4(R*(p*is)+ip,1.); nn=R*n; cc=ic.rgb; ex=vec3(1.,ic.a,0.);`
    : `vec4 q=M*vec4(p,1.); nn=mat3(M)*n; int m=int(e.z+.5); cc=m==0?c:pal[m-1]*c; ex=e;`}
  w=q.xyz; sh=L*q; q.y*=flip; gl_Position=V*q;
}`;
  const lighting = `
uniform vec3 eye, sunDir, sun, ambient, ground, rim, fog; uniform vec4 flash; uniform vec3 flashC; uniform sampler2DShadow shadow; uniform float fogFar, fogNear;
in vec3 w, nn, cc; in vec3 ex; in vec4 sh; out vec4 o;
float lit(){ vec3 s=sh.xyz/sh.w*.5+.5; if(s.x<0.||s.y<0.||s.x>1.||s.y>1.||s.z>1.) return 1.; float t=0.; s.z-=.0016;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) t+=texture(shadow,vec3(s.xy+vec2(x,y)/1400.,s.z)); return t/9.; }
vec3 shade(vec3 base, vec3 n, float ao, float shine){
  vec3 v=normalize(eye-w), h=normalize(v+sunDir); float d=max(dot(n,sunDir),0.)*lit();
  vec3 light=mix(ground,ambient,n.y*.5+.5)*ao*1.25+sun*d*1.9;
  vec3 f=flash.xyz-w; light+=flashC*flash.w*max(dot(n,normalize(f))*.7+.3,0.)/(1.+dot(f,f)*.35);
  vec3 col=base*light+sun*pow(max(dot(n,h),0.),42.)*d*shine;
  return col+rim*pow(1.-max(dot(n,v),0.),3.)*.38*ao;
}
vec3 haze(vec3 c){ float d=length(w-eye); return mix(c,fog,smoothstep(fogNear,fogFar,d)); }`;
  const surfaceFragment = head + lighting + `
uniform vec4 tint; uniform float gloss;
// Polished pieces reflect a made-up room: a bright window, two colored lamps and a horizon.
vec3 room(vec3 r){ vec3 c=mix(ground*.5,ambient*1.5,smoothstep(-.4,.7,r.y)); vec3 side=normalize(cross(sunDir,vec3(0.,1.,0.)));
  c+=sun*2.6*smoothstep(.8,.93,dot(r,sunDir)); c+=sun*.8*smoothstep(.09,.03,abs(r.y-.42)); c+=rim*1.5*smoothstep(.72,.9,dot(r,side)); c+=rim*.8*smoothstep(.8,.92,dot(r,-side)); return c; }
void main(){ vec3 n=normalize(nn); vec3 c=shade(cc,n,ex.x,.5);
  if(gloss>.5){ vec3 v=normalize(eye-w); float metal=step(1.5,ex.z)*step(ex.z,3.5), rimmed=pow(1.-max(dot(n,v),0.),4.); vec3 seen=room(reflect(-v,n)); c=mix(c*.95+seen*(.045+rimmed*.75),c*.45+seen*cc*1.7+seen*rimmed*.4,metal)*mix(.75,1.,ex.x); }
   c=mix(c,cc*1.9,min(ex.y,1.)); c=mix(c,tint.rgb,tint.a);
  o=vec4(haze(c),min(1.,ex.y+tint.a*.4)*smoothstep(fogFar*1.15,fogFar*.5,length(w-eye))); }`;
  const boardFragment = head + lighting.replace('in vec3 w, nn, cc; in vec3 ex;', 'in vec3 w, nn, cc; in vec3 ex; uniform sampler2D marks, letters, mirror; uniform vec2 view; uniform vec3 light, dark, frame, glow; uniform float time, reflect_, polish; uniform vec2 point; uniform vec4 wave[4];') + `
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float soft(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y); }
float marble(vec2 p){ float n=soft(p*1.3)*.5+soft(p*2.9)*.25+soft(p*6.1)*.125; return smoothstep(.0,.16,abs(sin((p.x+p.y*.6)*2.2+n*9.))); }
void main(){
  vec2 g=w.xz+4.; vec2 q=floor(g), f=fract(g); bool on=all(greaterThanEqual(q,vec2(0.)))&&all(lessThan(q,vec2(8.)));
  vec3 base, add=vec3(0.); float e=0.;
  if(on){
    bool d=mod(q.x+q.y,2.)>.5; base=d?dark:light;
    float grainy=hash(floor(vec2(g.x*8.,g.y*8.)))*.08+hash(vec2(floor(g.x*4.)+q.y*9.,q.x))*.07; base*=polish>.5?mix(d?1.35:.78,1.,marble(g+q*3.7)):.9+grainy;
    vec2 b=abs(f-.5); float edge=max(b.x,b.y); base*=1.-smoothstep(.47,.5,edge)*.35;
    vec4 m=texelFetch(marks,ivec2(q),0); float box=smoothstep(.40,.43,edge)*(1.-smoothstep(.475,.49,edge)); float r=length(f-.5); float beat=.5+.5*sin(time*5.);
    vec2 px=abs(floor(f*16.)-7.5)/16.;
    if(m.r>.4){ base=mix(base,vec3(1.,.82,.32),.34); add+=vec3(1.,.75,.25)*box*.35; }
    if(m.b>.9){ add+=glow*(box*1.1+.16+.08*beat); e+=box*.6; }
    else if(m.b>.4){ vec3 hc=vec3(.5,1.,.55); add+=hc*(box*1.2+.2*beat); e+=box*.8; }
    else if(m.b>.2){ add+=vec3(1.,.5,.1)*(box+.18*beat); e+=box*.6; }
    if(m.g>.9){ float corner=step(.24,min(px.x,px.y))*step(.4,max(px.x,px.y)); add+=vec3(1.,.28,.2)*(corner*1.4+.14+.1*beat); e+=corner*.9; }
    else if(m.g>.4){ float s=step(max(px.x,px.y),.13)*step(px.x+px.y,.21); add+=glow*s*(1.+.4*beat); e+=s*.75; }
    if(m.a>.4){ add+=vec3(1.,.08,.1)*(.35+.4*beat)*(1.-r*.7); e+=.35*beat; }
    if(q==point){ add+=vec3(1.,.95,.7)*(box*.7+.1); }
  } else { base=frame; vec4 t=texture(letters,w.xz/9.24+.5); base=mix(base,glow,t.a*.8); e+=t.a*.12; }
  vec3 c=shade(base,vec3(0.,1.,0.),1.,.25);
  vec4 r2=texture(mirror,gl_FragCoord.xy/view); float fres=pow(1.-max(normalize(eye-w).y,0.),2.); c+=r2.rgb*(.13+polish*.14+fres*.6)*reflect_;
  for(int i=0;i<4;i++){ if(wave[i].w<=0.) continue; float d=length(w.xz-wave[i].xy)-wave[i].z*5.5; float ring=smoothstep(.55,0.,abs(d))*wave[i].w; add+=glow*ring*1.5; e+=ring*.6; }
  o=vec4(haze(c+add),min(1.,e));
}`;
  const screenVertex = head + 'out vec2 u; void main(){ u=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(u*2.-1.,0.,1.); }';
  const blurFragment = head + `uniform sampler2D a; uniform vec2 step_; uniform float pick; in vec2 u; out vec4 o;
void main(){ vec3 s=vec3(0.); float k[5]=float[](.227,.194,.121,.054,.016);
  for(int i=-4;i<=4;i++){ vec4 t=texture(a,u+step_*float(i)); vec3 c=pick>.5?t.rgb*(t.a*1.3+smoothstep(.8,1.5,max(t.r,max(t.g,t.b)))*.5):t.rgb; s+=c*k[abs(i)]; } o=vec4(s,1.); }`;
  const finalFragment = head + `uniform sampler2D a, b, b2, d; uniform float bloom, split, scan, polish, time; uniform vec2 view; in vec2 u; out vec4 o;
void main(){ vec2 s=(u-.5)*split; vec3 c=vec3(texture(a,u+s).r,texture(a,u).g,texture(a,u-s).b);
  if(polish>.5){ c=mix(c,texture(d,u).rgb,smoothstep(.72,1.,u.y)*.85+smoothstep(.1,0.,u.y)*.5); vec2 p=u-vec2(.22,1.15); float a=atan(p.x,-p.y); c+=vec3(1.,.82,.6)*(.5+.5*sin(a*19.)*sin(a*7.+1.))*smoothstep(1.25,.2,length(p))*.045; }
  c+=(texture(b,u).rgb*.75+texture(b2,u).rgb*.9)*bloom; c*=1.08; c=c*(1.+c*.12)/(1.+c*.42); c=pow(c,vec3(1./2.2));
  float l=dot(c,vec3(.3,.6,.1)); c=mix(vec3(l),c,1.14);
  vec2 q=u-.5; c*=1.-dot(q,q)*.62; if(scan>.5) c*=.9+.1*sin(gl_FragCoord.y*2.1); c+=(fract(sin(dot(u+time,vec2(12.9,78.2)))*43758.5)-.5)*.014; o=vec4(c,1.); }`;
  const depthFragment = head + 'out vec4 o; void main(){ o=vec4(1.); }';

  // Every shader is started first and checked later. Asking about one too early makes the driver build them one by one.
  const building = [];
  function program(name, vertex, fragment) {
    const handle = gl.createProgram();
    const shaders = [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].map(([type, text]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(handle, shader);
      return shader;
    });
    gl.linkProgram(handle); building.push([name, handle, shaders]);
  }
  function programsReady() { for (const one of building.splice(0)) check(...one); }
  function check(name, handle, shaders) {
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(name + ': ' + (shaders.map(shader => gl.getShaderInfoLog(shader)).filter(Boolean).join(' ') || gl.getProgramInfoLog(handle)));
    const uniforms = {};
    for (let i = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const label = gl.getActiveUniform(handle, i).name; uniforms[label.replace('[0]', '')] = gl.getUniformLocation(handle, label); }
    programs[name] = { handle, u: uniforms };
  }

  function attributes(stride, list, divisor = 0) {
    let offset = 0;
    for (const [slot, count] of list) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, count, gl.FLOAT, false, stride * 4, offset * 4); if (divisor) gl.vertexAttribDivisor(slot, divisor); offset += count; }
  }
  function upload(name, { points, index }) {
    if (meshes[name]) { gl.deleteVertexArray(meshes[name].vao); meshes[name].buffers.forEach(buffer => gl.deleteBuffer(buffer)); }
    const vao = gl.createVertexArray(), vertex = gl.createBuffer(), element = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vertex); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, element); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    attributes(12, [[0, 3], [1, 3], [2, 3], [3, 3]]);
    gl.bindVertexArray(null);
    meshes[name] = { vao, count: index.length, buffers: [vertex, element] };
  }

  const maxCubes = 7000, cubeData = new Float32Array(maxCubes * 12);
  let cubeBuffer, cubeCount = 0;
  function cube(x, y, z, sx, sy, sz, yaw, pitch, color, glow) {
    if (cubeCount >= maxCubes) return;
    // Written straight into the buffer: this runs over a thousand times a frame.
    const d = cubeData; let k = cubeCount++ * 12;
    d[k++] = x; d[k++] = y; d[k++] = z; d[k++] = sx; d[k++] = sy; d[k++] = sz; d[k++] = yaw; d[k++] = pitch; d[k++] = color[0]; d[k++] = color[1]; d[k++] = color[2]; d[k] = glow;
  }

  function texture(width, height, internal, format, type, filter) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, width, height, 0, format, type, null);
    for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, filter);
    for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
    return t;
  }
  function colorTarget(name, width, height, depth) {
    const old = targets[name];
    if (old) { gl.deleteFramebuffer(old.fbo); gl.deleteTexture(old.tex); if (old.depth) gl.deleteRenderbuffer(old.depth); }
    const tex = texture(width, height, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    let buffer = null;
    if (depth) { buffer = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, buffer); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, buffer); }
    targets[name] = { fbo, tex, depth: buffer, width, height };
  }

  // Sculpted meshes are only built the first time Deluxe is used.
  function makeFine() { if (meshes['fine-p']) return; for (const kind of 'pnbrqk') { const made = Sculpt.piece(kind); upload('fine-' + kind, made); debris[kind] = Sculpt.shards(made); } }
  const levels = [1, .82, .66, .5];
  function resize() {
    if (!ready) return;
    const ratio = Math.min(devicePixelRatio || 1, 2) * levels[quality];
    const width = Math.max(2, Math.round(canvas.clientWidth * ratio)), height = Math.max(2, Math.round(canvas.clientHeight * ratio));
    if (width === canvas.width && height === canvas.height && targets.main) { aim(true); return; }
    canvas.width = width; canvas.height = height;
    if (targets.multi) { gl.deleteFramebuffer(targets.multi.fbo); targets.multi.buffers.forEach(buffer => gl.deleteRenderbuffer(buffer)); }
    const samples = quality > 2 ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    const fbo = gl.createFramebuffer(), buffers = [gl.RGBA8, gl.DEPTH_COMPONENT24].map((format, i) => {
      const buffer = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, buffer); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, format, width, height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, buffer);
      return buffer;
    });
    targets.multi = { fbo, buffers };
    colorTarget('main', width, height);
    colorTarget('mirror', width >> 1 || 1, height >> 1 || 1, true);
    for (const [name, shift] of [['b1', 2], ['b2', 2], ['c1', 4], ['c2', 4], ['d1', 2], ['d2', 2]]) colorTarget(name, Math.max(1, width >> shift), Math.max(1, height >> shift));
    aim(true);
  }

  // Board letters, printed to read correctly from either end.
  function printLetters() {
    const paper = document.createElement('canvas'), n = 1024, cell = n / 9.24, edge = .31 * cell;
    paper.width = paper.height = n;
    const ink = paper.getContext('2d');
    ink.font = 'bold ' + cell * .34 + 'px Consolas, monospace'; ink.textAlign = 'center'; ink.textBaseline = 'middle'; ink.fillStyle = '#fff';
    const write = (text, x, y, turn) => { ink.save(); ink.translate(x, y); ink.rotate(turn); ink.fillText(text, 0, 0); ink.restore(); };
    for (let i = 0; i < 8; i++) {
      const middle = (i + .5 + .62) * cell;
      write('abcdefgh'[i], middle, n - edge, 0); write('abcdefgh'[i], middle, edge, Math.PI);
      write(8 - i, edge, middle, 0); write(8 - i, n - edge, middle, Math.PI);
    }
    targets.letters = texture(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, paper);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }

  function build() {
    gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    for (const group of [programs, meshes, targets]) for (const key of Object.keys(group)) delete group[key];
    program('solid', surfaceVertex(false), surfaceFragment);
    program('cubes', surfaceVertex(true), surfaceFragment);
    program('board', surfaceVertex(false), boardFragment);
    program('depth', surfaceVertex(false), depthFragment);
    program('depthCubes', surfaceVertex(true), depthFragment);
    program('blur', screenVertex, blurFragment);
    program('final', screenVertex, finalFragment);
    for (const kind of 'pnbrqk') upload(kind, pieceMesh(kind));
    const slab = new MeshMaker();
    slab.quad([[-4.62, 0, 4.62], [4.62, 0, 4.62], [4.62, 0, -4.62], [-4.62, 0, -4.62]], [0, 1, 0], [1, 1, 1], [1, 1, 1, 1], 0, 0);
    upload('slab', slab.done());
    upload('cube', new MeshMaker().box(0, -.5, 0, 1, 1, 1, [1, 1, 1]).done());
    cubeBuffer = gl.createBuffer();
    gl.bindVertexArray(meshes.cube.vao); gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuffer); gl.bufferData(gl.ARRAY_BUFFER, cubeData.byteLength, gl.DYNAMIC_DRAW);
    attributes(12, [[4, 3], [5, 3], [6, 2], [7, 4]], 1);
    gl.bindVertexArray(null);
    upload('gear', gearMesh(12, '#b98235', '#e8bd62'));
    upload('gear2', gearMesh(9, '#8d5a32', '#c98d4a'));
    targets.marks = texture(8, 8, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST);
    printLetters();
    const depth = texture(2048, 2048, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    gl.drawBuffers([gl.NONE]);
    targets.shadow = { fbo, tex: depth };
    marksDirty = true;
    if (fine) makeFine();
    programsReady();
    ready = true;
    return true;
  }

  function init(node) {
    canvas = node;
    try { if (!build()) return false; } catch (error) { console.warn('3D view unavailable:', error.message); ready = false; return false; }
    canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); upload('stage', stageMesh(arenaName)); resize(); });
    setArena('dojo');
    addEventListener('resize', resize);
    resize();
    requestAnimationFrame(frame);
    return true;
  }

  // --- Arena life: crowd, drifting motes, moving scenery ---
  function setArena(name) {
    arenaName = name; look = stageLooks[name];
    if (!ready) return;
    upload('stage', stageMesh(name));
    crowd = [];
    const shirts = crowdShirts[name].map(hexColor), skinTones = ['#e8b48a', '#b67c58', '#8a5640', '#f2cda6'].map(hexColor), hair = ['#2a1a26', '#6b3a24', '#1c2740', '#c9a15a', '#8f2f4f'].map(hexColor);
    let i = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let row = 0; row < 3; row++) {
      const count = dx ? 13 : 11;
      for (let k = 0; k < count; k++, i++) {
        if (grain(i, row, 5) < .1) continue;
        const along = (k - (count - 1) / 2) * 1.08 + (grain(i, 1, 1) - .5) * .3, out = 7.65 + row * 1.35;
        crowd.push({ x: dx * out + dz * along, z: dz * out + dx * along, y: -1 + row * .62, yaw: Math.atan2(-dx, -dz), stand: dx ? dx > 0 ? 0 : 1 : dz > 0 ? 2 : 3, row, seat: along, size: .9 + grain(i, 6, 2) * .25, phase: grain(i, 4, 7) * 6.28, team: 'w', prop: '',
          shirt: shirts[i % 4], skin: name === 'void' ? hexColor('#1c0f2b') : skinTones[(i * 7) % 4], hair: name === 'void' ? hexColor('#12081c') : hair[(i * 3) % 5], ghost: name === 'void' });
      }
    }
    pickSides();
    motes = Array.from({ length: 80 }, (_, k) => ({ x: (grain(k, 1, 0) - .5) * 26, y: grain(k, 2, 0) * 10 - 1, z: (grain(k, 3, 0) - .5) * 26, phase: k, speed: .3 + grain(k, 4, 0) * .7 }));
  }

  // Every match the crowd splits at random, from an even house to nearly everyone on one side. Each fan backs a
  // side, brings something to wave, wears something, and has a habit for the quiet moments.
  function pickSides() {
    const lean = .1 + Math.random() * .8, any = list => list[Math.floor(Math.random() * list.length)];
    for (const fan of crowd) { fan.team = Math.random() < lean ? 'w' : 'b'; fan.prop = any(['flag', 'sticks', 'finger', '', '']); fan.wear = any(['glasses', 'beard', 'bun', 'cap', '', '']); fan.habit = any(['eat', 'eat', 'drink', 'drink', 'phone', 'film', 'nap', 'chat', 'dance', '']); fan.sign = false; fan.pace = .5 + Math.random() * .6; }
    // A few fans in the front row of each stand hold up a name.
    for (let stand = 0; stand < 4; stand++) { const seats = crowd.filter(fan => fan.stand === stand && !fan.row).sort((a, b) => a.seat - b.seat), start = 1 + Math.floor(Math.random() * 3); for (let k = start; k < seats.length; k += 3 + Math.floor(Math.random() * 2)) seats[k].sign = true; }
    backers = crowd.filter(fan => fan.team === 'w').length / (crowd.length || 1);
    joy.w = joy.b = gloom.w = gloom.b = 0;
  }
  // One side celebrates while the other despairs.
  function rally(side, power) {
    const other = side === 'w' ? 'b' : 'w', most = options.calm ? .14 : power;
    joy[side] = Math.max(joy[side], most); gloom[other] = Math.max(gloom[other], most); joy[other] *= .2; gloom[side] *= .2;
    if (options.calm || power < 1.1) return;
    // Snacks go flying in the losing seats.
    for (const fan of crowd) if (fan.team === other && Math.random() < .3) for (let i = 0; i < 7; i++) bits.push({ x: fan.x, y: fan.y + 1.2, z: fan.z, vx: (Math.random() - .5) * 3, vy: 4 + Math.random() * 3, vz: (Math.random() - .5) * 3, size: .09, life: 1.5, age: 0, color: i ? [1, .86, .5] : [.85, .1, .1], glow: .1, spin: 6 });
  }

  function moveMotes(dt) {
    const tint = { dojo: ['#ff9db0', '#ffd0c0'], neon: ['#4ffbe0', '#ed6cc7'], clock: ['#ffb040', '#ff7a2e'], void: ['#ffffff', '#ff8fc0'] }[arenaName].map(hexColor);
    motes.forEach((mote, i) => {
      const fall = arenaName === 'dojo' ? -.45 : arenaName === 'void' ? .06 : .55;
      mote.y += fall * mote.speed * dt;
      mote.x += Math.sin(clock * .7 + mote.phase) * dt * .3;
      if (mote.y < -1.4) mote.y = 9.5; if (mote.y > 9.6) mote.y = -1.3;
      const petal = arenaName === 'dojo', size = petal ? .11 : .05;
      cube(mote.x, mote.y, mote.z, size, petal ? .02 : size, size, clock * mote.speed + mote.phase, clock * mote.speed * 1.7, tint[i % 2], petal ? .12 : 1);
    });
  }

  // The lit runs of a word on a sign: letter number, row, first and last dot. Worked out once for each word.
  const signs = new Map();
  function signRuns(word) {
    let runs = signs.get(word); if (runs) return runs;
    runs = []; [...word].forEach((letter, i) => { const bits = glyphs[letter] || ''; for (let row = 0; row < 7; row++) for (let from = 0; from < 5; from++) { if (bits[row * 5 + from] !== '1') continue; let to = from; while (to < 4 && bits[row * 5 + to + 1] === '1') to++; runs.push(i, row, from, to); from = to; } });
    if (signs.size > 40) signs.clear(); signs.set(word, runs); return runs;
  }
  function drawCrowd() {
    const dark = [.01, .008, .02], cream = [1, .93, .8];
    // Now and then a wave runs around the stands.
    const lap = options.calm ? 9 : clock % 40 / 4 * 6.283;
    for (const fan of crowd) {
      const cheer = joy[fan.team], sad = gloom[fan.team] > .12 && cheer < .12, shirt = teamShirts[fan.team];
      // Between big moments the two sides take turns chanting in time.
      const chant = !options.calm && !sad && Math.sin(clock * .5) * (fan.team === 'w' ? 1 : -1) > .45;
      const bounce = cheer > .02 ? Math.abs(Math.sin(clock * 9 + fan.phase)) * .55 * Math.min(1, cheer) : chant ? Math.abs(Math.sin(clock * 5)) * .16 : 0;
      const ripple = Math.max(0, 1 - Math.abs(Math.atan2(fan.x, fan.z) + 3.14 - lap) * 2.4), calmly = cheer < .12 && !chant && !sad && !ripple, busy = calmly && !options.calm ? Math.sin(clock * fan.pace + fan.phase) : 0;
      const s = fan.size, y = fan.y + bounce + ripple * .4, c = Math.cos(fan.yaw), n = Math.sin(fan.yaw);
      const part = (dx, dy, dz, w, h, d, color, glow = 0) => cube(fan.x + dx * c + dz * n, y + dy * s, fan.z - dx * n + dz * c, w * s, h * s, d * s, fan.yaw, 0, color, glow);
      const nap = calmly && fan.habit === 'nap', drop = sad ? -.09 : nap ? -.1 + busy * .03 : calmly && fan.habit === 'phone' ? -.05 : 0, shake = sad ? Math.sin(clock * 7 + fan.phase) * .06 : calmly && fan.habit === 'dance' ? Math.sin(clock * 4 + fan.phase) * .07 : calmly && fan.habit === 'chat' ? Math.sign(busy) * .07 : 0;
      part(0, .26, 0, .56, .52, .38, shirt, .05);
      part(shake, .74 + drop, 0, .44, .42, .42, fan.skin);
      part(shake, .98 + drop, -.02, .5, .16, .48, fan.prop ? shirt : fan.hair);
      const lid = nap ? .03 : .1, gaze = calmly && fan.habit === 'chat' ? Math.sign(busy) * .07 : 0;
      part(shake + gaze - .1, .76 + drop, .22, .08, lid, .03, fan.ghost ? [1, .1, .3] : dark, fan.ghost ? 1 : 0);
      part(shake + gaze + .1, .76 + drop, .22, .08, lid, .03, fan.ghost ? [1, .1, .3] : dark, fan.ghost ? 1 : 0);
      if (!fan.ghost) {
        if (fan.wear === 'glasses') { part(shake, .77 + drop, .235, .4, .03, .02, dark); part(shake - .11, .76 + drop, .23, .15, .13, .02, [.5, .85, 1], .3); part(shake + .11, .76 + drop, .23, .15, .13, .02, [.5, .85, 1], .3); }
        else if (fan.wear === 'beard') part(shake, .6 + drop, .1, .46, .15, .26, fan.hair);
        else if (fan.wear === 'bun') { part(shake, 1.13 + drop, -.08, .22, .18, .22, fan.hair); part(shake, .76 + drop, -.22, .5, .4, .06, fan.hair); }
        else if (fan.wear === 'cap') part(shake, .93 + drop, .28, .4, .05, .2, shirt);
      }
      if (sad) { part(-.29, .82, .06, .14, .4, .16, fan.skin); part(.29, .82, .06, .14, .4, .16, fan.skin); continue; }
      if (fan.sign && names) {
        // Both hands up, holding a board with the name in pixel letters. The board turns to face the camera.
        const word = names[fan.team], cell = Math.min(.085, 2.3 / (word.length * 6 + 1)), wide = (word.length * 6 + 1) * cell, high = 11 * cell, sway = Math.sin(clock * 2 + fan.phase) * .05, base = 1.5 + (cheer > .12 ? .15 : 0);
        for (const hand of [-.36, .36]) { part(hand, .78, .02, .14, .56, .16, fan.skin); part(hand * .8 + sway * .5, 1.22, .04, .05, .5, .05, [.5, .4, .3]); }
        const lean = Math.min(1, camera.pitch * .8), cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw), ca = Math.cos(lean), sa = Math.sin(lean);
        const board = (dx, dy, dz, w, h, d, color, glow) => { const back = dz * ca - dy * sa; cube(fan.x + dx * cy + back * sy, y + base * s + dy * ca + dz * sa, fan.z - dx * sy + back * cy, w, h, d, camera.yaw, -lean, color, glow); };
        board(sway, 0, 0, wide + .16, high + .14, .05, shirt, .1); board(sway, 0, .04, wide, high, .03, [.74, .68, .56], .06);
        const runs = signRuns(word); for (let r = 0; r < runs.length; r += 4) { const i = runs[r], row = runs[r + 1], from = runs[r + 2], to = runs[r + 3]; board(sway - wide / 2 + (i * 6 + 1 + (from + to + 1) / 2) * cell, (3 - row) * cell, .07, (to - from + 1) * cell, cell, .02, dark, 0); }
        continue;
      }
      if (calmly && fan.habit && fan.habit !== 'nap' && fan.habit !== 'chat' && fan.habit !== 'dance' && !fan.ghost) {
        // Eating, drinking, reading a phone or filming the match.
        const lift = busy > .3 ? Math.min(1, (busy - .3) * 3) : 0, near = .2;
        part(-.36, .3, .06, .14, .44, .16, shirt);
        if (fan.habit === 'eat') { part(-.14, .32, .32, .28, .3, .24, [.9, .12, .12]); part(-.14, .33, .445, .09, .3, .01, cream); part(-.14, .5, .32, .24, .1, .2, [1, .88, .5]); const bite = Math.abs(Math.sin(clock * 3 * fan.pace + fan.phase)); part(.22 - bite * .14, .42 + bite * .18, .3, .13, .13, .3, fan.skin); }
        else if (fan.habit === 'drink') { part(.26 - lift * .14, .36 + lift * .22, near, .14, .14, .34, fan.skin); part(.24 - lift * .18, .46 + lift * .2, .36, .17, .26, .17, [.25, .7, 1]); part(.24 - lift * .18, .6 + lift * .2, .36, .19, .03, .19, cream); part(.28 - lift * .18, .68 + lift * .16, .36, .03, .16, .03, [1, .2, .3]); }
        else { const high = fan.habit === 'film' ? .84 : .42; part(.3, high - .06, near, .14, .14, .36, fan.skin); part(.2, high + .02, .4, fan.habit === 'film' ? .34 : .2, fan.habit === 'film' ? .2 : .3, .04, dark); part(.2, high + .03, fan.habit === 'film' ? .38 : .375, .15, .15, .02, [.5, .85, 1], 1); }
        continue;
      }
      const up = cheer > .12 || chant || ripple > .2 ? .42 : 0, wave = Math.sin(clock * (up ? 8 : 2) + fan.phase) * .12;
      part(-.36, .3 + up, 0, .14, .44, .16, up ? fan.skin : shirt); part(.36, .3 + up, 0, .14, .44, .16, up ? fan.skin : shirt);
      if (cheer > .12 && !fan.ghost) part(0, .6, .22, .16, .1, .03, dark);
      if (fan.prop === 'flag') { part(.42 + wave * .5, .95 + up * .6, 0, .05, 1.1, .05, [.5, .4, .3]); part(.42 + wave + .3, 1.32 + up * .6, 0, .56, .36, .05, shirt, .25); }
      else if (fan.prop === 'sticks' && up) { part(-.38 - wave, .92, .05, .1, .5, .1, shirt, .8); part(.38 + wave, .92, .05, .1, .5, .1, shirt, .8); }
      else if (fan.prop === 'finger' && up) { part(.38 + wave, 1.02, .04, .34, .36, .16, shirt, .3); part(.38 + wave, 1.34, .04, .12, .32, .14, shirt, .3); }
    }
  }

  function drawSetPieces() {
    const beat = typeof Sound === 'undefined' ? 0 : Sound.pulse();
    if (arenaName === 'dojo') {
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1, z = (Math.floor(i / 2) - 2.5) * 4.6, sway = Math.sin(clock * .9 + i) * .16, x = side * (10.6 + i % 3 * .4), y = 5.4 + i % 3 * .7;
        cube(x, y + 2.2, z, .05, 3, .05, 0, 0, [.02, .01, .01], 0);
        cube(x + sway, y, z, .95, 1.15, .95, sway, 0, [1, .33, .08], .72 + beat * .28); cube(x + sway, y + .66, z, .7, .16, .7, sway, 0, [.05, .02, .02], 0); cube(x + sway, y - .66, z, .7, .16, .7, sway, 0, [.05, .02, .02], 0);
      }
    } else if (arenaName === 'neon') {
      for (let i = 0; i < 26; i++) for (const s of [-1, 1]) {
        // An equalizer that follows the music.
        const tall = .4 + (Math.sin(clock * 3.1 + i * .9) * .5 + .5) * (1 + beat * 1.6) + energy * 1.6 * Math.abs(Math.sin(clock * 11 + i * 2));
        cube(s * 12.4, -1.5 + tall / 2, (i - 12.5) * .58, .3, tall, .34, 0, 0, i % 2 ? [.08, .95, .75] : [.9, .15, .6], .9);
      }
      for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + clock * .12; cube(Math.cos(a) * 15, 8.6 + Math.sin(clock + i) * .1, Math.sin(a) * 15, .3, .3, 1.7, -a, 0, i % 3 ? [.3, .15, 1] : [1, .2, .7], 1); }
    } else if (arenaName === 'clock') {
      const now = new Date(), minutes = now.getMinutes() + now.getSeconds() / 60;
      for (const s of [-1, 1]) {
        // The wall clocks show the player's real time.
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; cube(Math.sin(a) * 3.4, 6 + Math.cos(a) * 3.4, s * 18.9, i % 3 ? .3 : .55, i % 3 ? .3 : .55, .3, 0, 0, [1, .72, .25], .8); }
        const hand = (angle, length, width) => { for (let k = 0; k < length * 4; k++) cube(-s * Math.sin(angle) * k / 4, 6 + Math.cos(angle) * k / 4, s * 18.8, width, width, .2, 0, 0, [1, .85, .5], .7); };
        hand(minutes * Math.PI / 30, 3, .2); hand((now.getHours() % 12 + minutes / 60) * Math.PI / 6, 2, .3);
      }
      if (Math.random() < .3) for (const [x, z] of [[-12.4, -12], [12.4, -12], [-12.4, 12], [12.4, 12]]) if (Math.random() < .25) bits.push({ x, y: 9.7, z, vx: (Math.random() - .5) * .5, vy: 1.2, vz: (Math.random() - .5) * .5, size: .35, life: 1.6, age: 0, color: [.5, .46, .4], glow: 0, float: true, spin: 1 });
    } else {
      blink = Math.max(0, blink - .02); if (Math.random() < .004) blink = 1;
      for (const s of [-1, 1]) {
        // The House watches the board. Its face changes with the match.
        const color = mood === 'angry' ? [1, .06, .06] : mood === 'happy' ? [.2, 1, .5] : [1, .16, .45];
        const dot = (x, y, lift = 0) => cube(x * .52, 6 + y * .52, s * (16.98 - lift), .47, .47, .12, 0, 0, color, 1);
        const lookX = gaze[0] * .7 * 1, lookY = gaze[1] * s * .5;
        for (const eyeX of [-5, 5]) for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) {
          if (Math.abs(x) + Math.abs(y) > 3 || blink > .5 && y) continue;
          if (mood === 'angry' && y > 1 - (x * Math.sign(-eyeX) + 2) / 3) continue;
          if (mood === 'happy' && y < 0) continue;
          if (blink <= .5 && Math.abs(x - lookX) < .8 && Math.abs(y - lookY) < .8) continue;
          dot(eyeX + x, 2 + y);
        }
        for (let x = -5; x <= 5; x++) dot(x, -4 + (mood === 'happy' ? x * x / 9 : mood === 'angry' ? -x * x / 11 + 1 : Math.sin(clock * 6 + x) * (energy + .15)));
      }
    }
  }

  // --- Pieces and movement ---
  const home = square => [square % 8 - 3.5, (square >> 3) - 3.5];
  // Pieces always face the camera and tip back toward it, so their shape is never seen from above.
  // Their feet stand near the front of the square, which leaves the body centered on it.
  const stand = .24;
  const tilt = () => fine ? 0 : Math.max(0, camera.pitch - .35) * .75;
  // Sculpted pieces hold still while the camera moves. They face the player, with knights turned a little.
  const facing = piece => piece.yaw + (fine ? (camera.mode === 'black' ? Math.PI : 0) + (piece.kind === 'n' ? -.42 : 0) : camera.yaw);
  const sideOf = letter => letter === letter.toUpperCase() ? 'w' : 'b';
  function addPiece(letter, square) {
    const [x, z] = home(square), side = sideOf(letter);
    const piece = { kind: letter.toLowerCase(), side, square, x, z, y: 0, yaw: 0, pitch: 0, roll: 0, size: 1, squash: 0, glow: 0, lift: 0, breath: square * .7 };
    pieces.push(piece);
    return piece;
  }
  function sync(board) {
    sequence++;
    finish();
    pieces = [];
    beams = [];
    board.forEach((letter, square) => { if (letter !== '.') addPiece(letter, square); });
  }
  const pieceAt = square => pieces.find(piece => piece.square === square);

  function tween(length, step) {
    if (!ready || document.hidden) { step(1); return Promise.resolve(); }
    return new Promise(resolve => tweens.push({ length: length / 1000, age: 0, step, resolve }));
  }
  function finish() { const open = tweens; tweens = []; for (const { step, resolve } of open) { step(1); resolve(); } }
  const easeOut = t => 1 - (1 - t) ** 3, easeIn = t => t * t * t, easeBoth = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;

  function impact(x, z, power, color = hexColor(look.glow)) {
    const strength = options.calm ? .35 : 1;
    kick = Math.max(kick, .16 * power * (options.calm ? 0 : 1));
    flash = Math.max(flash, 5 * power * strength); flashAt = [x, 1.1, z]; flashColor = color;
    aberration = options.calm ? 0 : Math.max(aberration, .012 * power);
    waves.push({ x, z, age: 0, power: Math.min(1, power * .7) * strength });
    if (waves.length > 4) waves.shift();
    energy = Math.max(energy, options.calm ? .1 : power);
  }
  function dust(x, z, count, color = [.5, .42, .36]) {
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, s = .6 + Math.random() * 1.2; bits.push({ x: x + Math.cos(a) * .3, y: .05, z: z + Math.sin(a) * .3, vx: Math.cos(a) * s, vy: .5 + Math.random(), vz: Math.sin(a) * s, size: .05 + Math.random() * .05, life: .45, age: 0, color, glow: 0, spin: 4 }); }
  }
  function sparks(x, y, z, count, color, speed = 5) {
    for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, s = speed * (.3 + Math.random()); bits.push({ x, y, z, vx: Math.cos(a) * s, vy: speed * (.2 + Math.random() * .9), vz: Math.sin(a) * s, size: .03 + Math.random() * .05, life: .4 + Math.random() * .5, age: 0, color, glow: 1, spin: 9 }); }
  }
  // Break a piece into its own voxels.
  function shatter(piece, dx, dz, power) {
    pieces = pieces.filter(other => other !== piece);
    const colors = skin[piece.side].map(hexColor), c = Math.cos(facing(piece)), s = Math.sin(facing(piece)), keep = options.calm ? .3 : quality > 1 ? .5 : 1;
    for (const [vx, vy, vz, material] of (fine ? debris : pieceVoxels)[piece.kind]) {
      if (Math.random() > keep) continue;
      const x = vx * c + vz * s, z = -vx * s + vz * c, burst = 1.4 + Math.random() * 2.6 * power;
      bits.push({ x: piece.x + x, y: piece.y + vy, z: piece.z + z, vx: x * 5 * burst + dx * (2 + Math.random() * 5) * power, vy: 1.2 + Math.random() * 4.4 * power + vy, vz: z * 5 * burst + dz * (2 + Math.random() * 5) * power,
        size: (fine ? .075 : voxelUnit) * (.9 + Math.random() * .5), life: 1.5 + Math.random() * 1.6, age: 0, color: colors[material - 1], glow: material === 3 ? .9 : 0, spin: 5 + Math.random() * 8, solid: true });
    }
    if (bits.length > 3200) bits.splice(0, bits.length - 3200);
  }
  // Fire that rolls up and turns to smoke.
  function fireball(x, z, power) {
    if (options.calm) return;
    for (let i = 0; i < 34 * power; i++) { const a = Math.random() * 6.283, far = Math.random() * .9 * power, hot = Math.random(); bits.push({ x: x + Math.cos(a) * far * .3, y: .3 + Math.random() * .4, z: z + Math.sin(a) * far * .3, vx: Math.cos(a) * far * 2.2, vy: 1 + Math.random() * 2.4 * power, vz: Math.sin(a) * far * 2.2, size: .13 + Math.random() * .17, life: .35 + Math.random() * .45, age: 0, color: hot > .6 ? [1, .85, .3] : hot > .25 ? [1, .38, .06] : [.75, .1, .03], glow: 1, spin: 5, float: true }); }
    for (let i = 0; i < 16 * power; i++) { const a = Math.random() * 6.283; bits.push({ x: x + Math.cos(a) * .3, y: .5 + Math.random() * .5, z: z + Math.sin(a) * .3, vx: Math.cos(a) * .7, vy: 1.3 + Math.random() * 1.2, vz: Math.sin(a) * .7, size: .14 + Math.random() * .12, life: .8 + Math.random() * .8, age: 0, color: [.07, .05, .06], glow: 0, spin: 2, float: true }); }
  }
  function say(name, detail) { if (!options.silent && typeof Sound !== 'undefined') Sound.play(name, detail); }

  // Show a move that the rules have already accepted. `before` is the board it was played on.
  async function playMove(before, move, { mate = false, quick = false, duel = null } = {}) {
    const held = dragged?.square === move.from ? dragged : null;
    dragged = null;
    sync(before);
    const mine = sequence, live = () => mine === sequence;
    const piece = pieceAt(move.from);
    if (!piece) return;
    // A dragged piece carries on from where it was let go.
    if (held) { piece.x = held.x; piece.z = held.z; }
    const [tx, tz] = home(move.to), fx = piece.x, fz = piece.z, far = Math.hypot(tx - fx, tz - fz) || 1, dx = (tx - fx) / far, dz = (tz - fz) / far;
    const victim = move.capture === undefined ? null : pieceAt(move.capture), pace = quick ? .45 : 1, kind = piece.kind;
    gaze = [tx / 4, tz / 4];
    // The fight happens as the attacker rears back, then the board finishes the blow.
    const brawl = async () => { if (!duel) return true; await duel(); return live(); };
    piece.square = move.to;
    if (victim) victim.square = -1;
    if (!victim) {
      const high = kind === 'n' ? 1 : move.rook ? .3 : .16, length = (170 + far * 32) * pace;
      await tween(length, t => { const e = easeBoth(t); piece.x = fx + (tx - fx) * e; piece.z = fz + (tz - fz) * e; piece.y = Math.sin(Math.PI * t) * high; piece.pitch = kind === 'n' ? Math.sin(Math.PI * 2 * t) * -.3 : 0; });
      if (!live()) return;
      dust(tx, tz, kind === 'n' || kind === 'r' ? 14 : 7); say('land', kind);
    } else {
      const [vx, vz] = [victim.x, victim.z], heavy = { p: .6, n: .95, b: .85, r: 1.05, q: 1.2, k: 1.1 }[kind] + ({ q: .35, r: .15 }[victim.kind] || 0) + (mate ? .3 : 0);
      const power = quick ? heavy * .6 : heavy, leap = { p: .5, n: 2.4, b: .25, r: .12, q: 1, k: 1.7 }[kind];
      say('windup', kind);
      await tween(150 * pace, t => { const e = easeOut(t); piece.x = fx - dx * .28 * e; piece.z = fz - dz * .28 * e; piece.y = .22 * e; piece.squash = -.12 * e; piece.roll = Math.sin(t * 40) * .03; victim.roll = Math.sin(t * 50) * .05 * t; });
      if (!live() || !await brawl()) return;
      piece.roll = 0;
      const [sx, sz] = [piece.x, piece.z], spin = kind === 'q' ? Math.PI * 4 : kind === 'n' ? Math.PI * 2 : 0, yaw = piece.yaw;
      if (kind === 'b' || kind === 'q') beams.push({ from: [fx, fz], to: [vx, vz], age: 0, color: hexColor(skin[piece.side][2]) });
      await tween((leap > 1 ? 250 : 130) * pace, t => {
        const e = leap > 1 ? easeBoth(t) : easeIn(t);
        piece.x = sx + (tx - sx) * e; piece.z = sz + (tz - sz) * e; piece.y = .22 * (1 - t) + Math.sin(Math.PI * Math.min(1, t * 1.02)) * leap; piece.yaw = yaw + spin * e; piece.squash = -.15 * (1 - t);
        if (kind === 'r' && Math.random() < .7) sparks(piece.x, .08, piece.z, 2, [1, .6, .2], 2.4);
      });
      if (!live()) return;
      piece.yaw = yaw; piece.y = 0;
      shatter(victim, dx, dz, power);
      impact(vx, vz, power); if (!quick) fireball(vx, vz, power); rally(piece.side, power); sparks(vx, .5, vz, options.calm ? 6 : 26, hexColor(skin[piece.side][2]), 5 * power);
      say('smash', power);
      hold = options.calm || quick ? 0 : .05 + power * .045;
      if (!options.calm && !quick && (victim.kind === 'q' || mate)) { slow = .3; slowLeft = .38; }
      await tween(200 * pace, t => { piece.squash = .28 * (1 - easeOut(t)) * Math.cos(t * 9); });
      if (!live()) return;
    }
    if (move.rook) {
      const rook = pieceAt(move.rook[0]), [rx, rz] = home(move.rook[1]), ox = rook.x;
      rook.square = move.rook[1];
      await tween(260 * pace, t => { rook.x = ox + (rx - ox) * easeBoth(t); rook.y = Math.sin(Math.PI * t) * 1.5; });
      if (!live()) return;
      rook.z = rz; impact(rx, rz, .45); dust(rx, rz, 16); say('castle');
    }
    if (move.promotion) {
      if (!victim && !await brawl()) return;
      say('rise');
      await tween(320 * pace, t => { piece.y = t * .9; piece.yaw += .3; piece.glow = t; piece.size = 1 - t * .3; });
      if (!live()) return;
      sparks(piece.x, 1, piece.z, 40, hexColor(skin[piece.side][2]), 5);
      Object.assign(piece, { kind: move.promotion, size: 1, yaw: 0 });
      await tween(260 * pace, t => { piece.y = 4 * (1 - easeIn(t)); piece.glow = 1 - t; });
      if (!live()) return;
      impact(piece.x, piece.z, 1); dust(piece.x, piece.z, 20); say('smash', 1);
    }
    Object.assign(piece, { x: tx, z: tz, y: 0, pitch: 0, roll: 0, squash: 0, glow: 0 });
  }

  // The losing king cracks, then bursts while the camera circles it.
  async function finisher(square, winner) {
    const king = pieceAt(square);
    if (!king || !ready) return;
    const mine = sequence;
    setCamera('finish', square);
    say('tension');
    await tween(options.calm ? 500 : 1300, t => { king.roll = Math.sin(t * 70) * .05 * t; king.y = t * t * .35; king.glow = t * t * .85; if (Math.random() < .3 * t) sparks(king.x, .8, king.z, 2, hexColor(skin[king.side][2]), 2); });
    if (mine !== sequence) return;
    shatter(king, 0, 0, 1.9);
    fireball(king.x, king.z, 2.2); impact(king.x, king.z, 1.9, hexColor(skin[winner][2])); sparks(king.x, .8, king.z, options.calm ? 20 : 120, hexColor(skin[winner][2]), 8);
    say('smash', 2);
    if (!options.calm) { slow = .22; slowLeft = 1; }
    energy = 3; rally(winner, 3);
    await tween(options.calm ? 400 : 800, () => {});
    if (mine !== sequence) return;
    confetti(winner);
    for (const piece of pieces) if (piece.side === winner) { const start = Math.random() * .3; tween(1500, t => { piece.y = Math.abs(Math.sin(Math.max(0, t - start) * 12)) * .4 * (1 - t); }); }
    await tween(1300, () => {});
  }
  function confetti(side) {
    if (options.calm) return;
    const colors = [...skin[side].slice(0, 3), look.glow].map(hexColor);
    for (let i = 0; i < 420; i++) bits.push({ x: (Math.random() - .5) * 12, y: 5 + Math.random() * 5, z: (Math.random() - .5) * 12, vx: (Math.random() - .5) * 2, vy: Math.random() * 2, vz: (Math.random() - .5) * 2, size: .1, flat: true, life: 4 + Math.random() * 2, age: 0, color: colors[i % 4], glow: .35, spin: 6, drift: true });
  }

  // --- Camera ---
  const lens = .62;
  function basis(yaw, pitch, dist, x, y, z) { return [x + Math.sin(yaw) * Math.cos(pitch) * dist, y + Math.sin(pitch) * dist, z + Math.cos(yaw) * Math.cos(pitch) * dist]; }
  const goal = { ...camera };
  // Find the closest distance that keeps the whole board, and the pieces standing on it, inside the free area.
  function fit(yaw, pitch) {
    const width = canvas.clientWidth || 1, height = canvas.clientHeight || 1, aspect = width / height;
    const free = { l: insets.left / width * 2 - 1, r: 1 - insets.right / width * 2, t: 1 - insets.top / height * 2, b: insets.bottom / height * 2 - 1 };
    const corners = [];
    for (const x of [-4.55, 4.55]) for (const z of [-4.55, 4.55]) corners.push([x, 0, z], [x * .86, 1.45, z * .86]);
    let low = 6, high = 60, box;
    const measure = dist => {
      const m = multiply(perspective(lens, aspect, .5, 120, 0, 0), lookAt(basis(yaw, pitch, dist, 0, 0, 0), [0, 0, 0]));
      const seen = corners.map(corner => { const p = apply4(m, corner); return [p[0] / p[3], p[1] / p[3]]; });
      const xs = seen.map(p => p[0]), ys = seen.map(p => p[1]);
      return { l: Math.min(...xs), r: Math.max(...xs), b: Math.min(...ys), t: Math.max(...ys) };
    };
    for (let i = 0; i < 24; i++) { const mid = (low + high) / 2; box = measure(mid); if (box.r - box.l > free.r - free.l || box.t - box.b > free.t - free.b) low = mid; else high = mid; }
    box = measure(high);
    return { dist: high, sx: (free.l + free.r - box.l - box.r) / 2, sy: (free.t + free.b - box.t - box.b) / 2 };
  }
  function aim(snap) {
    if (!canvas) return;
    if (camera.mode === 'title') Object.assign(goal, { pitch: canvas.clientWidth < canvas.clientHeight ? .72 : .42, dist: canvas.clientWidth < canvas.clientHeight ? 19 : 15.5, x: 0, y: .6, z: 0, sx: canvas.clientWidth > 900 ? .3 : 0, sy: canvas.clientWidth > 900 ? 0 : .28 });
    else if (camera.mode === 'finish') { const [x, z] = home(camera.square); Object.assign(goal, { pitch: .42, dist: 6.4, x, y: .7, z, sx: 0, sy: 0 }); }
    else {
      const tall = canvas.clientHeight > canvas.clientWidth, yaw = camera.mode === 'black' ? Math.PI : 0, pitch = fine ? tall ? 1.02 : .9 : tall ? 1.12 : 1;
      Object.assign(goal, { yaw, pitch, x: 0, y: 0, z: 0, ...fit(yaw, pitch) });
      if (fine) goal.dist *= 1.04;
    }
    if (snap) for (const key of ['pitch', 'dist', 'x', 'y', 'z', 'sx', 'sy', ...(camera.mode === 'title' || camera.mode === 'finish' ? [] : ['yaw'])]) camera[key] = goal[key];
  }
  function setCamera(mode, square = 0, snap = false) { camera.mode = mode; camera.square = square; aim(snap); }
  function moveCamera(dt) {
    const ease = 1 - Math.exp(-dt * (camera.mode === 'finish' ? 3 : 4.2));
    if (camera.mode === 'title') camera.yaw += dt * .13;
    else if (camera.mode === 'finish') camera.yaw += dt * .6;
    else camera.yaw += Math.atan2(Math.sin(goal.yaw - camera.yaw), Math.cos(goal.yaw - camera.yaw)) * ease;
    for (const key of ['pitch', 'dist', 'x', 'y', 'z', 'sx', 'sy']) camera[key] += (goal[key] - camera[key]) * ease;
    const calm = options.calm || camera.mode === 'title' || camera.mode === 'finish', drift = calm ? 0 : fine ? Math.sin(clock * .3) * .03 + leanX * .07 : Math.sin(clock * .25) * .012;
    leanX += (wantX - leanX) * ease;
    const shake = kick * 1.2, jolt = () => (Math.random() - .5) * shake;
    eye = basis(camera.yaw + drift, camera.pitch, camera.dist, camera.x + jolt(), camera.y + jolt(), camera.z + jolt());
    const target = [camera.x + jolt(), camera.y + jolt(), camera.z + jolt()];
    view = multiply(perspective(lens, canvas.clientWidth / canvas.clientHeight, .5, 120, camera.sx, camera.sy), lookAt(eye, target));
    inverse = invert(view);
  }

  // Page position of a point above a square, for floating score text.
  function project(square, up = .8) {
    if (!view) return null;
    const [x, z] = home(square), p = apply4(view, [x, up, z]);
    return [(p[0] / p[3] * .5 + .5) * canvas.clientWidth, (.5 - p[1] / p[3] * .5) * canvas.clientHeight];
  }
  // What a page position points at: the square on the board, and the square of any piece in front of it.
  function pick(px, py) {
    if (!inverse) return { square: -1, piece: -1, high: 0 };
    const nx = px / canvas.clientWidth * 2 - 1, ny = 1 - py / canvas.clientHeight * 2;
    const [a, b] = [-1, 1].map(depth => { const p = apply4(inverse, [nx, ny, depth]); return p.slice(0, 3).map(v => v / p[3]); });
    const d = unit(minus(b, a)), at = height => { const t = (height - a[1]) / d[1]; return [a[0] + d[0] * t, a[2] + d[2] * t]; };
    const [x, z] = at(0), column = Math.floor(x + 4), row = Math.floor(z + 4);
    const square = column >= 0 && column < 8 && row >= 0 && row < 8 ? row * 8 + column : -1;
    const lean = tilt(), back = Math.tan(lean), sx = Math.sin(camera.yaw), sz = Math.cos(camera.yaw);
    for (let height = fine ? 1.6 : 1.1; height > 0; height -= .05) {
      // Follow the tipped-back body: higher points sit farther from the camera.
      const [px, pz] = at(height), shift = back * height - stand, hx = px + sx * shift, hz = pz + sz * shift;
      const found = pieces.find(piece => piece.square >= 0 && (fine ? height <= Sculpt.heights[piece.kind] && Math.hypot(piece.x - px, piece.z - pz) < (height > .3 ? height > .8 ? .15 : .2 : .36) : height <= (pieceArt[piece.kind].length + 1) * voxelUnit * Math.cos(lean) && Math.hypot(piece.x - hx, piece.z - hz) < (height > .3 ? .34 : .42)));
      if (found) return { square, piece: found.square, high: height };
    }
    return { square, piece: -1, high: 0 };
  }

  // --- Drawing ---
  function setMarks({ last: moved, selected = -1, targets: moves = [], hint, check = -1, forked = [], cursor: keyboard = -1 } = {}) {
    marks.fill(0);
    if (moved) { marks[moved.from * 4] = 255; marks[moved.to * 4] = 255; }
    for (const { to, capture } of moves) marks[to * 4 + 1] = capture === undefined ? 128 : 255;
    for (const square of forked) marks[square * 4 + 2] = 64;
    if (hint) { marks[hint.from * 4 + 2] = 128; marks[hint.to * 4 + 2] = 128; }
    if (selected >= 0) marks[selected * 4 + 2] = 255;
    if (check >= 0) marks[check * 4 + 3] = 255;
    marksDirty = true; cursor = keyboard;
    for (const piece of pieces) piece.lifted = piece.square === selected;
  }
  // A color as three numbers. The list is kept and shared, so it must only be read.
  const kept = new Map();
  function paintOf(hex) { let color = kept.get(hex); if (!color) kept.set(hex, color = hexColor(hex)); return color; }
  const palettes = new Map();
  function paletteOf(set) { let list = palettes.get(set); if (!list) palettes.set(set, list = set.flatMap(hexColor)); return list; }
  function common(p, V, L, flip = 1) {
    gl.useProgram(p.handle);
    gl.uniformMatrix4fv(p.u.V, false, V); gl.uniformMatrix4fv(p.u.L, false, L); gl.uniform1f(p.u.flip, flip);
    if (!p.u.eye) return;
    gl.uniform3fv(p.u.eye, eye); gl.uniform3fv(p.u.sunDir, sunDirection);
    for (const [name, color] of [['sun', look.sun], ['ambient', look.ambient], ['ground', look.ground], ['rim', look.rim], ['fog', look.fog]]) gl.uniform3fv(p.u[name], paintOf(color));
    gl.uniform4f(p.u.flash, ...flashAt, flash); gl.uniform3fv(p.u.flashC, flashColor); gl.uniform1f(p.u.fogFar, 46); gl.uniform1f(p.u.fogNear, Math.min(38, Math.max(17, camera.dist + 4)));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, targets.shadow.tex); gl.uniform1i(p.u.shadow, 0);
    if (p.u.tint) gl.uniform4f(p.u.tint, 0, 0, 0, 0);
    if (p.u.gloss) gl.uniform1f(p.u.gloss, 0);
  }
  function drawMesh(name) { gl.bindVertexArray(meshes[name].vao); gl.drawElements(gl.TRIANGLES, meshes[name].count, gl.UNSIGNED_INT, 0); }
  function drawPieces(p) {
    let palette = '';
    const upright = Math.min(1, tilt() / .45);
    if (p.u.gloss) gl.uniform1f(p.u.gloss, fine ? 1 : 0);
    for (const piece of pieces) {
      if (p.u.pal && palette !== piece.side) { gl.uniform3fv(p.u.pal, paletteOf(skin[piece.side])); palette = piece.side; }
      if (p.u.tint) gl.uniform4f(p.u.tint, 1, .93, .72, Math.min(.9, piece.glow + (piece.square === hover ? .07 : 0)));
      const s = piece.size, wide = s * (1 + piece.squash * .6);
      gl.uniformMatrix4fv(p.u.M, false, model(piece.x + Math.sin(camera.yaw) * stand * upright, piece.y + piece.lift, piece.z + Math.cos(camera.yaw) * stand * upright, facing(piece), piece.pitch - tilt(), piece.roll, wide, s * (1 - piece.squash), wide));
      drawMesh((fine ? 'fine-' : '') + piece.kind);
    }
    if (p.u.gloss) gl.uniform1f(p.u.gloss, 0);
  }
  function drawCubes(count) { gl.bindVertexArray(meshes.cube.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes.cube.count, gl.UNSIGNED_INT, 0, count); }
  function drawGears(p) {
    if (arenaName !== 'clock') return;
    if (p.u.tint) gl.uniform4f(p.u.tint, 0, 0, 0, 0);
    for (const s of [-1, 1]) {
      [[-9, 7, 19.6, 3.6, 1, 'gear'], [-13.9, 3.6, 19.4, 2.5, -1.35, 'gear2'], [9.5, 6, 19.6, 3.9, -1, 'gear'], [14.6, 9.4, 19.3, 2.6, 1.4, 'gear2'], [5.4, 10.4, 19.3, 2, 1.8, 'gear2']].forEach(([x, y, z, size, rate, name]) => {
        gl.uniformMatrix4fv(p.u.M, false, model(x, y, s * z, 0, 0, clock * .35 * rate * (1 + energy), size)); drawMesh(name);
      });
      for (const z of [-7, 7]) { gl.uniformMatrix4fv(p.u.M, false, model(s * 19.4, 5, z, Math.PI / 2, 0, clock * .4 * s, 3.8)); drawMesh('gear'); }
    }
  }
  const identity = model(0, 0, 0);
  // The sun moves behind whoever is looking, so the near side of the pieces is always lit.
  let sunDirection, sunView;
  function placeSun(yaw) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    sunDirection = unit([-.5 * c + .42 * s, 1, .5 * s + .42 * c]);
    const r = 7.6, o = new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -1 / 20, 0, 0, 0, -1, 1]);
    sunView = multiply(o, lookAt(sunDirection.map(v => v * 18), [0, 0, 0]));
  }
  placeSun(0);
  let teamShirts = { w: hexColor(skin.w[1]), b: hexColor(skin.b[1]) };

  function paint() {
    cubeCount = 0;
    for (const bit of bits) {
      const fade = Math.min(1, (bit.life - bit.age) * 3), s = bit.size * fade * (bit.float ? 1 + bit.age * 2 : 1);
      cube(bit.x, bit.y, bit.z, s, bit.flat ? s * .15 : s, s, bit.age * bit.spin, bit.age * bit.spin * .7, bit.color, bit.glow * fade);
    }
    for (const beam of beams) {
      const [fx, fz] = beam.from, [tx, tz] = beam.to, length = Math.hypot(tx - fx, tz - fz), wide = .16 * (1 - beam.age / .3);
      cube((fx + tx) / 2, .55, (fz + tz) / 2, wide, wide, length, Math.atan2(tx - fx, tz - fz), 0, beam.color, 1);
    }
    const active = cubeCount;
    moveMotes(frameTime);
    drawCrowd(); drawSetPieces();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeBuffer); gl.bufferSubData(gl.ARRAY_BUFFER, 0, cubeData, 0, cubeCount * 12);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);

    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.shadow.fbo); gl.viewport(0, 0, 2048, 2048); gl.clear(gl.DEPTH_BUFFER_BIT);
    common(programs.depth, sunView, sunView); drawPieces(programs.depth);
    common(programs.depthCubes, sunView, sunView); drawCubes(active);

    const mirrored = options.reflect && quality < 2, { width, height } = canvas, sky = paintOf(look.sky);
    if (mirrored) {
      const mirror = targets.mirror;
      gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.fbo); gl.viewport(0, 0, mirror.width, mirror.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.frontFace(gl.CW);
      common(programs.solid, view, sunView, -1); drawPieces(programs.solid);
      common(programs.cubes, view, sunView, -1); drawCubes(active);
      gl.frontFace(gl.CCW);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, targets.multi.fbo); gl.viewport(0, 0, width, height); gl.clearColor(...sky, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const board = programs.board;
    common(board, view, sunView);
    gl.uniformMatrix4fv(board.u.M, false, identity);
    if (marksDirty) { gl.bindTexture(gl.TEXTURE_2D, targets.marks); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, marks); marksDirty = false; gl.bindTexture(gl.TEXTURE_2D, targets.shadow.tex); }
    [['marks', targets.marks], ['letters', targets.letters], ['mirror', targets.mirror.tex]].forEach(([name, tex], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(board.u[name], i + 1); });
    for (const name of ['light', 'dark', 'frame', 'glow']) gl.uniform3fv(board.u[name], paintOf(look[name]));
    gl.uniform2f(board.u.view, width, height); gl.uniform1f(board.u.time, clock); gl.uniform1f(board.u.reflect_, mirrored ? 1 : 0); gl.uniform1f(board.u.polish, fine ? 1 : 0);
    const pointed = cursor >= 0 ? cursor : hover;
    gl.uniform2f(board.u.point, pointed >= 0 ? pointed % 8 : -9, pointed >= 0 ? pointed >> 3 : -9);
    gl.uniform4fv(board.u.wave, [0, 1, 2, 3].flatMap(i => waves[i] ? [waves[i].x, waves[i].z, waves[i].age, waves[i].power * Math.max(0, 1 - waves[i].age / .7)] : [0, 0, 0, 0]));
    drawMesh('slab');
    common(programs.solid, view, sunView);
    drawPieces(programs.solid);
    gl.uniform4f(programs.solid.u.tint, 0, 0, 0, 0); gl.uniformMatrix4fv(programs.solid.u.M, false, identity); drawMesh('stage'); drawGears(programs.solid);
    common(programs.cubes, view, sunView); drawCubes(cubeCount);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, targets.multi.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, targets.main.fbo);
    gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
    const blur = programs.blur;
    gl.useProgram(blur.handle); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(blur.u.a, 0);
    for (const [from, to, x, y, first] of [['main', 'b1', 1, 0, 1], ['b1', 'b2', 0, 1, 0], ['b2', 'c1', 1, 0, 0], ['c1', 'c2', 0, 1, 0], ...(fine ? [['main', 'd1', 1, 0, 0], ['d1', 'd2', 0, 1, 0]] : [])]) {
      const target = targets[to];
      gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo); gl.viewport(0, 0, target.width, target.height); gl.bindTexture(gl.TEXTURE_2D, targets[from].tex);
      gl.uniform2f(blur.u.step_, x * 1.3 / target.width, y * 1.3 / target.height); gl.uniform1f(blur.u.pick, first); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const end = programs.final;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, width, height); gl.useProgram(end.handle);
    [['a', 'main'], ['b', 'b2'], ['b2', 'c2'], ['d', 'd2']].forEach(([name, target], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, targets[target].tex); gl.uniform1i(end.u[name], i); });
    gl.uniform1f(end.u.bloom, look.bloom); gl.uniform1f(end.u.split, aberration); gl.uniform1f(end.u.scan, options.scan ? 1 : 0); gl.uniform1f(end.u.time, clock % 10); gl.uniform1f(end.u.polish, fine ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    drawn++;
  }

  let frameTime = 0;
  // True while something that fills the screen is open over the board.
  const covered = () => Boolean(document.querySelector('.clash[open],.fight[open],#story[open],#brain[open]'));
  function frame(now) {
    requestAnimationFrame(frame);
    if (!ready || lost || !targets.main || document.body.classList.contains('flat') || covered()) { finish(); last = now; return; }
    idle += now - last;
    // Resting scenes run at half speed to save a phone's battery.
    const resting = !tweens.length && !bits.length && energy < .02 && kick < .002;
    if (resting && now - last < 30) { idle -= now - last; return; }
    const real = Math.min(.05, (now - last) / 1000);
    if (!resting && now - last < 400) { countedFrames++; if (now - last > 27) slowFrames++; if (countedFrames > 90) { if (slowFrames > 45 && quality < 3) { quality++; resize(); } countedFrames = slowFrames = 0; } }
    last = now;
    if (hold > 0) { hold -= real; frameTime = 0; } else frameTime = real * slow;
    if (slowLeft > 0 && (slowLeft -= real) <= 0) slow = 1;
    clock += frameTime;
    const playing = tweens;
    tweens = [];
    for (const item of playing) { item.age += frameTime; const t = Math.min(1, item.age / item.length); item.step(t); if (t < 1) tweens.push(item); else item.resolve(); }
    for (const bit of bits) {
      bit.age += frameTime;
      if (!bit.float) bit.vy -= (bit.drift ? 2.2 : 13) * frameTime;
      if (bit.drift) { bit.vy = Math.max(-1.3, bit.vy); bit.vx += Math.sin(clock * 3 + bit.spin * 9 + bit.life * 9) * frameTime * 2; }
      bit.x += bit.vx * frameTime; bit.y += bit.vy * frameTime; bit.z += bit.vz * frameTime;
      const floor = Math.max(Math.abs(bit.x), Math.abs(bit.z)) < 4.62 ? .04 : Math.max(Math.abs(bit.x), Math.abs(bit.z)) < 6 ? -.68 : -1.45;
      if (bit.y < floor && bit.vy < 0 && bit.y > floor - .6) { bit.y = floor; bit.vy *= -.36; bit.vx *= .62; bit.vz *= .62; bit.spin *= .5; }
    }
    bits = bits.filter(bit => bit.age < bit.life);
    beams.forEach(beam => { beam.age += frameTime; }); beams = beams.filter(beam => beam.age < .3);
    waves.forEach(wave => { wave.age += frameTime; }); waves = waves.filter(wave => wave.age < .7);
    kick *= Math.exp(-real * 9); flash *= Math.exp(-frameTime * 9); aberration *= Math.exp(-real * 9); energy *= Math.exp(-real * .9);
    for (const side of ['w', 'b']) { joy[side] *= Math.exp(-real * .75); gloom[side] *= Math.exp(-real * .75); }
    for (const piece of pieces) { const want = piece.lifted ? .3 + Math.sin(clock * 5) * .05 : piece.square === hover ? .06 : 0; piece.lift += (want - piece.lift) * Math.min(1, real * 16); }
    moveCamera(real);
    placeSun(camera.yaw);
    paint();
  }

  return {
    init, covered, sync, playMove, finisher, setArena, setCamera, setMarks, project, pick, resize, confetti,
    get ready() { return ready && !lost; },
    setSkin(name) { skin = skins[name] || skins.classic; teamShirts = { w: hexColor(skin.w[1]), b: hexColor(skin.b[1]) }; },
    rally,
    setNames(value) { names = value; },
    // How much of the crowd backs a side, from 0 to 1.
    backing: side => side === 'w' ? backers : 1 - backers,
    // Page position above a random fan of one side.
    fanSpot(side) {
      const fans = crowd.filter(fan => fan.team === side), fan = fans[Math.floor(Math.random() * fans.length)];
      if (!fan || !view) return null;
      const p = apply4(view, [fan.x, fan.y + 1.3, fan.z]);
      return p[3] > 0 ? [(p[0] / p[3] * .5 + .5) * canvas.clientWidth, (.5 - p[1] / p[3] * .5) * canvas.clientHeight] : null;
    },
    setOptions(next) { Object.assign(options, next); if (next.fine !== undefined && next.fine !== fine) { fine = next.fine; if (fine && ready) makeFine(); aim(true); } },
    // The deluxe camera leans a little toward the mouse.
    leanTo(x) { wantX = Math.max(-1, Math.min(1, x)); },
    setInsets(next) { Object.assign(insets, next); aim(false); },
    setHover(square) { hover = square; },
    setMood(next) { mood = next; },
    cheer(amount) { energy = Math.max(energy, options.calm ? .1 : amount); },
    burst(square) { const [x, z] = home(square); impact(x, z, .7); sparks(x, .6, z, 24, hexColor(look.glow), 4); },
    drag(square, px, py) { const piece = pieceAt(square), hit = pick(px, py); if (piece && inverse) { const nx = px / canvas.clientWidth * 2 - 1, ny = 1 - py / canvas.clientHeight * 2, [a, b] = [-1, 1].map(depth => { const p = apply4(inverse, [nx, ny, depth]); return p.slice(0, 3).map(v => v / p[3]); }), t = -a[1] / (b[1] - a[1]); piece.x = Math.max(-4.4, Math.min(4.4, a[0] + (b[0] - a[0]) * t)); piece.z = Math.max(-4.4, Math.min(4.4, a[2] + (b[2] - a[2]) * t)); dragged = { square, x: piece.x, z: piece.z }; } return hit.square; },
    drop(square) { dragged = null; const piece = pieceAt(square); if (piece) [piece.x, piece.z] = home(square); },
    stats: () => ({ frames: drawn, quality, pieces: pieces.length, bits: bits.length, cubes: cubeCount, size: [canvas.width, canvas.height] })
  };
})();
