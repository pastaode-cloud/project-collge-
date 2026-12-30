/**
 * البزونة البيضاء المجسمة ثلاثية/رباعية الأبعاد (WebGL 3D + 4D Aura)
 * لون أبيض ناصع بإضاءة ثلاثية الأبعاد، تركض بحركة أرجل واقعية وذيل مرن،
 * تتجول بحرية تامة في الموقع، تصعد فوق العناوين، وتلقي تعليقات فكاهية للزبون.
 */
(() => {
  const HIDE_KEY = 'lib_cat_hidden_v1';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const JOKES_WANDER = [
    'أفتر بالموقع براحتي… مالي خُلك ألحگ الماوس طول اليوم 😼',
    'مياو~ جاي تطبع ملزمة لو كاعد تتفرج؟ 😹',
    'هاا، مبين امتحانك باجر ومستعجل! 🏃‍♂️💨',
    'أخيراً طالب مرتب يرفع ملزمته أونلاين 😂',
    'مياو! لا تنسى تختار عدد النسخ والألوان 😸',
    'أني البزونة البيضاء… أتمشى بالكلية بكيف كيفي ✨'
  ];

  const JOKES_CLIMB = [
    'صعدت فوك الكلام حتى أشوف شگاعد تقرا 👀',
    'خوش قعدة فوك العنوان! المنظر من هنا يجنن 🐱',
    'فوك الحروف ثلاثية الأبعاد الدنيا أحلى 😹',
    'هلا بالتربية الأساسية! أقرأ وياكم؟ 📚'
  ];

  const JOKES_CLICK = [
    'ههههه شفت الشقلبة الـ 3D؟ لا تدغدغني! 😹',
    'ميااااو! ضغطت عليه، هسه أدزلك حظ حلو بالامتحان 🍀',
    'ها شكو؟ تريدني أطبع ويا أبو المكتبة؟ 😼',
    'كافي ضحك يلا ارفع ملزمتك قبل الزحمة 😂'
  ];

  const JOKES_PEEK = [
    'شدتحرك بالماوس؟ حسّيت بيك 👀',
    'هاي المرة لحگتك بس لأن عجبني أتمشى يمك 🐾'
  ];

  let rootEl = null;
  let avatarEl = null;
  let canvasEl = null;
  let bubbleEl = null;
  let toggleBtn = null;
  let gl = null;
  let renderer = null;

  let enabled = true;
  let started = false;
  let rafId = 0;

  // حالة الحركة الحرة المستقلة
  let catX = Math.max(90, window.innerWidth * 0.24);
  let catY = Math.max(150, window.innerHeight * 0.56);
  let targetX = catX;
  let targetY = catY;
  let yaw = 0.55;
  let targetYaw = 0.55;
  let pitch = 0;
  let walkPhase = 0;
  let isMoving = false;
  let isSitting = false;
  let jumpSpin = 0;
  let mode = 'wander'; // wander | climb | peek | rest

  let nextDecisionAt = performance.now() + 2400;
  let nextJokeAt = performance.now() + 3000;
  let nextPeekAllowedAt = performance.now() + 9000;
  let bubbleTimer = 0;
  let laughTimer = 0;
  let lastTick = performance.now();
  let lastPointerPos = { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };

  try {
    enabled = localStorage.getItem(HIDE_KEY) !== '1';
  } catch {
    enabled = true;
  }

  function pickRandom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  // =================== مصفوفات 3D وبناء المجسم ===================
  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      for (let r = 0; r < 4; r++) {
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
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

  function createSphereGeometry(latBands, lonBands, r, col, glow = 0) {
    const verts = [];
    const idx = [];
    for (let lat = 0; lat <= latBands; lat++) {
      const theta = (lat * Math.PI) / latBands;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      for (let lon = 0; lon <= lonBands; lon++) {
        const phi = (lon * 2 * Math.PI) / lonBands;
        const nx = Math.cos(phi) * sinT;
        const ny = cosT;
        const nz = Math.sin(phi) * sinT;
        verts.push(nx * r, ny * r, nz * r, nx, ny, nz, col[0], col[1], col[2], col[3], glow);
      }
    }
    for (let lat = 0; lat < latBands; lat++) {
      for (let lon = 0; lon < lonBands; lon++) {
        const a = lat * (lonBands + 1) + lon;
        const b = a + lonBands + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
  }

  function createConeGeometry(segs, radius, height, col, glow = 0) {
    const verts = [];
    const idx = [];
    const tipY = height * 0.72;
    const baseY = -height * 0.28;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const nx = Math.cos(a), nz = Math.sin(a);
      verts.push(nx * radius, baseY, nz * radius, nx * 0.85, 0.45, nz * 0.85, ...col, glow);
      verts.push(0, tipY, 0, nx * 0.85, 0.55, nz * 0.85, ...col, glow);
    }
    for (let i = 0; i < segs; i++) {
      const p = i * 2;
      idx.push(p, p + 1, p + 2, p + 2, p + 1, p + 3);
    }
    return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
  }

  function createTorusGeometry(majorR, minorR, majorSegs, minorSegs, colA, colB, glow = 1.0) {
    const verts = [];
    const idx = [];
    for (let i = 0; i <= majorSegs; i++) {
      const u = (i / majorSegs) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      const mix = 0.5 + 0.5 * Math.sin(u * 2);
      const col = [
        colA[0] * mix + colB[0] * (1 - mix),
        colA[1] * mix + colB[1] * (1 - mix),
        colA[2] * mix + colB[2] * (1 - mix),
        colA[3]
      ];
      for (let j = 0; j <= minorSegs; j++) {
        const v = (j / minorSegs) * Math.PI * 2;
        const cv = Math.cos(v), sv = Math.sin(v);
        const x = (majorR + minorR * cv) * cu;
        const y = minorR * sv;
        const z = (majorR + minorR * cv) * su;
        const nx = cv * cu, ny = sv, nz = cv * su;
        verts.push(x, y, z, nx, ny, nz, ...col, glow);
      }
    }
    for (let i = 0; i < majorSegs; i++) {
      for (let j = 0; j < minorSegs; j++) {
        const a = i * (minorSegs + 1) + j;
        const b = a + minorSegs + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
  }

  function initWebGLCat(canvas) {
    const ctx = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!ctx) return null;
    gl = ctx;

    // ملاحظة: توحيد precision mediump float في الشادرين ضروري لنجاح الربط في WebGL 1
    const VS = `
      precision mediump float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec4 aCol;
      attribute float aGlow;
      uniform mat4 uProj;
      uniform mat4 uModel;
      uniform float uTime;
      uniform float uMorph;
      varying vec3 vNorm;
      varying vec3 vPos;
      varying vec4 vCol;
      varying float vGlow;
      void main() {
        vec3 p = aPos;
        if (uMorph > 0.5) {
          p.y += sin(uTime * 3.5 + p.x * 2.5 + p.z * 2.5) * 0.06;
        }
        vec4 world = uModel * vec4(p, 1.0);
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
      uniform float uTime;
      uniform float uLightMode;
      varying vec3 vNorm;
      varying vec3 vPos;
      varying vec4 vCol;
      varying float vGlow;
      void main() {
        vec3 N = normalize(vNorm);
        vec3 V = normalize(-vPos);
        vec3 L1 = normalize(vec3(0.65, 0.95, 0.85));
        vec3 L2 = normalize(vec3(-0.85, -0.25, 0.55));

        float diff1 = max(dot(N, L1), 0.0);
        float diff2 = max(dot(N, L2), 0.0) * 0.42;
        vec3 H = normalize(L1 + V);
        float spec = pow(max(dot(N, H), 0.0), 26.0) * 0.45;
        float rim = pow(1.0 - max(dot(N, V), 0.0), 2.3);

        // تظليل ناعم يحفظ تفاصيل المجسم الأبيض بالوضعين الداكن والفاتح
        vec3 shadeTint = mix(vec3(0.55, 0.66, 0.84), vec3(0.45, 0.55, 0.72), uLightMode);
        vec3 ambient = vCol.rgb * shadeTint * 0.52;
        vec3 diffuse = vCol.rgb * (0.72 * diff1 + diff2);
        vec3 holo = mix(vec3(0.4, 0.94, 0.88), vec3(1.0, 0.68, 0.25), 0.5 + 0.5 * sin(uTime * 2.2 + vPos.y * 2.4));
        vec3 lit = ambient + diffuse + vec3(spec) + holo * rim * (0.42 - uLightMode * 0.16);
        vec3 finalRgb = mix(lit, vCol.rgb * 1.18 + holo * 0.22, vGlow);
        gl_FragColor = vec4(clamp(finalRgb, 0.0, 1.0), vCol.a);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Cat shader compile error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    }

    const vShader = compile(gl.VERTEX_SHADER, VS);
    const fShader = compile(gl.FRAGMENT_SHADER, FS);
    if (!vShader || !fShader) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vShader);
    gl.attachShader(prog, fShader);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('Cat program link error:', gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);

    const locs = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNorm: gl.getAttribLocation(prog, 'aNorm'),
      aCol: gl.getAttribLocation(prog, 'aCol'),
      aGlow: gl.getAttribLocation(prog, 'aGlow'),
      uProj: gl.getUniformLocation(prog, 'uProj'),
      uModel: gl.getUniformLocation(prog, 'uModel'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uMorph: gl.getUniformLocation(prog, 'uMorph'),
      uLightMode: gl.getUniformLocation(prog, 'uLightMode')
    };

    function uploadMesh(geom) {
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, geom.verts, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geom.idx, gl.STATIC_DRAW);
      return { vbo, ibo, count: geom.idx.length };
    }

    // ألوان البزونة البيضاء الواقعية بلمسة مجسمة ثلاثية الأبعاد
    const WHITE_FUR = [0.97, 0.98, 1.0, 1.0];
    const CREAM_BELLY = [1.0, 0.99, 0.96, 1.0];
    const PINK_INNER = [1.0, 0.64, 0.74, 1.0];
    const GOLD_BELL = [1.0, 0.72, 0.25, 1.0];
    const CYAN_COLLAR = [0.10, 0.75, 0.72, 1.0];

    const meshes = {
      body: uploadMesh(createSphereGeometry(16, 22, 0.85, WHITE_FUR, 0.0)),
      chest: uploadMesh(createSphereGeometry(14, 18, 0.68, CREAM_BELLY, 0.0)),
      haunch: uploadMesh(createSphereGeometry(12, 16, 0.65, WHITE_FUR, 0.0)),
      head: uploadMesh(createSphereGeometry(18, 24, 0.78, WHITE_FUR, 0.0)),
      cheek: uploadMesh(createSphereGeometry(10, 14, 0.34, CREAM_BELLY, 0.0)),
      nose: uploadMesh(createSphereGeometry(8, 10, 0.12, PINK_INNER, 0.15)),
      earOuter: uploadMesh(createConeGeometry(12, 0.30, 0.68, WHITE_FUR, 0.0)),
      earInner: uploadMesh(createConeGeometry(10, 0.17, 0.46, PINK_INNER, 0.1)),
      eyeGlow: uploadMesh(createSphereGeometry(10, 14, 0.17, [0.32, 0.92, 0.86, 1.0], 0.85)),
      pupil: uploadMesh(createSphereGeometry(8, 10, 0.09, [0.03, 0.05, 0.12, 1.0], 0.0)),
      collar: uploadMesh(createTorusGeometry(0.56, 0.08, 24, 10, CYAN_COLLAR, [0.23, 0.43, 1.0, 1.0], 0.2)),
      bell: uploadMesh(createSphereGeometry(8, 10, 0.14, GOLD_BELL, 0.5)),
      legUpper: uploadMesh(createSphereGeometry(10, 14, 0.25, WHITE_FUR, 0.0)),
      paw: uploadMesh(createSphereGeometry(10, 14, 0.22, CREAM_BELLY, 0.0)),
      tailSeg: uploadMesh(createSphereGeometry(8, 12, 0.15, WHITE_FUR, 0.0)),
      ring4D: uploadMesh(createTorusGeometry(1.95, 0.045, 42, 10, [0.40, 0.94, 0.88, 0.72], [1.0, 0.68, 0.25, 0.72], 0.95))
    };

    const STRIDE = 44;

    function drawMesh(mesh, modelMat, morph = 0) {
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vbo);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ibo);
      gl.enableVertexAttribArray(locs.aPos);
      gl.vertexAttribPointer(locs.aPos, 3, gl.FLOAT, false, STRIDE, 0);
      gl.enableVertexAttribArray(locs.aNorm);
      gl.vertexAttribPointer(locs.aNorm, 3, gl.FLOAT, false, STRIDE, 12);
      gl.enableVertexAttribArray(locs.aCol);
      gl.vertexAttribPointer(locs.aCol, 4, gl.FLOAT, false, STRIDE, 24);
      gl.enableVertexAttribArray(locs.aGlow);
      gl.vertexAttribPointer(locs.aGlow, 1, gl.FLOAT, false, STRIDE, 40);

      gl.uniformMatrix4fv(locs.uModel, false, modelMat);
      gl.uniform1f(locs.uMorph, morph);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
    }

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const proj = mat4Perspective(Math.PI / 4.0, 1, 0.5, 25);

    return {
      render(timeSec, state) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const size = (144 * dpr) | 0;
        if (canvas.width !== size || canvas.height !== size) {
          canvas.width = size;
          canvas.height = size;
          gl.viewport(0, 0, size, size);
        }

        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniformMatrix4fv(locs.uProj, false, proj);
        gl.uniform1f(locs.uTime, timeSec);
        gl.uniform1f(locs.uLightMode, document.documentElement.dataset.theme === 'light' ? 1.0 : 0.0);

        // حركة الركض السلسة للبزونة (وثبة مرنة + تقوس الظهر)
        const runCycle = state.walkPhase * 2.8;
        const bounceY = state.isMoving
          ? Math.abs(Math.sin(runCycle)) * 0.22
          : Math.sin(timeSec * 2.2) * 0.04;
        const runPitch = state.isMoving ? Math.cos(runCycle) * 0.14 : 0;
        const jumpY = Math.sin(state.jumpSpin * Math.PI) * 0.72;
        const spinY = state.jumpSpin * Math.PI * 2;
        const tiltZ = state.isMoving ? Math.sin(runCycle) * 0.06 : 0;

        const root = mat4Transform(
          0, 0.14 + bounceY + jumpY, -7.8,
          state.pitch * 0.35 + runPitch, state.yaw + spinY, tiltZ,
          1.0, 1.0, 1.0
        );

        // 1. الجسم الانسيابي (صدر + ظهر + ورك)
        drawMesh(meshes.body, mat4Mul(root, mat4Transform(0, 0.04, 0, 0, 0, 0, 0.84, 0.78, 1.48)));
        drawMesh(meshes.chest, mat4Mul(root, mat4Transform(0, 0.14, 0.62, 0, 0, 0, 0.92, 0.92, 0.92)));
        drawMesh(meshes.haunch, mat4Mul(root, mat4Transform(0, 0.08, -0.68, 0, 0, 0, 0.94, 0.92, 0.95)));

        // طوق أنيق مع جرس ذهبي
        drawMesh(meshes.collar, mat4Mul(root, mat4Transform(0, 0.66, 0.76, 0.95, 0, 0, 1, 1, 1)));
        drawMesh(meshes.bell, mat4Mul(root, mat4Transform(0, 0.38, 1.24, 0, 0, 0, 1, 1, 1)));

        // 2. الرأس والوجه والآذان
        const headBob = state.laughing ? Math.sin(timeSec * 16) * 0.15 : Math.sin(timeSec * 2.0) * 0.05;
        const headMat = mat4Mul(
          root,
          mat4Transform(0, 1.12, 0.92, headBob - runPitch * 0.5, Math.sin(timeSec * 0.85) * 0.16, state.laughing ? 0.1 : 0, 1, 1, 1)
        );
        drawMesh(meshes.head, headMat);
        drawMesh(meshes.cheek, mat4Mul(headMat, mat4Transform(-0.22, -0.18, 0.58, 0, 0, 0, 0.95, 0.75, 0.8)));
        drawMesh(meshes.cheek, mat4Mul(headMat, mat4Transform(0.22, -0.18, 0.58, 0, 0, 0, 0.95, 0.75, 0.8)));
        drawMesh(meshes.nose, mat4Mul(headMat, mat4Transform(0, -0.08, 0.82, 0, 0, 0, 1.1, 0.85, 0.9)));

        // الأذنان المدببتان
        drawMesh(meshes.earOuter, mat4Mul(headMat, mat4Transform(-0.46, 0.72, 0.02, 0.1, 0, 0.36, 1, 1, 0.72)));
        drawMesh(meshes.earInner, mat4Mul(headMat, mat4Transform(-0.45, 0.68, 0.11, 0.1, 0, 0.36, 1, 1, 0.72)));
        drawMesh(meshes.earOuter, mat4Mul(headMat, mat4Transform(0.46, 0.72, 0.02, 0.1, 0, -0.36, 1, 1, 0.72)));
        drawMesh(meshes.earInner, mat4Mul(headMat, mat4Transform(0.45, 0.68, 0.11, 0.1, 0, -0.36, 1, 1, 0.72)));

        // العيون السماوية المضيئة
        const blinkCycle = timeSec % 4.0;
        const eyeScaleY = state.laughing ? 0.3 : (blinkCycle < 0.16 ? 0.15 : 1.0);
        drawMesh(meshes.eyeGlow, mat4Mul(headMat, mat4Transform(-0.30, 0.12, 0.69, 0, 0, state.laughing ? 0.25 : 0, 1, eyeScaleY, 0.65)));
        drawMesh(meshes.eyeGlow, mat4Mul(headMat, mat4Transform(0.30, 0.12, 0.69, 0, 0, state.laughing ? -0.25 : 0, 1, eyeScaleY, 0.65)));
        if (!state.laughing && eyeScaleY > 0.4) {
          drawMesh(meshes.pupil, mat4Mul(headMat, mat4Transform(-0.30, 0.12, 0.78, 0, 0, 0, 1, 1.15, 0.6)));
          drawMesh(meshes.pupil, mat4Mul(headMat, mat4Transform(0.30, 0.12, 0.78, 0, 0, 0, 1, 1.15, 0.6)));
        }

        // 3. الأرجل الأربع بحركة ركض حقيقية (فخذ + مخلب)
        const frontSwing = state.isMoving ? Math.sin(runCycle) * 0.55 : 0;
        const backSwing = state.isMoving ? -Math.sin(runCycle + 0.45) * 0.58 : 0;

        // الأماميتان
        const flHip = mat4Mul(root, mat4Transform(-0.42, -0.38, 0.72, frontSwing, 0, 0, 1, 1, 1));
        drawMesh(meshes.legUpper, mat4Mul(flHip, mat4Transform(0, -0.24, 0, 0, 0, 0, 0.85, 1.45, 0.85)));
        drawMesh(meshes.paw, mat4Mul(flHip, mat4Transform(0, -0.58, 0.12, 0, 0, 0, 0.95, 0.75, 1.25)));

        const frHip = mat4Mul(root, mat4Transform(0.42, -0.38, 0.72, frontSwing * 0.85 + (state.isMoving ? 0.25 : 0), 0, 0, 1, 1, 1));
        drawMesh(meshes.legUpper, mat4Mul(frHip, mat4Transform(0, -0.24, 0, 0, 0, 0, 0.85, 1.45, 0.85)));
        drawMesh(meshes.paw, mat4Mul(frHip, mat4Transform(0, -0.58, 0.12, 0, 0, 0, 0.95, 0.75, 1.25)));

        // الخلفيتان
        const blHip = mat4Mul(root, mat4Transform(-0.46, -0.36, -0.78, backSwing, 0, 0, 1, 1, 1));
        drawMesh(meshes.legUpper, mat4Mul(blHip, mat4Transform(0, -0.24, 0, 0, 0, 0, 0.95, 1.5, 0.95)));
        drawMesh(meshes.paw, mat4Mul(blHip, mat4Transform(0, -0.58, 0.14, 0, 0, 0, 0.98, 0.75, 1.3)));

        const brHip = mat4Mul(root, mat4Transform(0.46, -0.36, -0.78, backSwing * 0.85 - (state.isMoving ? 0.25 : 0), 0, 0, 1, 1, 1));
        drawMesh(meshes.legUpper, mat4Mul(brHip, mat4Transform(0, -0.24, 0, 0, 0, 0, 0.95, 1.5, 0.95)));
        drawMesh(meshes.paw, mat4Mul(brHip, mat4Transform(0, -0.58, 0.14, 0, 0, 0, 0.98, 0.75, 1.3)));

        // 4. الذيل الأبيض الطويل المقوّس (8 مفاصل متحركة)
        for (let s = 0; s < 8; s++) {
          const u = s / 7;
          const sway = Math.sin(timeSec * 4.2 - u * 1.6) * (0.12 + u * 0.36);
          const arch = Math.sin(u * 1.8) * 0.55;
          const tx = sway;
          const ty = 0.22 + u * 1.05;
          const tz = -1.25 - arch;
          const sc = 1.05 - u * 0.38;
          drawMesh(meshes.tailSeg, mat4Mul(root, mat4Transform(tx, ty, tz, 0, 0, 0, sc, sc, sc)));
        }

        // 5. حلقة الطاقة رباعية الأبعاد أسفل البزونة
        const ringMat = mat4Transform(
          0, -0.62 + bounceY * 0.4 + jumpY, -7.8,
          1.35 + Math.sin(timeSec * 1.1) * 0.12, timeSec * 1.15, Math.cos(timeSec * 0.9) * 0.12,
          1, 1, 1
        );
        drawMesh(meshes.ring4D, ringMat, 1.0);
      }
    };
  }

  function createCatDOM() {
    if (rootEl) return;

    rootEl = document.createElement('div');
    rootEl.id = 'cat-buddy';
    rootEl.className = 'cat-buddy is-hidden';
    rootEl.setAttribute('aria-hidden', 'true');

    bubbleEl = document.createElement('div');
    bubbleEl.className = 'cat-bubble';

    avatarEl = document.createElement('button');
    avatarEl.type = 'button';
    avatarEl.className = 'cat-avatar';
    avatarEl.tabIndex = -1;
    avatarEl.setAttribute('aria-label', 'بزونة المكتبة البيضاء ثلاثية الأبعاد');

    canvasEl = document.createElement('canvas');
    canvasEl.className = 'cat-3d-canvas';
    canvasEl.width = 144;
    canvasEl.height = 144;
    avatarEl.appendChild(canvasEl);

    renderer = initWebGLCat(canvasEl);

    avatarEl.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpSpin = 1.0;
      laughWithJoke(pickRandom(JOKES_CLICK));
    });

    rootEl.appendChild(bubbleEl);
    rootEl.appendChild(avatarEl);
    document.body.appendChild(rootEl);
  }

  function showBubble(text, ms = 4400) {
    if (!bubbleEl || !enabled || !started) return;
    bubbleEl.textContent = text;
    bubbleEl.classList.add('is-visible');
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      bubbleEl?.classList.remove('is-visible');
    }, ms);
  }

  function laughWithJoke(text) {
    if (!rootEl || !enabled || !started) return;
    rootEl.classList.add('is-laughing');
    showBubble(text, 4500);
    clearTimeout(laughTimer);
    laughTimer = setTimeout(() => {
      rootEl?.classList.remove('is-laughing');
    }, 2000);
  }

  function pickTextTargetToClimb() {
    const selectors = '#page-title, #order-title, #tracking-title, .step-pill h2, .card-head h2';
    const candidates = Array.from(document.querySelectorAll(selectors)).filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 40 && rect.top > 95 && rect.top < window.innerHeight - 100;
    });
    if (!candidates.length) return null;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const rect = chosen.getBoundingClientRect();
    const x = Math.min(
      window.innerWidth - 78,
      Math.max(78, rect.left + rect.width * (0.2 + Math.random() * 0.6))
    );
    const y = Math.max(96, rect.top - 16);
    return { x, y };
  }

  function pickRandomWanderPoint() {
    const padX = 90;
    const minY = 120;
    const maxY = Math.max(minY + 80, window.innerHeight - 110);
    return {
      x: padX + Math.random() * Math.max(100, window.innerWidth - padX * 2),
      y: minY + Math.random() * (maxY - minY)
    };
  }

  function chooseNextAutonomousGoal(now) {
    const roll = Math.random();
    if (roll < 0.42) {
      const perch = pickTextTargetToClimb();
      if (perch) {
        targetX = perch.x;
        targetY = perch.y;
        mode = 'climb';
        isSitting = false;
        nextDecisionAt = now + 5200 + Math.random() * 3500;
        if (Math.random() < 0.7) laughWithJoke(pickRandom(JOKES_CLIMB));
        return;
      }
    }

    if (roll < 0.82) {
      const pt = pickRandomWanderPoint();
      targetX = pt.x;
      targetY = pt.y;
      mode = 'wander';
      isSitting = false;
      nextDecisionAt = now + 3800 + Math.random() * 3200;
      return;
    }

    mode = 'rest';
    isSitting = true;
    targetX = catX;
    targetY = catY;
    targetYaw = (Math.random() - 0.5) * 0.6;
    nextDecisionAt = now + 3000 + Math.random() * 2400;
  }

  function updateToggleUI() {
    if (!toggleBtn) return;
    toggleBtn.setAttribute('aria-pressed', String(enabled));
    toggleBtn.textContent = enabled ? '🐱 إخفاء البزونة' : '🐱 إظهار البزونة';
  }

  function setVisibility(show) {
    enabled = show;
    try {
      localStorage.setItem(HIDE_KEY, enabled ? '0' : '1');
    } catch {
      // تجاهل
    }
    updateToggleUI();

    if (!rootEl) return;
    if (enabled && started) {
      rootEl.classList.remove('is-hidden');
      laughWithJoke('رجعتلكم بالثري دي! مياو~ 😸');
      if (!rafId) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    } else {
      rootEl.classList.add('is-hidden');
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }
  }

  function tick(now) {
    if (!enabled || !started || !rootEl) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.05, (now - lastTick) / 1000);
    lastTick = now;

    if (!reducedMotion && now > nextDecisionAt) {
      chooseNextAutonomousGoal(now);
    }

    if (now > nextJokeAt) {
      nextJokeAt = now + 9000 + Math.random() * 5500;
      if (!bubbleEl.classList.contains('is-visible')) {
        laughWithJoke(pickRandom(JOKES_WANDER));
      }
    }

    const dx = targetX - catX;
    const dy = targetY - catY;
    const dist = Math.hypot(dx, dy);

    if (dist > 6 && !reducedMotion) {
      const speed = mode === 'climb' ? 155 : 140;
      const step = Math.min(dist, speed * dt);
      catX += (dx / dist) * step;
      catY += (dy / dist) * step;
      walkPhase += dt * 4.5;
      isMoving = true;

      // تدوير البزونة ثلاثياً نحو اتجاه ركضها
      targetYaw = Math.atan2(dx, 95) * 1.35;
      pitch = Math.max(-0.28, Math.min(0.28, -dy * 0.004));
    } else {
      isMoving = false;
      const lookDx = lastPointerPos.x - catX;
      targetYaw = Math.max(-0.65, Math.min(0.65, lookDx / 350));
      pitch += (0 - pitch) * 0.08;
    }

    yaw += (targetYaw - yaw) * 0.1;
    if (jumpSpin > 0) {
      jumpSpin = Math.max(0, jumpSpin - dt * 1.45);
    }

    const safeX = Math.min(window.innerWidth - 78, Math.max(78, catX));
    const safeY = Math.min(window.innerHeight - 102, Math.max(104, catY));
    catX = safeX;
    catY = safeY;

    rootEl.style.transform = `translate3d(${(safeX - 72).toFixed(1)}px, ${(safeY - 72).toFixed(1)}px, 0)`;
    rootEl.classList.toggle('is-near-left', safeX < 145);
    rootEl.classList.toggle('is-near-right', safeX > window.innerWidth - 145);

    if (renderer) {
      renderer.render(now / 1000, {
        yaw,
        pitch,
        walkPhase,
        isMoving,
        isSitting,
        jumpSpin,
        laughing: rootEl.classList.contains('is-laughing')
      });
    }

    if (!reducedMotion || jumpSpin > 0) {
      rafId = requestAnimationFrame(tick);
    }
  }

  function start() {
    createCatDOM();
    started = true;
    updateToggleUI();

    if (enabled) {
      rootEl.classList.remove('is-hidden');
      setTimeout(() => {
        if (enabled && started) {
          laughWithJoke('أهلاً! أني البزونة البيضاء الـ 3D، أفتر بالموقع براحتي 😸');
        }
      }, 650);

      lastTick = performance.now();
      if (!rafId) rafId = requestAnimationFrame(tick);
    }
  }

  function init() {
    toggleBtn = document.getElementById('cat-toggle-btn');
    updateToggleUI();

    toggleBtn?.addEventListener('click', () => setVisibility(!enabled));

    window.addEventListener('pointermove', (e) => {
      lastPointerPos = { x: e.clientX, y: e.clientY };
      if (!enabled || !started || reducedMotion) return;

      const now = performance.now();
      if (now > nextPeekAllowedAt && !isMoving && Math.random() < 0.08) {
        nextPeekAllowedAt = now + 15000 + Math.random() * 8000;
        const offsetX = e.clientX > window.innerWidth - 115 ? -80 : 80;
        targetX = e.clientX + offsetX;
        targetY = Math.max(100, Math.min(window.innerHeight - 90, e.clientY - 12));
        mode = 'peek';
        nextDecisionAt = now + 3400;
        laughWithJoke(pickRandom(JOKES_PEEK));
      }
    }, { passive: true });

    window.addEventListener('fileattached', () => {
      jumpSpin = 1.0;
      laughWithJoke('عاشت ايدك! خوش ملف، هسه أبو المكتبة يجهزه 😻');
    });

    const appShell = document.getElementById('app-shell');
    if (appShell && !appShell.classList.contains('is-locked')) {
      start();
    } else {
      window.addEventListener('siteentered', start, { once: true });
    }
  }

  window.CatBuddy = Object.freeze({
    start,
    say: laughWithJoke
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
