/* ============================================================
   motion.js — الخلفيات المتحركة وحركات الواجهة
   ------------------------------------------------------------
   عرض بس: ما يقرا ولا يكتب أي رقم مالي.
   كل الألوان تنقرا من متغيرات الثيم (--bg / --ambient-color ...).
   الأفكار مستوحاة من React Bits (reactbits.dev) ومكتوبة هنا من
   الصفر بلا React. زر الليل: BB-8 من Uiverse (Galahhad).
   ------------------------------------------------------------
   البطارية: ٣٠ إطار بالثانية، رسم بنص الدقة، ويوقف لمن الصفحة
   تنخفي أو بعد دقيقة بلا لمس.
   ============================================================ */
(function(){
  'use strict';
  const root = document.documentElement;
  const calmQ = matchMedia('(prefers-reduced-motion: reduce)');
  const weak = () => root.classList.contains('perf');
  const moving = () => !calmQ.matches && LS.get('mas_motion') !== 'off';
  window.motionOn = moving;

  /* ---------- الألوان ---------- */
  const rgb = v => { const m = /^#([0-9a-f]{6})$/i.exec(String(v).trim()); const n = m ? parseInt(m[1], 16) : 0x888888; return [n >> 16 & 255, n >> 8 & 255, n & 255].map(x => x / 255); };
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const css = c => 'rgb(' + c.map(x => Math.round(x * 255)).join(',') + ')';
  const lum = c => { const f = c.map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  /* أقوى مزج يبقى النص الثانوي فوقه مقروء (٤٫٦ : ١) */
  const safe = (bg, tint, ink) => { let k = .6; while(k > .02 && contrast(mix(bg, tint, k), ink) < 4.6) k -= .01; return k; };
  function colors(){
    const s = getComputedStyle(document.body), g = n => rgb(s.getPropertyValue(n));
    const bg = g('--bg'), ink = g('--muted'), a = g('--ambient-color'), b = g('--ambient-secondary');
    const power = backgroundStrength() / 100;
    return { bg, a: mix(bg, a, safe(bg, a, ink) * power), b: mix(bg, b, safe(bg, b, ink) * power),
      /* الخطوط والنقاط رفيعة، فتتحمّل لون أقوى من المساحات. الداكن ياخذ اللون الأفتح */
      line: lum(bg) < .2 ? mix(bg, b, .8 * power) : mix(bg, a, Math.min(.7, safe(bg, a, ink) * 3.2) * power) };
  }

  /* ---------- خلفيات WebGL: حرير وشفق ---------- */
  const HEAD = `precision highp float;uniform vec2 R;uniform float T;uniform vec3 G,A,B;uniform vec2 P;uniform vec3 K;
float ring(vec2 p){float d=distance(p,K.xy)-K.z*.7;return exp(-d*d*90.)*max(0.,1.-K.z/1.7);}
float dith(){return (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;}`;
  const SHADER = {
    silk: HEAD + `void main(){vec2 p=gl_FragCoord.xy/R.y;p+=(P-.5)*.05;
float r=ring(gl_FragCoord.xy/R.y);p+=r*.03;
vec2 q=mat2(.82,-.57,.57,.82)*p*1.5;
q.y+=.13*sin(q.x*2.3+T*.55);q.x+=.08*sin(q.y*3.1-T*.4);
float f=.5+.5*sin(4.2*(q.x+q.y+.55*cos(2.1*q.x+3.4*q.y+T*.2))+.55*sin(7.*(q.x+q.y)-T*.5));
float deep=pow(1.-f,2.2),crest=smoothstep(.55,1.,f);
vec3 c=mix(G,A,min(1.,deep+r*.35));c=mix(c,B,crest*.55*(1.-deep));
gl_FragColor=vec4(c+dith(),1.);}`,
    aurora: HEAD + `float w(float x,float s){return sin(x*1.7+T*.31+s)*.5+sin(x*3.1-T*.23+s*2.3)*.3+sin(x*5.3+T*.17+s*.7)*.2;}
void main(){vec2 uv=gl_FragCoord.xy/R;float x=gl_FragCoord.x/R.y;
float r=ring(gl_FragCoord.xy/R.y),pull=(P.y-.5)*.12*exp(-pow((uv.x-P.x)*2.5,2.));
float y1=.74+.13*w(x*1.3,0.)+pull,y2=.5+.17*w(x*1.1,4.)+pull,y3=.16+.12*w(x*1.5,9.);
float d1=uv.y-y1,d2=uv.y-y2,d3=uv.y-y3;
float a=exp(-abs(d1)*(d1>0.?4.:8.))*(.75+.25*sin(x*9.+T*.6+w(x,2.)*3.));
float b=exp(-abs(d2)*(d2>0.?4.:9.))*(.7+.3*sin(x*7.-T*.5));
float e=exp(-abs(d3)*6.)*.6;
vec3 c=mix(G,A,clamp(a+e+r*.5,0.,1.));c=mix(c,B,clamp(b,0.,1.)*.8);
gl_FragColor=vec4(c+dith(),1.);}`
  };
  function glScene(canvas, id){
    const gl = canvas.getContext('webgl', { alpha:false, antialias:false, depth:false, stencil:false, powerPreference:'low-power' });
    if(!gl) return null;
    const pr = gl.createProgram();
    for(const [t, src] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'], [gl.FRAGMENT_SHADER, SHADER[id]]]){
      const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh);
    }
    gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr, gl.LINK_STATUS)){ if(!gl.isContextLost()) console.warn('[motion] shader ' + id); return null; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const u = {}; for(const n of 'RTGABPK') u[n] = gl.getUniformLocation(pr, n);
    return {
      scale: () => weak() ? .34 : .5,
      draw(w, h, t, c, p, tap){
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform1f(u.T, t);
        gl.uniform3fv(u.G, c.bg); gl.uniform3fv(u.A, c.a); gl.uniform3fv(u.B, c.b);
        gl.uniform2f(u.P, p.x, 1 - p.y); gl.uniform3f(u.K, tap.x / h, 1 - tap.y / h, tap.age);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      free(){ const x = gl.getExtension('WEBGL_lose_context'); if(x) x.loseContext(); }
    };
  }

  /* ---------- خلفيات 2D: خيوط وموج نقاط وذرّات ---------- */
  const wash = tap => tap.age < 1.7 ? 1 - tap.age / 1.7 : 0;
  const PAINT = {
    threads(x, w, h, t, c, p, tap){
      const n = w < 700 ? 13 : 20, step = Math.max(14, w / 64), pw = wash(tap);
      x.lineWidth = 1.2; x.lineCap = 'round';
      for(let i = 0; i < n; i++){
        const k = i / (n - 1), amp = h * (.05 + .13 * k), base = h * (.2 + .62 * k);
        x.strokeStyle = css(mix(c.bg, i % 4 ? c.line : c.b, .35 + .65 * Math.abs(Math.sin(k * 3.1 + t * .12))));
        x.beginPath();
        for(let X = -step; X <= w + step; X += step){
          const q = X / w, d = (X - p.x * w) / (w * .22);
          let y = base + amp * (Math.sin(q * 4.1 + t * .32 + k * 2.4) * .6 + Math.sin(q * 7.7 - t * .24 + k * 4.2) * .4) + (p.y - .5) * 46 * Math.exp(-d * d);
          if(pw){ const r = Math.hypot(X - tap.x, y - tap.y) - tap.age * 420; y += Math.exp(-r * r / 3600) * 16 * pw; }
          x.lineTo(X, y);
        }
        x.stroke();
      }
    },
    wave(x, w, h, t, c, p, tap){
      const g = w < 700 ? 24 : 30, pw = wash(tap), lev = [[], [], [], []];
      for(let Y = g / 2; Y < h + g; Y += g) for(let X = g / 2; X < w + g; X += g){
        let z = Math.sin(X * .0085 + t * .5) + Math.sin(Y * .011 - t * .42) + Math.sin((X + Y) * .006 + t * .3);
        if(pw){ const r = Math.hypot(X - tap.x, Y - tap.y) - tap.age * 420; z += Math.exp(-r * r / 2600) * 3.2 * pw; }
        const m = Math.hypot(X - p.x * w, Y - p.y * h); z += p.on * 1.6 * Math.exp(-m * m / 16000);
        const s = Math.max(0, Math.min(1, (z + 2.2) / 5));
        lev[Math.min(3, s * 4 | 0)].push(X, Y - z * 3, .7 + s * 1.9);
      }
      lev.forEach((a, i) => {
        x.fillStyle = css(mix(c.bg, c.line, .4 + i * .2)); x.beginPath();
        for(let j = 0; j < a.length; j += 3){ x.moveTo(a[j] + a[j+2], a[j+1]); x.arc(a[j], a[j+1], a[j+2], 0, 6.2832); }
        x.fill();
      });
    },
    dust(x, w, h, t, c, p, tap){
      const n = w < 700 ? 48 : 84, pw = wash(tap), fr = v => v - Math.floor(v);
      for(let i = 0; i < n; i++){
        const a = fr(Math.sin(i * 12.99) * 43758.5), b = fr(Math.sin(i * 78.23) * 12543.1), z = .3 + .7 * fr(Math.sin(i * 39.4) * 9631.7);
        const yy = fr(b - t * .012 * (.4 + z));
        let X = a * w + Math.sin(t * .35 * z + i) * 26 + (p.x - .5) * -44 * z, Y = yy * (h + 60) - 30 + (p.y - .5) * -30 * z;
        if(pw){ const dx = X - tap.x, dy = Y - tap.y, d = Math.hypot(dx, dy) || 1, r = d - tap.age * 420, f = Math.exp(-r * r / 5000) * 30 * pw; X += dx / d * f; Y += dy / d * f; }
        x.globalAlpha = Math.min(1, yy * 6, (1 - yy) * 6) * (.55 + .45 * Math.sin(t * .8 * z + i * 2));
        x.fillStyle = css(i % 3 ? c.line : c.b); x.beginPath(); x.arc(X, Y, 1 + z * z * (i % 7 ? 3.4 : 9), 0, 6.2832); x.fill();
      }
      x.globalAlpha = 1;
    }
  };
  function paintScene(canvas, id){
    const x = canvas.getContext('2d', { alpha:false }); if(!x) return null;
    return {
      scale: () => weak() ? 1 : Math.min(1.5, devicePixelRatio || 1),
      draw(w, h, t, c, p, tap){
        const s = canvas.width / w; x.setTransform(s, 0, 0, s, 0, 0);
        x.fillStyle = css(c.bg); x.fillRect(0, 0, w, h); PAINT[id](x, w, h, t, c, p, tap);
      },
      free(){}
    };
  }

  /* ---------- المشغّل ---------- */
  const host = $('ambientBackground');
  let ready = false, canvas = null, scene = null, sceneId = '', pal = null, raf = 0, last = 0, clock = 12, W = 0, H = 0, wake = 0;
  const ptr = { x:.5, y:.5, tx:.5, ty:.5, on:0, ton:0 }, tap = { x:0, y:0, age:9 };
  function size(){
    W = innerWidth; H = innerHeight; if(!canvas || !scene) return;
    const s = scene.scale(); canvas.width = Math.max(1, Math.round(W * s)); canvas.height = Math.max(1, Math.round(H * s));
  }
  const draw = () => { if(scene) scene.draw(W, H, clock, pal, ptr, tap); };
  const idle = () => performance.now() - wake > 60000;
  function frame(now){
    raf = 0;
    if(!scene || document.hidden || !moving() || idle()) return;
    raf = requestAnimationFrame(frame);
    const dt = now - last; if(dt < (weak() ? 48 : 31)) return;
    last = now; const s = Math.min(.1, dt / 1000), e = 1 - Math.exp(-s * 4);
    clock += s * .6; tap.age += s * .45;      /* كلشي بالخلفية يمشي على مهله */
    ptr.x += (ptr.tx - ptr.x) * e; ptr.y += (ptr.ty - ptr.y) * e; ptr.on += (ptr.ton - ptr.on) * e;
    draw();
  }
  const go = () => { wake = performance.now(); if(!raf && scene && !document.hidden && moving()){ last = wake; raf = requestAnimationFrame(frame); } };
  function build(id){
    if(scene) scene.free(); if(canvas) canvas.remove();
    scene = canvas = null; sceneId = id; if(id === 'none') return;
    const make = k => {
      canvas = document.createElement('canvas');
      scene = SHADER[k] ? glScene(canvas, k) : paintScene(canvas, k);
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); scene = null; sceneId = ''; });
    };
    make(id); if(!scene && SHADER[id]) make('threads');      /* جهاز بلا WebGL: ياخذ الخيوط */
    if(scene){ host.append(canvas); size(); }
  }
  /* تنده بعد أي تغيير بالثيم أو الخلفية أو القوة */
  window.refreshBackdrop = function(){
    document.body.classList.toggle('motion-off', !moving());
    if(!ready) return;
    const id = currentBackground();
    if(id !== sceneId) build(id);
    pal = colors(); draw(); go();
  };
  window.startBackdrop = function(){ ready = true; size(); refreshBackdrop(); host.classList.add('on'); };
  let rz = 0;
  addEventListener('resize', () => {
    /* شريط العنوان بالموبايل يغيّر الطول بكل تمريرة — هذا ما يستاهل رسم جديد */
    if(innerWidth === W && Math.abs(innerHeight - H) < 120) return;
    clearTimeout(rz); rz = setTimeout(() => { size(); draw(); }, 120);
  });
  document.addEventListener('visibilitychange', () => { if(document.hidden) return; if(ready && !scene) refreshBackdrop(); else go(); });
  calmQ.addEventListener('change', refreshBackdrop);
  addEventListener('pointermove', e => { if(e.pointerType === 'mouse'){ ptr.tx = e.clientX / W; ptr.ty = e.clientY / H; ptr.ton = 1; } go(); }, { passive:true });
  root.addEventListener('pointerleave', () => { ptr.ton = 0; });
  /* الموجة بس لمن تضغط على الخلفية نفسها. الأزرار والبطاقات ردّها منها وبيها */
  addEventListener('pointerdown', e => { if(!e.target.closest('button,a,input,select,textarea,label,[role=button],.card,.panel,.hero,.modal,nav,header')){ tap.x = e.clientX; tap.y = e.clientY; tap.age = 0; } go(); }, { passive:true });
  addEventListener('scroll', go, { passive:true }); addEventListener('keydown', go, { passive:true });

  /* ============================================================
     تبديل الثيم: دائرة تنفتح من مكان الضغطة
     ============================================================ */
  window.themeReveal = function(from, change){
    if(!document.startViewTransition || !moving() || document.hidden) return change();
    const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('theme-reveal');
    const vt = document.startViewTransition(change);
    vt.ready.then(() => root.animate({ clipPath:[`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
      { duration:1050, easing:'cubic-bezier(.5,0,.15,1)', pseudoElement:'::view-transition-new(root)' })).catch(() => {});
    vt.finished.catch(() => {}).then(() => root.classList.remove('theme-reveal'));
  };
  /* زر BB-8 — نفس تصميم موقع الفواتير، بس زر حقيقي role=switch */
  const many = (c, n) => `<i class="${c}"></i>`.repeat(n);
  window.BB8 = `<span class="bb8-box" aria-hidden="true"><span class="bb8-scene">${many('bb8-star', 7)}<i class="bb8-sun1"></i><i class="bb8-sun2"></i><i class="bb8-pl1"></i><i class="bb8-pl2"></i><i class="bb8-pl3"></i>${many('bb8-cloud', 3)}</span>
    <span class="bb8"><span class="bb8-neck"><i class="bb8-ant"></i><i class="bb8-ant"></i><i class="bb8-head"></i></span><i class="bb8-body"></i></span><span class="bb8-floor"><i></i></span></span>`;

  /* ============================================================
     حركات صغيرة
     ============================================================ */
  /* الرقم الكبير يعدّ من القيمة القديمة للجديدة، ويخلص على النص الأصلي بالضبط */
  let roll = 0, shown = 0;
  window.rollNumber = function(el){
    if(!el) return;
    const end = el.textContent, m = end.match(/\d[\d,]*(?:\.\d+)?/);
    if(!m) return;
    const sign = /[-−–]\s*\d/.test(end) ? -1 : 1, to = sign * parseFloat(m[0].replace(/,/g, '')), from = shown;
    shown = to;
    if(from === to || sign < 0 || from < 0 || m[0].includes('.') || !moving() || document.hidden || el.childElementCount) return;
    const my = ++roll, t0 = performance.now(), D = 1200; let wrote = end;
    const put = v => { wrote = end.replace(m[0], Math.round(v).toLocaleString('en-US')); el.textContent = wrote; };
    put(from);
    (function tick(now){
      if(el.textContent !== wrote) return;                     /* أحد غيره كتب: الكلمة إله */
      const k = Math.min(1, Math.max(0, (now - t0) / D));
      if(my !== roll || k >= 1 || document.hidden){ el.textContent = end; return; }
      put(from + (to - from) * (1 - Math.pow(1 - k, 4))); requestAnimationFrame(tick);
    })(t0);
    setTimeout(() => { if(el.textContent === wrote && my === roll) el.textContent = end; }, D + 200);
  };

  /* البطاقات تطلع وقت ما توصلها بالتمرير. ما بيها حالة «مخفي»، فلو انقطعت الحركة المحتوى باقي */
  let scrolled = 0; addEventListener('scroll', () => { scrolled = performance.now(); }, { passive:true, capture:true });
  const seen = new WeakSet(), CARDS = '#appMain :is(.card,.panel,.env,.fund,.dgrp,.bsec,.bill,.exp)';
  const io = new IntersectionObserver(list => {
    let i = 0;
    list.forEach(en => {
      if(!en.isIntersecting || seen.has(en.target)) return;
      seen.add(en.target); io.unobserve(en.target);
      if(performance.now() - scrolled > 400 || !moving() || en.boundingClientRect.top < innerHeight * .6) return;
      en.target.animate([{ opacity:0, transform:'translateY(12px)' }, { opacity:1, transform:'none' }], { duration:760, delay:Math.min(i++, 5) * 60, easing:'cubic-bezier(.22,.8,.2,1)', fill:'backwards' });
    });
  });
  let queued = 0;
  const watch = () => { queued = 0; document.querySelectorAll(CARDS).forEach(n => { if(!seen.has(n)) io.observe(n); }); };
  new MutationObserver(() => { if(!queued) queued = setTimeout(watch, 150); }).observe($('appMain'), { childList:true, subtree:true });
})();
