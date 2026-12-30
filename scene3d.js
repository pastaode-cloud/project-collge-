/**
 * خلفية ثلاثية الأبعاد تفاعلية وهادئة لمكتبة كلية التربية الأساسية (WebGL)
 * تتضمن: أقلام رصاص/حبر ملونة، مساطر هندسية، مساحات، أوراق وملازم وكتب طافية،
 * وحلقات مدارية + جزيئات متلألئة، مع حركة ناعمة وبطيئة متزنة مع الماوس.
 * الكانفاس شفاف ليُظهر التدرج اللوني المتحرك بالخلفية في الوضعين الداكن والفاتح.
 */
(() => {
  const canvas = document.getElementById('bg-3d');
  if (!canvas) return;

  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false, powerPreference: 'high-performance' });
  if (!gl) return;

  const VS = `
    precision mediump float;
    attribute vec3 aPos;
    attribute vec3 aNorm;
    attribute vec4 aCol;
    attribute float aGlow;
    uniform mat4 uProj;
    uniform mat4 uModel;
    varying vec3 vNorm;
    varying vec3 vPos;
    varying vec4 vCol;
    varying float vGlow;
    void main() {
      vec4 world = uModel * vec4(aPos, 1.0);
      gl_Position = uProj * world;
      vPos = world.xyz;
      mat3 normalMat = mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz);
      vNorm = normalize(normalMat * aNorm);
      vCol = aCol;
      vGlow = aGlow;
    }
  `;

  const FS = `
    precision mediump float;
    uniform float uLightMode;
    varying vec3 vNorm;
    varying vec3 vPos;
    varying vec4 vCol;
    varying float vGlow;
    void main() {
      vec3 N = normalize(vNorm);
      vec3 V = normalize(-vPos);
      vec3 L1 = normalize(vec3(0.6, 0.9, 0.8));
      vec3 L2 = normalize(vec3(-0.75, -0.35, 0.55));
      float d1 = max(dot(N, L1), 0.0);
      float d2 = max(dot(N, L2), 0.0) * 0.4;
      vec3 H = normalize(L1 + V);
      float spec = pow(max(dot(N, H), 0.0), 22.0) * 0.35;
      float rim = pow(1.0 - max(dot(N, V), 0.0), 2.4);

      vec3 lit = vCol.rgb * (0.48 + 0.62 * d1 + d2) + vec3(spec) + vec3(0.4, 0.94, 0.88) * rim * (0.28 - uLightMode * 0.12);
      vec3 outRgb = mix(lit, vCol.rgb * 1.15, vGlow);
      gl_FragColor = vec4(clamp(outRgb, 0.0, 1.0), vCol.a);
    }
  `;

  // برنامج خاص بالجسيمات المتلألئة بالعمق
  const PVS = `
    precision mediump float;
    attribute vec3 aPos;
    attribute vec4 aCol;
    attribute float aSize;
    attribute float aPhase;
    uniform mat4 uProj;
    uniform mat4 uView;
    uniform float uTime;
    uniform float uDpr;
    varying vec4 vCol;
    void main() {
      vec3 p = aPos;
      p.y += sin(uTime * 0.45 + aPos.x + aPhase) * 0.18;
      p.x += cos(uTime * 0.35 + aPos.z + aPhase) * 0.12;
      vec4 mv = uView * vec4(p, 1.0);
      gl_Position = uProj * mv;
      float dist = max(1.5, -mv.z);
      float pulse = 0.65 + 0.35 * sin(uTime * 1.8 + aPhase * 3.0);
      gl_PointSize = clamp((aSize * pulse * uDpr * 4.5) / dist, 1.5, 13.0);
      vCol = vec4(aCol.rgb, aCol.a * pulse);
    }
  `;

  const PFS = `
    precision mediump float;
    varying vec4 vCol;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float glow = max(0.0, 1.0 - d * d);
      gl_FragColor = vec4(vCol.rgb, vCol.a * glow * glow);
    }
  `;

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.warn('Scene3D shader error:', gl.getShaderInfoLog(s));
      return null;
    }
    return s;
  }

  function makeProg(vsSrc, fsSrc) {
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }

  const meshProg = makeProg(VS, FS);
  const ptProg = makeProg(PVS, PFS);
  if (!meshProg || !ptProg) return;

  // مصفوفات 3D
  function mat4Perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4Transform(tx, ty, tz, rx, ry, rz, sx = 1, sy = 1, sz = 1) {
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);
    return new Float32Array([
      cy * cz * sx, cy * szr * sx, -syr * sx, 0,
      (sxr * syr * cz - cx * szr) * sy, (sxr * syr * szr + cx * cz) * sy, sxr * cy * sy, 0,
      (cx * syr * cz + sxr * szr) * sz, (cx * syr * szr - sxr * cz) * sz, cx * cy * sz, 0,
      tx, ty, tz, 1
    ]);
  }

  // أدوات بناء مجسمات القرطاسية المكتبية (صناديق + أسطوانات + مخاريط)
  function createMeshBuilder() {
    const verts = [];
    const idx = [];
    let vCount = 0;

    function addQuad(p0, p1, p2, p3, n, col, glow = 0) {
      const base = vCount;
      for (const p of [p0, p1, p2, p3]) {
        verts.push(p[0], p[1], p[2], n[0], n[1], n[2], col[0], col[1], col[2], col[3], glow);
        vCount++;
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }

    function addBox(cx, cy, cz, w, h, d, col, glow = 0) {
      const hx = w / 2, hy = h / 2, hz = d / 2;
      const x0 = cx - hx, x1 = cx + hx;
      const y0 = cy - hy, y1 = cy + hy;
      const z0 = cz - hz, z1 = cz + hz;
      addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, glow);
      addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col, glow);
      addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col, glow);
      addQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, glow);
      addQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col, glow);
      addQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, glow);
    }

    function addCylinderY(cx, cy, cz, rBottom, rTop, h, segs, col, glow = 0) {
      const y0 = cy - h / 2, y1 = cy + h / 2;
      const base = vCount;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        verts.push(cx + ca * rBottom, y0, cz + sa * rBottom, ca, 0.15, sa, col[0], col[1], col[2], col[3], glow);
        verts.push(cx + ca * rTop, y1, cz + sa * rTop, ca, 0.15, sa, col[0], col[1], col[2], col[3], glow);
        vCount += 2;
      }
      for (let i = 0; i < segs; i++) {
        const p = base + i * 2;
        idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
      }
      // أغطية
      if (rBottom > 0.001) {
        const cIdx = vCount;
        verts.push(cx, y0, cz, 0, -1, 0, col[0], col[1], col[2], col[3], glow);
        vCount++;
        for (let i = 0; i < segs; i++) {
          idx.push(cIdx, base + (i + 1) * 2, base + i * 2);
        }
      }
      if (rTop > 0.001) {
        const cIdx = vCount;
        verts.push(cx, y1, cz, 0, 1, 0, col[0], col[1], col[2], col[3], glow);
        vCount++;
        for (let i = 0; i < segs; i++) {
          idx.push(cIdx, base + i * 2 + 1, base + (i + 1) * 2 + 1);
        }
      }
    }

    return {
      addBox,
      addCylinderY,
      upload() {
        const vbo = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
        const ibo = gl.createBuffer();
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
        return { vbo, ibo, count: idx.length };
      }
    };
  }

  // 1. قلم رصاص ثلاثي الأبعاد ملون
  function buildPencil(bodyCol, bandCol) {
    const b = createMeshBuilder();
    b.addCylinderY(0, 0, 0, 0.14, 0.14, 1.5, 6, bodyCol); // جسم القلم السداسي
    b.addCylinderY(0, 0.84, 0, 0.145, 0.145, 0.18, 12, bandCol); // حلقة معدنية
    b.addCylinderY(0, 1.02, 0, 0.14, 0.135, 0.22, 12, [1.0, 0.56, 0.72, 0.96]); // مساحة وردية
    b.addCylinderY(0, -0.92, 0, 0.045, 0.14, 0.36, 12, [0.95, 0.82, 0.65, 0.96]); // خشب مبري
    b.addCylinderY(0, -1.17, 0, 0.002, 0.048, 0.16, 10, [0.16, 0.2, 0.3, 0.98]); // رأس الرصاص
    return b.upload();
  }

  // 2. مسطرة ملونة بعلامات قياس مضيئة
  function buildRuler(col, tickCol) {
    const b = createMeshBuilder();
    b.addBox(0, 0, 0, 2.35, 0.44, 0.06, col);
    for (let i = -5; i <= 5; i++) {
      const h = i % 2 === 0 ? 0.15 : 0.09;
      b.addBox(i * 0.2, 0.22 - h / 2, 0.036, 0.028, h, 0.015, tickCol, 0.6);
    }
    return b.upload();
  }

  // 3. مثلث رسم هندسي (Set Square)
  function buildSetSquare(col) {
    const b = createMeshBuilder();
    b.addBox(0, -0.5, 0, 1.45, 0.16, 0.06, col);
    b.addBox(-0.64, 0.15, 0, 0.16, 1.35, 0.06, col);
    b.addBox(0.02, 0.18, 0, 0.16, 1.45, 0.06, [0.96, 0.98, 1.0, 0.85]);
    return b.upload();
  }

  // 4. مساحة ثنائية اللون
  function buildEraser(colA, colB) {
    const b = createMeshBuilder();
    b.addBox(-0.18, 0, 0, 0.56, 0.34, 0.24, colA);
    b.addBox(0.24, 0, 0, 0.3, 0.34, 0.24, colB);
    return b.upload();
  }

  // 5. ورقة / ملزمة جامعية طائرة مع خطوط كتابة
  function buildPaperSheet(accentCol) {
    const b = createMeshBuilder();
    b.addBox(0, 0, 0, 1.12, 1.48, 0.04, [0.96, 0.98, 1.0, 0.92]);
    b.addBox(0, 0.52, 0.028, 0.84, 0.12, 0.012, accentCol, 0.35);
    for (let i = 0; i < 4; i++) {
      b.addBox(0, 0.22 - i * 0.22, 0.028, 0.78, 0.045, 0.01, [0.45, 0.62, 0.82, 0.75]);
    }
    return b.upload();
  }

  // 6. دفتر / كتاب ملون بغلاف وصفحات بيضاء
  function buildNotebook(coverCol) {
    const b = createMeshBuilder();
    b.addBox(0, 0, 0.08, 1.08, 1.42, 0.04, coverCol);
    b.addBox(0, 0, -0.08, 1.08, 1.42, 0.04, coverCol);
    b.addBox(0.03, 0, 0, 1.0, 1.34, 0.12, [0.97, 0.98, 1.0, 0.95]); // الصفحات
    b.addBox(-0.52, 0, 0, 0.06, 1.42, 0.2, coverCol); // كعب الكتاب
    return b.upload();
  }

  // حقل جسيمات ملون خفيف وهادئ
  function buildParticles(count) {
    const palette = [
      [0.40, 0.94, 0.88, 0.72],
      [0.23, 0.43, 1.00, 0.68],
      [1.00, 0.70, 0.28, 0.72],
      [1.00, 0.48, 0.24, 0.66],
      [0.72, 0.56, 1.00, 0.68]
    ];
    const verts = [];
    for (let i = 0; i < count; i++) {
      const c = palette[i % palette.length];
      verts.push(
        (Math.random() - 0.5) * 18,
        (Math.random() - 0.5) * 11,
        -2.5 - Math.random() * 14,
        c[0], c[1], c[2], c[3],
        1.6 + Math.random() * 3.0,
        Math.random() * Math.PI * 2
      );
    }
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    return { vbo, count };
  }

  const isMobile = window.innerWidth < 720;

  // قائمة الأشكال المكتبية الطائرة الملونة
  const meshes = {
    pencilAmber: buildPencil([1.0, 0.72, 0.26, 0.96], [0.40, 0.94, 0.88, 0.96]),
    pencilCyan: buildPencil([0.14, 0.80, 0.78, 0.96], [1.0, 0.70, 0.28, 0.96]),
    pencilViolet: buildPencil([0.58, 0.44, 0.96, 0.96], [1.0, 0.58, 0.72, 0.96]),
    rulerCyan: buildRuler([0.22, 0.78, 0.86, 0.82], [1.0, 0.82, 0.35, 0.95]),
    rulerBlue: buildRuler([0.28, 0.48, 0.96, 0.82], [0.40, 0.94, 0.88, 0.95]),
    setSquare: buildSetSquare([1.0, 0.52, 0.30, 0.84]),
    eraserCoral: buildEraser([1.0, 0.48, 0.28, 0.95], [0.35, 0.75, 0.98, 0.95]),
    eraserMint: buildEraser([0.22, 0.84, 0.74, 0.95], [0.98, 0.95, 0.92, 0.95]),
    paperCyan: buildPaperSheet([0.10, 0.75, 0.78, 0.95]),
    paperCoral: buildPaperSheet([1.0, 0.48, 0.26, 0.95]),
    bookBlue: buildNotebook([0.23, 0.45, 0.96, 0.95]),
    bookTeal: buildNotebook([0.08, 0.72, 0.68, 0.95])
  };

  const floatingItems = [
    { mesh: meshes.pencilAmber, x: -3.2, y: 1.55, z: -6.8, rx: 0.4, ry: 0.3, rz: 0.6, sx: 0.72, sy: 0.72, sz: 0.72, spd: 0.22, bob: 0.22, p: 0.3 },
    { mesh: meshes.paperCyan, x: 3.1, y: 1.35, z: -7.2, rx: 0.25, ry: -0.4, rz: 0.12, sx: 0.66, sy: 0.66, sz: 0.66, spd: 0.18, bob: 0.18, p: 1.4 },
    { mesh: meshes.rulerCyan, x: -2.9, y: -1.35, z: -6.4, rx: 0.35, ry: 0.5, rz: -0.25, sx: 0.68, sy: 0.68, sz: 0.68, spd: 0.20, bob: 0.20, p: 2.2 },
    { mesh: meshes.eraserCoral, x: 2.85, y: -1.45, z: -6.2, rx: 0.5, ry: 0.2, rz: 0.3, sx: 0.85, sy: 0.85, sz: 0.85, spd: 0.25, bob: 0.24, p: 3.1 },
    { mesh: meshes.bookTeal, x: -3.8, y: 0.05, z: -8.0, rx: 0.2, ry: 0.6, rz: -0.15, sx: 0.68, sy: 0.68, sz: 0.68, spd: 0.16, bob: 0.16, p: 4.0 },
    { mesh: meshes.pencilCyan, x: 3.7, y: 0.05, z: -7.6, rx: -0.35, ry: 0.4, rz: -0.55, sx: 0.68, sy: 0.68, sz: 0.68, spd: 0.21, bob: 0.20, p: 4.8 },
    { mesh: meshes.paperCoral, x: -1.5, y: 2.15, z: -8.6, rx: -0.2, ry: 0.3, rz: -0.18, sx: 0.6, sy: 0.6, sz: 0.6, spd: 0.17, bob: 0.18, p: 5.5 },
    { mesh: meshes.bookBlue, x: 1.75, y: -2.0, z: -8.4, rx: 0.3, ry: -0.5, rz: 0.2, sx: 0.64, sy: 0.64, sz: 0.64, spd: 0.15, bob: 0.16, p: 0.9 },
    { mesh: meshes.eraserMint, x: -1.7, y: -2.05, z: -7.5, rx: 0.4, ry: -0.3, rz: 0.45, sx: 0.78, sy: 0.78, sz: 0.78, spd: 0.23, bob: 0.2, p: 2.7 },
    { mesh: meshes.pencilViolet, x: 1.35, y: 2.1, z: -8.2, rx: 0.45, ry: -0.25, rz: 0.75, sx: 0.65, sy: 0.65, sz: 0.65, spd: 0.19, bob: 0.2, p: 3.8 }
  ];

  if (!isMobile) {
    floatingItems.push(
      { mesh: meshes.rulerBlue, x: 0.2, y: -2.35, z: -9.0, rx: 0.22, ry: 0.3, rz: 0.1, sx: 0.66, sy: 0.66, sz: 0.66, spd: 0.16, bob: 0.16, p: 1.9 },
      { mesh: meshes.setSquare, x: -0.4, y: 2.4, z: -9.2, rx: 0.3, ry: -0.3, rz: -0.2, sx: 0.6, sy: 0.6, sz: 0.6, spd: 0.18, bob: 0.15, p: 4.3 }
    );
  }

  const particles = buildParticles(isMobile ? 160 : 300);

  const meshLocs = {
    aPos: gl.getAttribLocation(meshProg, 'aPos'),
    aNorm: gl.getAttribLocation(meshProg, 'aNorm'),
    aCol: gl.getAttribLocation(meshProg, 'aCol'),
    aGlow: gl.getAttribLocation(meshProg, 'aGlow'),
    uProj: gl.getUniformLocation(meshProg, 'uProj'),
    uModel: gl.getUniformLocation(meshProg, 'uModel'),
    uLightMode: gl.getUniformLocation(meshProg, 'uLightMode')
  };

  const ptLocs = {
    aPos: gl.getAttribLocation(ptProg, 'aPos'),
    aCol: gl.getAttribLocation(ptProg, 'aCol'),
    aSize: gl.getAttribLocation(ptProg, 'aSize'),
    aPhase: gl.getAttribLocation(ptProg, 'aPhase'),
    uProj: gl.getUniformLocation(ptProg, 'uProj'),
    uView: gl.getUniformLocation(ptProg, 'uView'),
    uTime: gl.getUniformLocation(ptProg, 'uTime'),
    uDpr: gl.getUniformLocation(ptProg, 'uDpr')
  };

  let targetX = 0;
  let targetY = 0;
  let camX = 0;
  let camY = 0;
  let scrollRatio = 0;

  // استجابة ناعمة وبطيئة للماوس واللمس بدون سرعة زائدة
  const onPointer = (cx, cy) => {
    targetX = (cx / window.innerWidth - 0.5) * 0.42;
    targetY = (0.5 - cy / window.innerHeight) * 0.28;
  };

  window.addEventListener('pointermove', (e) => onPointer(e.clientX, e.clientY), { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches[0]) onPointer(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });

  window.addEventListener('scroll', () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    scrollRatio = Math.min(1, window.scrollY / maxScroll);
  }, { passive: true });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let isLightTheme = document.documentElement.dataset.theme === 'light';
  window.addEventListener('themechange', (e) => {
    isLightTheme = e.detail?.theme === 'light';
    if (reducedMotion && running) requestAnimationFrame(render);
  });

  let running = true;
  let raf = 0;

  function render(ms) {
    if (!running) return;
    const t = reducedMotion ? 0.5 : ms / 1000;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = (window.innerWidth * dpr) | 0;
    const h = (window.innerHeight * dpr) | 0;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }

    // تنعيم بطيء ومريح لحركة الكاميرا مع الماوس
    camX += (targetX - camX) * 0.022;
    camY += (targetY - camY) * 0.022;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const proj = mat4Perspective(Math.PI / 3.1, w / Math.max(h, 1), 0.1, 45.0);

    // 1. رسم الجسيمات الخفيفة بالخلفية
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, isLightTheme ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
    gl.useProgram(ptProg);
    gl.uniformMatrix4fv(ptLocs.uProj, false, proj);
    gl.uniformMatrix4fv(ptLocs.uView, false, mat4Transform(-camX * 0.5, -camY * 0.4 + scrollRatio * 1.1, 0, 0, t * 0.02, 0));
    gl.uniform1f(ptLocs.uTime, t);
    gl.uniform1f(ptLocs.uDpr, dpr);

    gl.bindBuffer(gl.ARRAY_BUFFER, particles.vbo);
    gl.enableVertexAttribArray(ptLocs.aPos);
    gl.vertexAttribPointer(ptLocs.aPos, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(ptLocs.aCol);
    gl.vertexAttribPointer(ptLocs.aCol, 4, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(ptLocs.aSize);
    gl.vertexAttribPointer(ptLocs.aSize, 1, gl.FLOAT, false, 36, 28);
    gl.enableVertexAttribArray(ptLocs.aPhase);
    gl.vertexAttribPointer(ptLocs.aPhase, 1, gl.FLOAT, false, 36, 32);
    gl.drawArrays(gl.POINTS, 0, particles.count);

    // 2. رسم الأدوات المكتبية ثلاثية الأبعاد (أقلام، مساطر، مساحات، أوراق، كتب)
    gl.enable(gl.DEPTH_TEST);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(meshProg);
    gl.uniformMatrix4fv(meshLocs.uProj, false, proj);
    gl.uniform1f(meshLocs.uLightMode, isLightTheme ? 1.0 : 0.0);

    for (const item of floatingItems) {
      const floatY = Math.sin(t * 0.55 + item.p) * item.bob;
      const depthFactor = Math.max(0.35, 1.0 + item.z / 16.0);
      const px = item.x - camX * depthFactor * 1.1;
      const py = item.y + floatY - camY * depthFactor * 0.9 + scrollRatio * 0.95;

      const model = mat4Transform(
        px, py, item.z,
        item.rx + Math.sin(t * item.spd + item.p) * 0.16,
        item.ry + t * item.spd * 0.65,
        item.rz + Math.cos(t * item.spd + item.p) * 0.14,
        item.sx, item.sy, item.sz
      );

      gl.bindBuffer(gl.ARRAY_BUFFER, item.mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.mesh.ibo);
      gl.enableVertexAttribArray(meshLocs.aPos);
      gl.vertexAttribPointer(meshLocs.aPos, 3, gl.FLOAT, false, 44, 0);
      gl.enableVertexAttribArray(meshLocs.aNorm);
      gl.vertexAttribPointer(meshLocs.aNorm, 3, gl.FLOAT, false, 44, 12);
      gl.enableVertexAttribArray(meshLocs.aCol);
      gl.vertexAttribPointer(meshLocs.aCol, 4, gl.FLOAT, false, 44, 24);
      gl.enableVertexAttribArray(meshLocs.aGlow);
      gl.vertexAttribPointer(meshLocs.aGlow, 1, gl.FLOAT, false, 44, 40);

      gl.uniformMatrix4fv(meshLocs.uModel, false, model);
      gl.drawElements(gl.TRIANGLES, item.mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    if (!reducedMotion) {
      raf = requestAnimationFrame(render);
    }
  }

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    running = false;
    if (raf) cancelAnimationFrame(raf);
  });

  window.Scene3D = {
    start() {
      if (!running) {
        running = true;
        raf = requestAnimationFrame(render);
      }
    },
    pause() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
    }
  };

  raf = requestAnimationFrame(render);
})();
