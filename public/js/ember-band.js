/* Ember band: the footer's red ember (WebGL) inside a content panel. One canvas at a time:
   it exists only while the band is on screen, 30 fps on phones, paused when the tab is hidden.
   No WebGL or save-data: the CSS red gradient on the band stays. */
(function () {
  var bands = [].slice.call(document.querySelectorAll('[data-ember-band]'));
  if (!bands.length || (navigator.connection && navigator.connection.saveData)) return;
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
      var FS = 'precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;'
        + 'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}'
        + 'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}'
        + 'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return s;}'
        + 'void main(){float asp=r.x/r.y;vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(asp,1.)*2.4;'
        + 'vec2 q=vec2(fbm(p+vec2(0.,-t*.2)),fbm(p+vec2(3.1,-t*.27)));float f=fbm(p+vec2(q.x-.5,q.y*1.4-t*.4)*1.5);'
        + 'float heat=smoothstep(0.,1.,f*1.3+uv.y*.55-.3);heat+=.3*exp(-length((uv-m)*vec2(asp,1.))*3.2);'
        + 'vec3 c=mix(vec3(.42,.07,.05),vec3(.62,.11,.07),smoothstep(.1,.4,heat));c=mix(c,vec3(.753,.157,.094),smoothstep(.25,.6,heat));c=mix(c,vec3(.90,.27,.18),smoothstep(.86,1.05,heat));'
        + 'float sp=0.;for(int i=0;i<3;i++){vec2 g=uv*vec2(asp,1.)*(14.+float(i)*9.);g.y-=t*(.6+float(i)*.3);vec2 id=floor(g);vec2 fr=fract(g)-.5;float k=h(id+float(i)*7.);vec2 o=(vec2(h(id+1.3),h(id+2.7))-.5)*.6;sp+=step(.82,k)*smoothstep(.12,.0,length(fr-o))*(.5+.5*sin(t*3.+k*30.));}'
        + 'c+=vec3(1.,.55,.4)*sp*.7;c*=mix(.66,1.,smoothstep(.05,1.,uv.y));c*=1.-.14*pow(length(uv-vec2(.5,.55)),2.);c+=(h(gl_FragCoord.xy+t)-.5)*.025;gl_FragColor=vec4(c,1.);}';
  var small = window.matchMedia('(max-width: 899px)').matches, cur = null, cv, gl, U, raf = 0, t0 = 0, tick = 0, broken = false;
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  function kill() { stop(); if (cv && cv.parentNode) cv.parentNode.removeChild(cv); cv = gl = null; cur = null; }
  function mount(el) {
    try {
      cv = document.createElement('canvas'); cv.className = 'eb-cv'; cv.setAttribute('aria-hidden', 'true');
      gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl) throw 0;
      var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw 0; return o; };
      var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      U = { r: gl.getUniformLocation(pr, 'r'), t: gl.getUniformLocation(pr, 't'), m: gl.getUniformLocation(pr, 'm') };
      cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); kill(); });
      el.insertBefore(cv, el.firstChild); el.classList.add('eb-gl'); cur = el; document.dispatchEvent(new Event('fk-ember-band-on')); t0 = performance.now();
    } catch (e) { broken = true; kill(); }
  }
  function frame(now) {
    raf = 0; if (!cv || document.hidden) return;
    if (small && (tick++ & 1)) { raf = requestAnimationFrame(frame); return; }
    var s = (now - t0) / 1000, mx = .5 + .34 * Math.sin(s * .4), my = .45 + .25 * Math.sin(s * .63 + 1);
    var d = Math.min(window.devicePixelRatio || 1, 1.5) * (small ? .4 : .55), w = Math.max(2, Math.round(cv.clientWidth * d)), h = Math.max(2, Math.round(cv.clientHeight * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(U.r, w, h); gl.uniform1f(U.t, s); gl.uniform2f(U.m, mx, my); gl.drawArrays(gl.TRIANGLES, 0, 3);
    raf = requestAnimationFrame(frame);
  }
  function go() { if (!raf && cv && !document.hidden) raf = requestAnimationFrame(frame); }
  document.addEventListener('fk-ember-footer-on', function () { if (cur) { cur.classList.remove('eb-gl'); kill(); } });
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var el = e.target;
      if (e.isIntersecting) { if (broken) return; if (cur && cur !== el) { cur.classList.remove('eb-gl'); kill(); } if (!cv) mount(el); go(); }
      else if (cur === el) { el.classList.remove('eb-gl'); kill(); document.dispatchEvent(new Event('fk-ember-free')); }
    });
  }, { rootMargin: '150px' });
  bands.forEach(function (b) { io.observe(b); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else go(); });
})();
