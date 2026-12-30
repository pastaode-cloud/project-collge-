/**
 * واجهة العين التقديمية بتقنية WebGL
 * تحافظ على تصميم الجسيمات الأصلي للعين مع دعم الغوص السلس للدخول إلى الموقع
 * وإيقاف الحلقة الرسومية تلقائياً بعد الدخول لتوفير طاقة البطارية والأداء.
 */
(() => {
  const canvas = document.getElementById('eye-canvas') || document.createElement('canvas');
  if (!canvas.id) {
    canvas.id = 'eye-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:20;pointer-events:none;background:#050712';
    document.body.prepend(canvas);
  }
  canvas.setAttribute('aria-hidden', 'true');

  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'high-performance' });
  if (!gl) {
    window.EyeIntro = {
      dive: (cb) => { if (typeof cb === 'function') cb(); },
      pause: () => {},
      resume: () => {}
    };
    return;
  }

  const V = `attribute vec4 p;attribute vec4 k;uniform float t,s,o,dpr,blink;uniform vec2 fit,look;varying vec4 col;
  void main(){vec2 q=p.xy;float kind=p.z,u=p.w,a=1.;
  float w=sin(q.x*9.+q.y*6.-t*2.2+u*5.);
  if(kind<.5){
    float an=q.x+sin(t*.8+u*6.+q.x*3.)*.07*u;float r=q.y;q=vec2(cos(an),sin(an))*r+look;
    a=step(abs(q.y),.56*blink*max(0.,1.-q.x*q.x/1.21));
  } else if(kind<1.5){
    q.y*=blink;q+=vec2(w*.006);a=smoothstep(.45,.55,length(q-look));
  } else if(kind<2.5){
    float x=q.x,side=q.y;float y=side*.56*blink*(1.-x*x/1.21);
    q=vec2(x+x*u*.3+sin(t*1.7+x*7.)*.07*u*u,y+side*u*(.45-.12*abs(x))+w*.02*u);
  } else {
    q+=vec2(sin(t+q.y*5.),cos(t*.8+q.x*5.))*.035;
  }
  gl_Position=vec4(q*s*fit,0,1);
  gl_PointSize=dpr*k.a*clamp(sqrt(s),.25,2.4);
  col=vec4(k.rgb*(.85+.25*w),a*o*(kind>2.5?.35+.25*w:.85));}`;

  const F = `precision mediump float;varying vec4 col;
  void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col.rgb,col.a*max(0.,1.-d*d));}`;

  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    gl.attachShader(program, sh);
  }
  gl.linkProgram(program);
  gl.useProgram(program);

  const d = [];
  const R = Math.random;
  const mobileScale = window.innerWidth < 700 ? 0.65 : 1;
  const add = (x, y, kind, u, r, g, b, size) => d.push(x, y, kind, u, r, g, b, size);

  // قزحية العين (تدرج فيروزي / سمائي)
  for (let i = 0; i < 360 * mobileScale; i++) {
    const an = (i / (360 * mobileScale)) * 6.2832;
    const len = 0.22 + R() * 0.2;
    for (let j = 0; j < 28; j++) {
      const u = j / 27;
      add(an, 0.17 + u * len, 0, u, u * u * 0.9, 0.75 + u * 0.2, 0.85 - u * 0.35, j === 27 ? 5 : 2.6);
    }
  }
  // بياض العين
  for (let i = 0; i < 9000 * mobileScale;) {
    const x = R() * 2.2 - 1.1;
    const y = R() * 1.12 - 0.56;
    if (Math.abs(y) < 0.56 * (1 - (x * x) / 1.21)) {
      const v = 0.25 + R() * 0.45;
      add(x, y, 1, 0, v * 0.8, v * 0.9, v, 2 + R() * 3);
      i++;
    }
  }
  // الرموش (تدرج برتقالي ذهبي دافئ)
  for (const side of [1, -1]) {
    for (let i = 0; i < 150 * mobileScale; i++) {
      const x = -1.1 + (2.2 * i) / (150 * mobileScale);
      const len = 0.5 + R() * 0.5;
      for (let j = 0; j < 30; j++) {
        const u = (j / 29) * len;
        add(x, side, 2, u, 1, 0.45 + u * 0.45, 0.15 + u * 0.3, j === 29 ? 5 : 2.4);
      }
    }
  }
  // مجال الجسيمات المحيط
  for (let i = 0; i < 7000 * mobileScale; i++) {
    const x = R() * 4 - 2;
    const y = R() * 4 - 2;
    add(x, y, 3, R(), 0.1, 0.35 + R() * 0.3, 0.55 + R() * 0.3, 2 + R() * 3);
  }

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
  ['p', 'k'].forEach((name, idx) => {
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 32, idx * 16);
  });

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

  const U = (n) => gl.getUniformLocation(program, n);
  const [uT, uS, uO, uDpr, uBlink, uFit, uLook] = ['t', 's', 'o', 'dpr', 'blink', 'fit', 'look'].map(U);

  let tx = 0;
  let ty = 0;
  let x = 0;
  let y = 0;
  let active = true;
  let rafId = 0;
  let diving = false;
  let diveStart = 0;
  let diveCallback = null;

  const updatePointer = (cx, cy) => {
    tx = (cx / window.innerWidth - 0.5) * 0.22;
    ty = (0.5 - cy / window.innerHeight) * 0.14;
  };

  window.addEventListener('pointermove', (e) => updatePointer(e.clientX, e.clientY), { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches[0]) updatePointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smoothstep = (a, b, v) => {
    const c = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return c * c * (3 - 2 * c);
  };

  const count = d.length / 8;

  function frame(ms) {
    if (!active) return;

    const T = ms / 1000;
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    const W = (window.innerWidth * ratio) | 0;
    const H = (window.innerHeight * ratio) | 0;
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
      gl.viewport(0, 0, W, H);
    }

    if (diving) {
      x += (0 - x) * 0.12;
      y += (0 - y) * 0.12;
    } else {
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
    }

    const A = W / Math.max(H, 1);
    const z = Math.min(A, 1.6) * 0.78;
    const b = T % 4.3;

    gl.clearColor(0.02, 0.027, 0.07, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(uT, reducedMotion ? 0 : T);
    gl.uniform1f(uDpr, ratio);
    gl.uniform2f(uFit, z / A, z);
    gl.uniform2f(uLook, x, y);
    gl.uniform1f(uBlink, !reducedMotion && !diving && b < 0.25 ? Math.abs(b - 0.125) * 8 : 1);

    if (diving) {
      const elapsed = Math.min(1, (ms - diveStart) / 900);
      const ease = elapsed * elapsed * (3 - 2 * elapsed);
      const scale = 1 + ease * 11;
      const opacity = 1 - smoothstep(0.35, 1, elapsed);
      gl.uniform1f(uS, scale);
      gl.uniform1f(uO, opacity);
      gl.drawArrays(gl.POINTS, 0, count);

      if (elapsed >= 1) {
        diving = false;
        active = false;
        const cb = diveCallback;
        diveCallback = null;
        if (typeof cb === 'function') cb();
        return;
      }
    } else {
      const f = reducedMotion ? 0 : smoothstep(0.5, 1, (T / 10) % 1);
      for (let e = f - 2; e <= f + 1; e++) {
        const op = smoothstep(-1.5, -0.6, e) * (1 - smoothstep(0.3, 1, e));
        if (op > 0) {
          gl.uniform1f(uS, Math.pow(7, e));
          gl.uniform1f(uO, op);
          gl.drawArrays(gl.POINTS, 0, count);
        }
      }
    }

    rafId = requestAnimationFrame(frame);
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
  });

  window.EyeIntro = {
    dive(onComplete) {
      if (reducedMotion) {
        active = false;
        if (typeof onComplete === 'function') onComplete();
        return;
      }
      if (!active) {
        active = true;
        rafId = requestAnimationFrame(frame);
      }
      diving = true;
      diveStart = performance.now();
      diveCallback = onComplete || null;
    },
    pause() {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    },
    resume() {
      if (!active) {
        active = true;
        diving = false;
        rafId = requestAnimationFrame(frame);
      }
    }
  };

  rafId = requestAnimationFrame(frame);
})();
