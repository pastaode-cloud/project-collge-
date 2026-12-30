(() => {
  const $ = id => document.getElementById(id), i = $('i'), m = $('m'), b = document.body;
  let step = 0, timer, mx = 0, my = 0, blink = 0, no = 0, fails = 0, idle;
  try { if (localStorage.getItem('lib_theme_v1') !== 'light') b.className = 'night'; } catch (e) {}
  let talk = 0;
  const say = text => { $('say').textContent = text; talk = performance.now() + 1100; };
  const lazy = [['ها وين رحت؟ نمت؟', 'يمعود الملازم تنتظرك', 'أني بومة وسهرانة، بس مو هلگد'], ['ناسي الرمز؟ لا تخاف ما أباوع', 'اكتبه، عيوني مسدودة', 'إيدي تعبت وأني مغمضة']];
  let n = 0;
  const wait = () => { clearTimeout(idle); if (step > 1) return; idle = setTimeout(() => { say(lazy[step][n++ % 3]); wait(); }, 8000); };
  i.addEventListener('input', () => { wait(); if (i.value.length === 1) say(step ? 'ما أشوف شي والله' : 'إي كمل، دا أشوفك'); });
  const oops = text => { say(text); no = performance.now() + 900; wait(); };
  wait();
  $('sw').onclick = () => {
    clearTimeout(timer);
    const toDay = b.classList.contains('night');
    b.className = 'dusk';
    timer = setTimeout(() => b.className = toDay ? '' : 'night', 1100);
    try { localStorage.setItem('lib_theme_v1', toDay ? 'light' : 'dark'); } catch (e) {}
  };
  $('f1').onsubmit = e => {
    e.preventDefault();
    const v = i.value.trim();
    if (step === 0) {
      if (!/^07\d{9}$/.test(v)) { m.textContent = 'الرقم 11 مرتبة ويبدي بـ 07'; oops('هذا رقم لو لغز؟ 🤨'); return; }
      step = 1; i.value = ''; i.type = 'password'; i.maxLength = 4; i.placeholder = '••••';
      i.setAttribute('aria-label', 'الرمز'); m.textContent = 'اكتب رمزك، البومة ما تباوع'; $('go').textContent = 'دخول'; i.focus(); say('غمضت! اكتب رمزك'); wait();
    } else if (step === 1) {
      if (!/^\d{4}$/.test(v)) { m.textContent = 'الرمز 4 أرقام'; oops('أربع أرقام يا بطل'); return; }
      if (v !== '1234') { m.textContent = 'رمز المعاينة: 1234'; i.value = ''; oops(['غلط! منو إنت؟ 🤨', 'هم غلط! ركز شوية', 'لك حتى أني حافظته'][Math.min(fails++, 2)]); return; }
      say('عاشت ايدك! تفضل 🎉'); clearTimeout(idle);
      step = 2;
      try { sessionStorage.setItem('owl_ok', '1'); } catch (e) {}
      setTimeout(() => location.replace('index.html'), 1800); $('t').textContent = 'تفضل'; m.textContent = 'جارٍ الدخول…'; i.hidden = true; $('go').textContent = 'دخول الموقع';
    } else location.replace('index.html');
  };
  if (!window.THREE) return;
  const T = THREE, c = $('owl');
  let r;
  try { r = new T.WebGLRenderer({canvas: c, alpha: true, antialias: true}); } catch (e) { return; }
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, .8, .1, 50);
  cam.position.set(0, .4, 9); cam.lookAt(0, -.05, 0);
  scene.add(new T.HemisphereLight(0xffffff, 0x6b5a4c, .75));
  const sun = new T.DirectionalLight(0xfff1de, .7); sun.position.set(-3, 4, 5); sun.castShadow = true; scene.add(sun);
  const rim = new T.DirectionalLight(0xff9a55, .45); rim.position.set(4, 1, -3); scene.add(rim);
  const mat = (color, roughness = .7) => new T.MeshStandardMaterial({color, roughness});
  const white = mat(0xeee7dd), wingM = mat(0xd3c6b5), orange = mat(0xe8962e, .5), amber = mat(0xf0a52b, .25), dark = mat(0x15100c, .1);
  const ball = new T.SphereGeometry(1, 40, 32);
  function add(parent, geo, material, p, s = [1, 1, 1]) {
    const o = new T.Mesh(geo, material); o.position.set(...p); o.scale.set(...s); o.castShadow = true; parent.add(o); return o;
  }
  const owl = new T.Group(), head = new T.Group(); scene.add(owl); owl.add(head);
  add(owl, ball, white, [0, -.65, 0], [1.05, 1.1, .92]);
  head.position.y = .55;
  add(head, ball, white, [0, 0, 0], [1.02, .85, .9]);
  for (const x of [-1, 1]) add(head, new T.ConeGeometry(.27, .6, 24), white, [x * .66, .72, 0]).rotation.z = -x * .5;
  const eyes = [], pupils = [], lids = [];
  for (const x of [-1, 1]) {
    const eye = new T.Group(); eye.position.set(x * .39, .08, .8); head.add(eye); eyes.push(eye);
    add(eye, ball, amber, [0, 0, 0], [.31, .31, .17]);
    const p = new T.Group(); eye.add(p); pupils.push(p);
    add(p, ball, dark, [0, 0, .13], [.17, .17, .09]);
    add(p, ball, mat(0xffffff, .2), [.06, .07, .22], [.045, .045, .02]);
    const lid = add(head, new T.TorusGeometry(.2, .03, 8, 24, Math.PI), dark, [x * .39, .04, .95]); lid.visible = false; lids.push(lid);
  }
  add(head, new T.ConeGeometry(.15, .38, 20), orange, [0, -.2, 1]).rotation.x = 2.75;
  const jaw = add(head, new T.ConeGeometry(.09, .2, 16), orange, [0, -.3, .94]); jaw.rotation.x = 2.5;
  const wings = [-1, 1].map(x => ({x, o: add(owl, ball, wingM, [x, -.6, .1], [.27, .72, .48])}));
  const leaf = new T.Shape();
  leaf.moveTo(0, .15); leaf.quadraticCurveTo(.4, -.25, 0, -1); leaf.quadraticCurveTo(-.4, -.25, 0, .15);
  const leafGeo = new T.ShapeGeometry(leaf, 5);
  const leafMat = new T.MeshStandardMaterial({roughness: .9, side: T.DoubleSide});
  function plume(parent, list, colors) {
    const mesh = new T.InstancedMesh(leafGeo, leafMat, list.length), M = new T.Matrix4();
    const a = new T.Color(colors[0]), z = new T.Color(colors[1]);
    list.forEach(([pos, n, dir, len], k) => {
      const y = dir.clone().normalize().negate();
      const up = n.clone().addScaledVector(y, -n.dot(y)).normalize();
      M.makeBasis(new T.Vector3().crossVectors(y, up), y, up).scale(new T.Vector3(len, len, len)).setPosition(pos);
      mesh.setMatrixAt(k, M);
      mesh.setColorAt(k, a.clone().lerp(z, Math.random() < .12 ? 1 : Math.random() * .35));
    });
    mesh.receiveShadow = true; parent.add(mesh);
  }
  function coat(count, center, radii, len, skipFace) {
    const list = [], C = new T.Vector3(...center);
    for (let k = 0; k < count; k++) {
      const y = 1 - 2 * (k + .5) / count, q = Math.sqrt(1 - y * y), g = k * 2.39996;
      const s = new T.Vector3(Math.cos(g) * q, y, Math.sin(g) * q);
      if (skipFace && s.z > .55 && Math.abs(s.y) < .6) continue;
      const n = new T.Vector3(s.x / radii[0], s.y / radii[1], s.z / radii[2]).normalize();
      const down = new T.Vector3(0, -1, 0).addScaledVector(n, n.y);
      if (down.lengthSq() < .01) down.set(0, 0, -1);
      const dir = down.normalize().addScaledVector(n, .22);
      const pos = s.clone().multiply(new T.Vector3(...radii)).add(C).addScaledVector(n, .02);
      list.push([pos, n, dir, len * (.8 + Math.random() * .4)]);
    }
    return list;
  }
  plume(owl, coat(750, [0, -.65, 0], [1.05, 1.1, .92], .25), [0xf1eadf, 0x9c7f62]);
  plume(head, coat(600, [0, 0, 0], [1.02, .85, .9], .2, true), [0xf6f1e8, 0xa88b6c]);
  for (const {o} of wings) plume(o, coat(150, [0, 0, 0], [1, 1, 1], .48), [0xc9b497, 0x6e5540]);
  const face = [];
  for (const x of [-1, 1]) for (let k = 0; k < 44; k++) {
    const g = k / 44 * Math.PI * 2, d = new T.Vector3(Math.cos(g), Math.sin(g), 0);
    face.push([new T.Vector3(x * .39, .08, .84).addScaledVector(d, .29), new T.Vector3(0, 0, 1), d.clone().setZ(-.25), .24]);
  }
  plume(head, face, [0xfffaf2, 0xc7a985]);
  let glance = 0, tilt = 0, ruffle = 0;
  const life = () => {
    glance = (Math.random() - .5) * .1; tilt = Math.random() < .35 ? (Math.random() - .5) * .45 : 0;
    if (Math.random() < .25) ruffle = performance.now() + 700;
    setTimeout(life, 900 + Math.random() * 2200);
  };
  life();
  for (const x of [-1, 1]) for (const k of [-1, 0, 1]) add(owl, ball, orange, [x * .42 + k * .13, -1.74, .5], [.08, .08, .24]);
  const floor = new T.Mesh(new T.PlaneGeometry(8, 8), new T.ShadowMaterial({opacity: .22}));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.82; floor.receiveShadow = true; scene.add(floor);
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  setInterval(() => { blink = 1; setTimeout(() => blink = 0, 140); }, 3600);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const to = (v, t, k = .12) => v + (t - v) * k;
  function frame(ms) {
    requestAnimationFrame(frame);
    const w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.floor(w * r.getPixelRatio())) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    const t = calm ? 0 : ms / 1000, typing = document.activeElement === i, hide = step === 1, happy = step === 2;
    owl.position.y = Math.sin(t * 1.8) * .025 + (happy && !calm ? Math.abs(Math.sin(t * 5)) * .12 : 0);
    const breath = 1 + Math.sin(t * 2.2) * .018;
    owl.scale.set(breath, 1 / Math.sqrt(breath), breath);
    jaw.rotation.x = 2.5 - (ms < talk && !calm ? Math.abs(Math.sin(ms / 70)) * .45 : 0);
    owl.rotation.y = to(owl.rotation.y, .2 + (hide ? 0 : mx * .3), .05);
    head.rotation.y = ms < no ? Math.sin(ms / 60) * .35 : to(head.rotation.y, hide ? 0 : typing ? .35 : mx * .7);
    head.rotation.x = to(head.rotation.x, typing && !hide ? .22 : my * .25);
    head.rotation.z = to(head.rotation.z, happy ? Math.sin(t * 3) * .1 : hide || calm ? 0 : tilt, .08);
    for (const p of pupils) p.position.x = to(p.position.x, typing && step === 0 ? (i.value.length - 5) * .014 : calm ? 0 : glance, .3);
    for (const e of eyes) { e.scale.y = to(e.scale.y, happy || blink ? .06 : 1, .4); e.visible = !happy; }
    for (const l of lids) l.visible = happy;
    for (const {x, o} of wings) {
      o.position.x = to(o.position.x, hide ? x * .42 : x);
      o.position.y = to(o.position.y, hide ? .6 : -.6);
      o.position.z = to(o.position.z, hide ? 1.15 : .1);
      o.scale.set(to(o.scale.x, hide ? .4 : .27), to(o.scale.y, hide ? .5 : .72), to(o.scale.z, hide ? .14 : .48));
      o.rotation.z = to(o.rotation.z, hide ? x * .4 : happy ? x * (.7 + Math.sin(t * 9) * .35) : x * (.12 + (ms < ruffle && !calm ? Math.abs(Math.sin(ms / 60)) * .3 : 0)), .25);
    }
    r.render(scene, cam);
  }
  requestAnimationFrame(frame);
})();
