// Soap film. The colours are worked out the way a film of soap gets them: light from its front and its back, a little out of step, at each thickness
// (1.33 = the bending of light in soapy water). The drone's voices are waves in its thickness, as far apart as their pitches and as deep as each one is loud
// now (measured), so close voices beat in the picture as they do in the sound; noise roughens it, a note is a drop. With no sound it thins to black.
(function start() {
  "use strict"; if (document.readyState === "loading") return document.addEventListener("DOMContentLoaded", start);   // the generator is made when the page has loaded
  var VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}", NV = 8, ND = 10;
  var FS = "precision highp float;uniform vec2 R;uniform float T,N,B,G;uniform vec4 V[" + NV + "];uniform vec4 D[" + ND + "];" +
    "float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}" +
    "vec3 film(float d){vec3 l=vec3(650.,532.,450.);vec3 ph=3.14159*2.*1.33*d/l;vec3 c=sin(ph);c*=c;return c;}" +
    "void main(){vec2 u=(gl_FragCoord.xy-.5*R)/min(R.x,R.y);float a=B*.8;vec2 q=u+.10*vec2(n(u*1.7+vec2(0.,T*.021)),n(u*1.7+vec2(5.2,-T*.017)))*2.;" +
    "float s=0.;for(int i=0;i<" + NV + ";i++){vec4 v=V[i];if(v.w<=0.)continue;vec2 k=vec2(cos(v.x),sin(v.x));float r=dot(q,k)+.22*sin(dot(q,vec2(-k.y,k.x))*2.1+v.x*3.);s+=v.w*(sin(r*v.y+v.z)+.12*sin(r*v.y*2.02-v.z*1.7));}" +
    "float e=0.,g=0.;for(int i=0;i<" + ND + ";i++){vec4 d=D[i];if(d.w<=0.)continue;float r=length(u-d.xy),c=d.z*.11;float w=.05+d.z*.018;float x=(r-c)/w;e+=d.w*exp(-x*x)*sin((r-c)*46.);g+=d.w*exp(-r*r*26.)*exp(-d.z*.5);}" +
    "s=s/(.55+abs(s));float ro=(n(u*9.+T*.11)-.5)*.6+(n(u*23.-T*.17)-.5)*.4;" +
    "float th=G*(330.-120.*u.y+s*(150.+90.*B))+N*ro*150.*G+e*110.+g*170.;th=max(th,0.);vec3 c=film(th);float lum=dot(c,vec3(.3,.55,.15));c=mix(vec3(lum),c,.72);" +
    "float thin=smoothstep(0.,120.,th);c*=thin;c=pow(c,vec3(1.2));float vg=1.-.55*dot(u,u);c*=.66*vg*(.35+.65*smoothstep(0.,.25,G));c+=vec3(.9,.8,.6)*g*.12;gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)/255.,1.);}";
  AmbStage.add({ id: "soap-film", title: "Soap film", button: "Watch the soap film", say: "The drone as colours that beat and swim; each note is a drop", fps: 30, dpr: 1, gl: true, build: function (s) {
    var gl = s.cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }), U = {}, ph = {}, amp = {}, T = 0, N = 0, B = 0, G = 0, most = 820, slow = 0, dead = !gl; s.last(); s.gl = gl;
    function make() { var p = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var h = gl.createShader(x[0]); gl.shaderSource(h, x[1]); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }); gl.linkProgram(p); gl.useProgram(p); var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, "p"); gl.linkProgram(p); gl.useProgram(p); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); ["R", "T", "N", "B", "G", "V", "D"].forEach(function (k) { U[k] = gl.getUniformLocation(p, k); }); }
    if (gl) { make(); s.cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); dead = true; }); s.cv.addEventListener("webglcontextrestored", function () { dead = false; make(); size(); }); }
    else { var m = s.el("p", "", "This browser cannot draw this picture (it needs WebGL)."); m.style.cssText = "position:absolute;inset:40% 10% auto;color:#ddd;text-align:center"; s.box.appendChild(m); }
    function size() { var f = Math.min(1, most / Math.max(s.W, s.H)); s.cv.width = Math.max(2, Math.round(s.W * f)); s.cv.height = Math.max(2, Math.round(s.H * f)); if (gl) gl.viewport(0, 0, s.cv.width, s.cv.height); }
    function drop(n) { var a = n.i * 2.4 + n.m * .7, q = Math.max(0, Math.min(1, (n.m - 45) / 45)), asp = s.W / s.H, hx = Math.max(1, asp) / 2, hy = Math.max(1, 1 / asp) / 2; return [Math.sin(a) * hx * .78, (q - .5) * 2 * hy * .74]; }
    var vs = new Float32Array(NV * 4), ds = new Float32Array(ND * 4);
    return { resize: size, draw: function (s, dt) {
      if (dead) return; if (dt > .12 && !s.calm) { if (++slow > 20 && most > 360) { most = Math.round(most * .75); slow = 0; size(); } } else slow = Math.max(0, slow - .5);   // a slow machine gets a coarser picture, not a jerky one
      if (!s.calm) T += dt; var L = s.level, r = s.run, i; G += (Math.min(1, Math.sqrt(L.master * 11)) - G) * Math.min(1, dt / (L.master * 11 > G * G ? 1.2 : 3)); N += (Math.min(1, Math.pow(L.noise * 5, .7)) - N) * Math.min(1, dt / .6); B += (Math.min(1, L.drone * 12) - B) * Math.min(1, dt / .2);
      vs.fill(0); var dr = r ? r.drone().slice() : [], base = dr.reduce(function (a, d) { return Math.min(a, d.hz); }, 1e5), up = L.drone > 2e-5 ? 1 : 0;
      dr.sort(function (a, b) { return b.lvl - a.lvl; }).slice(0, NV).forEach(function (d, j) { var k = "v" + j, a = up * s.band(d.hz) * 6; a = a / (1 + a); amp[k] = (amp[k] || 0) + (a - (amp[k] || 0)) * Math.min(1, dt / .12);
        ph[k] = (ph[k] || j) + (s.calm ? 0 : dt * (.10 + .05 * j + .16 * Math.abs(d.hz / base - Math.round(d.hz / base)))); vs.set([.75 + ((j * .618) % 1 - .5) * 1.25, 5.2 * d.hz / base * (1 + j * .013), ph[k], amp[k] / Math.sqrt(Math.max(1, Math.min(NV, dr.length)))], j * 4); });
      ds.fill(0); var A = AmbStage.notes, c = 0; for (i = A.length - 1; i >= 0 && c < ND; i--) { var n = A[i], age = s.now - n.t; if (age < 0) continue; if (age > 11) break; var p = drop(n); ds.set([p[0], p[1], s.calm ? .4 : age, Math.max(.0001, (.35 + .65 * n.v) * Math.min(1, age / .15) * Math.pow(1 - age / 11, 1.6))], c++ * 4); }
      s.seen = { G: G, N: N, B: B, drops: c, amp: Object.assign({}, amp) };
      gl.uniform2f(U.R, s.cv.width, s.cv.height); gl.uniform1f(U.T, T); gl.uniform1f(U.N, N); gl.uniform1f(U.B, B); gl.uniform1f(U.G, G); gl.uniform4fv(U.V, vs); gl.uniform4fv(U.D, ds); gl.drawArrays(gl.TRIANGLES, 0, 3); } }; } });
})();
