import { ref, onMounted, onBeforeUnmount, watch } from 'vue';
import { woodTexture } from '../woodTexture.js';

/**
 * «Живой вид» — фотореалистичный 3D (WebGL, three.js): объёмные профили со скруглёнными кромками и усами 45°,
 * материалы с физическим освещением (пластик с глянцем, ламинация с текстурой и рельефом волокон, стекло с преломлением
 * и отражением, металл ручек и петель), свет окружения, мягкие тени, окно в стене с откосом и подоконником.
 * Библиотека грузится только при открытии режима. Вращение — мышью / пальцем, колесо — приближение.
 */
const LIP = 16;      // губка створки изнутри, мм (как на чертеже)
const BEAD = 22;     // штапик, мм
const SEAL = 5;

export default {
  name: 'PhotoView',
  props: { geometry: { type: Object, required: true }, view: { type: String, default: 'in' } },
  template: `
    <div class="photo3d" ref="wrap">
      <div v-if="loading" class="photo3d__msg">Готовим живой вид…</div>
      <div v-if="error" class="photo3d__msg photo3d__msg--err">{{ error }}</div>
      <div class="photo3d__hint muted small">тяните — повернуть · колесо — ближе / дальше · двойной щелчок — прямо</div>
    </div>
  `,
  setup(props) {
    const wrap = ref(null), loading = ref(true), error = ref('');
    let T, RBG, renderer, scene, camera, controls, raf = 0, ro, disposed = false, built = null;
    let focus = null;   // габарит изделия для камеры у эркера / угла: центр, ширина, ближний к комнате край
    const disposables = [];
    const keep = (x) => (disposables.push(x), x);

    async function init() {
      if (props.geometry?.shape) { loading.value = false; error.value = 'Живой вид пока строится для прямоугольных изделий — для фигурных (арка, трапеция) используйте «3D»'; return; }
      try {
        T = await import('three');
        const [{ OrbitControls }, { RoomEnvironment }, { RoundedBoxGeometry }] = await Promise.all([
          import('three/addons/controls/OrbitControls.js'),
          import('three/addons/environments/RoomEnvironment.js'),
          import('three/addons/geometries/RoundedBoxGeometry.js'),
        ]);
        if (disposed) return;
        RBG = RoundedBoxGeometry;
        const el = wrap.value;
        renderer = new T.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
        renderer.setPixelRatio(Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)));
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 0.92;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;
        el.prepend(renderer.domElement);
        scene = new T.Scene();
        scene.background = new T.Color('#e9e6e1');
        const pm = new T.PMREMGenerator(renderer);
        scene.environment = keep(pm.fromScene(new RoomEnvironment(renderer), 0.04).texture);
        scene.environmentIntensity = 0.5;
        camera = new T.PerspectiveCamera(28, 1, 80, 30000);

        controls = new OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.minPolarAngle = Math.PI * 0.22;
        controls.maxPolarAngle = Math.PI * 0.7;
        renderer.domElement.addEventListener('dblclick', () => frame(true));
        ro = new ResizeObserver(resize);
        ro.observe(el);
        await build();
        resize();
        frame(true);
        loading.value = false;
        const tick = () => { raf = requestAnimationFrame(tick); controls.update(); renderer.render(scene, camera); };
        tick();
      } catch (e) {
        loading.value = false;
        error.value = 'Живой вид не загрузился: ' + e.message;
      }
    }

    function resize() {
      if (!renderer || !wrap.value) return;
      const w = wrap.value.clientWidth, h = Math.max(320, wrap.value.clientHeight);
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = h + 'px';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }

    /** Камера — прямо на изделие (чуть сверху и сбоку), чтобы окно целиком помещалось. */
    function frame(reset) {
      const g = props.geometry, W = g.width, H = g.height;
      const out = props.view === 'out';
      const f = focus || { x: 0, z: 0, w: W, near: 0, side: 0.18 };
      const fit = Math.max(f.w / camera.aspect, H) * 1.25 / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const dist = Math.max(1300, fit * 0.86) + f.near;
      if (reset) {
        camera.position.set(f.x + (out ? 1 : -1) * dist * f.side, dist * 0.08, f.z + (out ? -1 : 1) * dist);
        controls.target.set(f.x, -H * 0.03, f.z);
        controls.minDistance = dist * 0.35;
        controls.maxDistance = dist * 2.5;
        controls.minAzimuthAngle = out ? Math.PI - 1.2 : -1.2;
        controls.maxAzimuthAngle = out ? Math.PI + 1.2 : 1.2;
        if (out) { controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; }
        controls.update();
      }
    }

    // ---------- Материалы ----------
    const texLoader = () => new T.TextureLoader();
    function woodMaps(hex) {
      const w = woodTexture(hex);
      const mk = (url, rx, ry) => {
        const t = keep(texLoader().load(url));
        t.colorSpace = T.SRGBColorSpace;
        t.wrapS = t.wrapT = T.RepeatWrapping;
        t.repeat.set(rx, ry);
        t.anisotropy = 8;
        return t;
      };
      const bump = (url, rx, ry) => { const t = mk(url, rx, ry); t.colorSpace = T.NoColorSpace; return t; };
      return { h: mk(w.h, 1 / w.w, 1 / w.hgt), v: mk(w.v, 1 / w.hgt, 1 / w.w), hb: bump(w.h, 1 / w.w, 1 / w.hgt), vb: bump(w.v, 1 / w.hgt, 1 / w.w) };
    }
    /** Лицевой материал стороны: цвет / плёнка с текстурой (рельеф волокон — по той же текстуре). */
    function faceMats(hex, wood) {
      if (wood) {
        const m = woodMaps(hex);
        const mat = (map, bump) => keep(new T.MeshPhysicalMaterial({ map, color: '#d9c8b4', bumpMap: bump, bumpScale: 0.02, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4 }));
        return { h: mat(m.h, m.hb), v: mat(m.v, m.vb) };
      }
      const light = new T.Color(hex).getHSL({}).l > 0.85;
      const mat = keep(new T.MeshPhysicalMaterial({ color: light ? '#f2f1ec' : hex, roughness: light ? 0.3 : 0.38, clearcoat: light ? 0.55 : 0.35, clearcoatRoughness: 0.25 }));
      return { h: mat, v: mat };
    }

    // ---------- Геометрия ----------
    async function build() {
      const g = props.geometry;
      const W = g.width, H = g.height, D = +g.depth || 58;
      const X = (x) => x - W / 2, Y = (y) => H / 2 - y;
      const root = new T.Group();
      built = root;
      focus = null;
      let into = root;              // куда добавляются детали (у эркера — группа блока)
      const inMats = faceMats(g.color_in || '#f4f5f2', g.texture_in === 'wood');
      const outMats = faceMats(g.color_out || g.color_in || '#f4f5f2', g.texture_out === 'wood');
      const core = keep(new T.MeshPhysicalMaterial({ color: g.core_hex || '#f1f3f4', roughness: 0.45, clearcoat: 0.15 }));

      /** Кольцо профиля: 4 трапеции на ус; t — толщина (или [верх, низ, лево, право]). */
      function ring(r, t, z0, z1, mats, bevel = 3.2) {
        const [tt, tb, tl, tr] = Array.isArray(t) ? t : [t, t, t, t];
        const x0 = X(r.x), x1 = X(r.x + r.w), yT = Y(r.y), yB = Y(r.y + r.h);
        const sides = {
          t: [[x0, yT], [x1, yT], [x1 - tr, yT - tt], [x0 + tl, yT - tt]],
          b: [[x0, yB], [x0 + tl, yB + tb], [x1 - tr, yB + tb], [x1, yB]],
          l: [[x0, yT], [x0 + tl, yT - tt], [x0 + tl, yB + tb], [x0, yB]],
          r: [[x1, yT], [x1, yB], [x1 - tr, yB + tb], [x1 - tr, yT - tt]],
        };
        for (const [k, pts] of Object.entries(sides)) {
          if ((k === 't' && tt <= 0) || (k === 'b' && tb <= 0) || (k === 'l' && tl <= 0) || (k === 'r' && tr <= 0)) continue;
          slab(pts, z0, z1, k === 't' || k === 'b' ? mats.h : mats.v, bevel);
        }
      }
      /** Плита: контур в плоскости XY, глубина по Z; кромки скруглены фаской. */
      function slab(pts, z0, z1, mat, bevel = 3.2) {
        const sh = new T.Shape(pts.map(([x, y]) => new T.Vector2(x, y)));
        const depth = Math.max(0.5, z1 - z0 - 2 * bevel);
        const geo = keep(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 4, curveSegments: 2 }));
        const m = new T.Mesh(geo, [mat, mat]); // видимые бока — тоже в плёнке (у ламинации) — без белой каймы у стекла
        m.position.z = z0 + bevel;
        m.castShadow = m.receiveShadow = true;
        into.add(m);
        return m;
      }
      const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
      /** Профиль в две половины по глубине: изнутри — цвет изнутри, снаружи — снаружи. */
      function ring2(r, t, zIn, zOut) {
        ring(r, t, 0, zIn, inMats);
        ring(r, t, zOut, 0, outMats);
      }

      // Рамы и импосты (глубина системы, в комнату — +Z)
      for (const f of g.frames?.length ? g.frames : [{ x: 0, y: 0, w: W, h: H, frame_h: g.frame_h }]) ring2(f, f.frame_h || g.frame_h, D / 2, -D / 2);
      for (const m of g.mullions || []) {
        const t = m.t ?? g.mullion_h;
        const r = m.dir === 'v' ? { x: m.x1 - t / 2, y: m.y1 - 1, w: t, h: m.y2 - m.y1 + 2 } : { x: m.x1 - 1, y: m.y1 - t / 2, w: m.x2 - m.x1 + 2, h: t };
        const mats = m.dir === 'v' ? { h: inMats.v, v: inMats.v } : { h: inMats.h, v: inMats.h };
        const matsO = m.dir === 'v' ? { h: outMats.v, v: outMats.v } : { h: outMats.h, v: outMats.h };
        slab(rect(X(r.x), Y(r.y), X(r.x + r.w), Y(r.y + r.h)), 0, D / 2 - 2, (m.dir === 'v' ? mats.v : mats.h));
        slab(rect(X(r.x), Y(r.y), X(r.x + r.w), Y(r.y + r.h)), -D / 2 + 2, 0, (m.dir === 'v' ? matsO.v : matsO.h));
      }

      // Створки: губка изнутри шире расчётного размера (как на чертеже), стоят перед рамой
      const sashes = (g.cells || []).filter((c) => c.sash);
      const near = LIP + 12;
      const lip = (c) => {
        const s = c.sash, others = sashes.filter((o) => o !== c).map((o) => o.sash);
        const oy = (o) => o.y < s.y + s.h && o.y + o.h > s.y, ox = (o) => o.x < s.x + s.w && o.x + o.w > s.x;
        return {
          l: !others.some((o) => oy(o) && (Math.abs(o.x + o.w - s.x) < near || (o.x < s.x && o.x + o.w > s.x))),
          r: !others.some((o) => oy(o) && (Math.abs(o.x - (s.x + s.w)) < near || (o.x < s.x + s.w && o.x + o.w > s.x + s.w))),
          t: !others.some((o) => ox(o) && Math.abs(o.y + o.h - s.y) < near),
          b: !others.some((o) => ox(o) && Math.abs(o.y - (s.y + s.h)) < near),
        };
      };
      const sashFront = D / 2 + 12;
      const gapMat = keep(new T.MeshStandardMaterial({ color: '#2a2d31', roughness: 0.9 }));
      for (const c of sashes) {
        const s = c.sash, sh = c.sash_h ?? g.sash_h, k = lip(c);
        const v = { x: s.x - (k.l ? LIP : 0), y: s.y - (k.t ? LIP : 0) };
        v.w = s.x + s.w + (k.r ? LIP : 0) - v.x; v.h = s.y + s.h + (k.b ? LIP : 0) - v.y;
        const t = [s.y + sh - v.y, v.y + v.h - (s.y + s.h - sh), s.x + sh - v.x, v.x + v.w - (s.x + s.w - sh)];
        ring(v, t, sashFront - 24, sashFront, inMats, 4);                 // губка и лицо створки
        ring({ x: v.x - 2, y: v.y - 2, w: v.w + 4, h: v.h + 4 }, 3, D / 2 + 0.6, sashFront - 3, { h: gapMat, v: gapMat }, 0);
        ring(s, sh, -D / 2 + 6, sashFront - 24, outMats, 1.5);            // тело створки в проёме
      }

      // Заполнения: стекло, уплотнитель, штапик, дистанционная рамка
      const sealMat = keep(new T.MeshStandardMaterial({ color: g.acc?.seal || '#1f2226', roughness: 0.85 }));
      const glassMat = (gl) => keep(new T.MeshPhysicalMaterial({
        color: gl?.tint || '#dfeeea', metalness: 0, roughness: 0.02, transmission: 1, thickness: 6, ior: 1.5,
        specularIntensity: 0.8, envMapIntensity: 0.45,
      }));
      const panelMat = keep(new T.MeshPhysicalMaterial({ color: g.panel_in || '#f4f5f2', roughness: 0.4, clearcoat: 0.2 }));
      for (const c of g.cells || []) {
        const front = c.sash ? sashFront - 2 : D / 2 - 1;
        const zG = c.sash ? sashFront - 30 : 2;
        for (const p of c.parts || []) {
          const r = p.rect;
          if (!r) continue;
          const panel = p.glass?.kind === 'panel';
          const geo = keep(new T.BoxGeometry(r.w + 2 * SEAL - 1, r.h + 2 * SEAL - 1, 22));
          const pane = new T.Mesh(geo, panel ? panelMat : glassMat(p.glass));
          pane.position.set(X(r.x + r.w / 2), Y(r.y + r.h / 2), zG);
          pane.receiveShadow = true;
          root.add(pane);
          ring({ x: r.x - SEAL, y: r.y - SEAL, w: r.w + 2 * SEAL, h: r.h + 2 * SEAL }, SEAL + 1, zG + 14, front - 1.5, { h: sealMat, v: sealMat }, 0.8);
          ring({ x: r.x - BEAD, y: r.y - BEAD, w: r.w + 2 * BEAD, h: r.h + 2 * BEAD }, BEAD - SEAL, zG + 14, front, inMats, 2.5);
        }
      }

      // Фурнитура: ручки и петли
      const hHex = g.acc?.handle || '#f4f5f7';
      const metal = (hex) => {
        const { h, s: sat, l } = new T.Color(hex).getHSL({});
        if (h > 0.07 && h < 0.18 && sat > 0.3 && l > 0.35) return { color: '#e0b552', metalness: 1, roughness: 0.16, clearcoat: 0.8, clearcoatRoughness: 0.08 }; // золото / латунь
        if (h > 0.05 && h < 0.18 && sat > 0.12) return { color: hex, metalness: 0.85, roughness: 0.3, clearcoat: 0.4 };               // бронза, коричневая
        if (l > 0.85) return { color: hex, metalness: 0.05, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 };              // белая эмаль
        if (l > 0.6) return { color: '#d4d8dc', metalness: 1, roughness: 0.18, clearcoat: 0.5 };                                     // серебро / хром
        return { color: hex, metalness: 0.6, roughness: 0.35, clearcoat: 0.5 };                                                     // чёрная, тёмная
      };
      const handleMat = keep(new T.MeshPhysicalMaterial(metal(hHex)));
      const hingeMat = keep(new T.MeshPhysicalMaterial(metal(g.acc?.hinge_cover || '#eef0f2')));
      for (const c of sashes) {
        if (c.passive || c.type === 'fixed') continue;
        const s = c.sash, sh = c.sash_h ?? g.sash_h, k = lip(c);
        let h = s.handle;
        if (!h) h = c.type === 'tilt' ? { x: s.x + s.w / 2, y: s.y + sh / 2, o: 'h' } : { x: c.type.endsWith('_l') ? s.x + s.w - sh / 2 : s.x + sh / 2, y: s.y + s.h / 2, o: 'v' };
        // По центру видимого профиля створки (с губкой)
        const vis = h.o === 'v' ? (h.x < s.x + s.w / 2 ? -(k.l ? LIP : 0) : (k.r ? LIP : 0)) / 2 : -(k.t ? LIP : 0) / 2;
        const hx = h.o === 'v' ? h.x + vis : h.x, hy = h.o === 'v' ? h.y : h.y + vis;
        const grp = new T.Group();
        const rose = new T.Mesh(keep(new RBG(30, 78, 11, 4, 4)), handleMat);
        rose.position.z = 5.5;
        const neck = new T.Mesh(keep(new T.CylinderGeometry(12, 13, 26, 24)), handleMat);
        neck.rotation.x = Math.PI / 2; neck.position.z = 22;
        const lever = new T.Mesh(keep(new T.CapsuleGeometry(9, 104, 6, 16)), handleMat);
        lever.position.set(0, -52, 36); lever.scale.set(1.15, 1, 0.8);
        for (const m of [rose, neck, lever]) { m.castShadow = true; grp.add(m); }
        grp.position.set(X(hx), Y(hy), sashFront);
        if (h.o === 'h') grp.rotation.z = Math.PI / 2;
        if (!c.type.startsWith('door')) root.add(grp);
        const vx0 = s.x - (k.l ? LIP : 0), vx1 = s.x + s.w + (k.r ? LIP : 0), vy1 = s.y + s.h + (k.b ? LIP : 0);
        for (const hn of s.hinges || []) {
          const vert = hn.o !== 'h';
          const ex = vert ? (hn.x < s.x + s.w / 2 ? vx0 : vx1) : hn.x;
          const ey = vert ? hn.y : vy1;
          const m = new T.Mesh(keep(new RBG(vert ? 20 : 92, vert ? 92 : 20, 18, 3, 6)), hingeMat);
          m.position.set(X(ex), Y(ey), D / 2 + 9);       // на стыке: половина на раме, половина на створке
          m.castShadow = m.receiveShadow = true;
          root.add(m);
        }
      }

      // Соединители блоков: эркер / угол верхнего уровня — ось поворота (как в «3D»), остальные — вставка между рамами
      const hs = (g.connectors || [])
        .filter((j) => (j.path ?? '') === '' && j.dir === 'v' && (j.kind === 'bay' || j.kind === 'corner'))
        .map((j) => ({ j, x: j.x + j.w / 2, a: Math.max(90, Math.min(180, +j.angle || (j.kind === 'corner' ? 90 : 135))) }))
        .sort((p, q) => p.x - q.x);
      for (const j of g.connectors || []) {
        if (hs.some((h) => h.j === j) || j.w <= 0 || j.h <= 0) continue;
        const k = j.dir === 'v' ? 'v' : 'h', r = rect(X(j.x), Y(j.y), X(j.x + j.w), Y(j.y + j.h));
        slab(r, 0, D / 2 - 2, inMats[k]);
        slab(r, -D / 2 + 2, 0, outMats[k]);
      }
      // Повороты: угол внутри помещения = angle, эркер выпуклый на улицу (дальние края — к комнате), всё изделие симметрично
      const turns = hs.map((h) => (-(180 - h.a) * Math.PI) / 180);
      let blocks = null;
      if (hs.length) {
        const abs = [0];
        turns.forEach((t, i) => abs.push(abs[i] + t));
        const center = -(Math.min(...abs) + Math.max(...abs)) / 2;
        const R = (xmm, t) => new T.Matrix4().makeTranslation(X(xmm), 0, 0)
          .multiply(new T.Matrix4().makeRotationY(t)).multiply(new T.Matrix4().makeTranslation(-X(xmm), 0, 0));
        const chain = (n) => hs.slice(0, n).reduce((m, h, i) => m.multiply(R(h.x, turns[i])), R(W / 2, center));
        const group = (m) => { const o = new T.Group(); o.matrixAutoUpdate = false; o.matrix.copy(m); root.add(o); return o; };
        // Каждая деталь — в блок по центру её габарита
        const parts = root.children.slice(), bb = new T.Box3(), c = new T.Vector3();
        blocks = hs.concat([null]).map((_, n) => group(chain(n)));
        for (const o of parts) {
          bb.setFromObject(o).getCenter(c);
          blocks[hs.filter((h) => X(h.x) < c.x).length].add(o);
        }
        // Стойка соединителя на оси: полуцилиндры (изнутри / снаружи), закрывает стык повёрнутых рам
        hs.forEach((h, n) => {
          const j = h.j, o = group(chain(n).multiply(R(h.x, turns[n] / 2)));
          const r = Math.hypot(Math.max(j.w, 20) / 2, D / 2) + 1;
          for (const [mat, th0] of [[inMats.v, -Math.PI / 2], [outMats.v, Math.PI / 2]]) {
            const m = new T.Mesh(keep(new T.CylinderGeometry(r, r, j.h, 40, 1, false, th0, Math.PI)), mat);
            m.position.set(X(h.x), Y(j.y + j.h / 2), 0);
            m.castShadow = m.receiveShadow = true;
            o.add(m);
          }
        });
        root.updateMatrixWorld(true);
        const box = new T.Box3().setFromObject(root), mid = box.getCenter(new T.Vector3());
        focus = { x: mid.x, z: mid.z, w: box.max.x - box.min.x, near: (box.max.z - box.min.z) / 2, side: 0.05 };
      }

      // Стена с откосами, подоконник, вид за окном. У эркера / угла стена и подоконник — по кускам в плоскости каждого блока
      const wallMat = keep(new T.MeshStandardMaterial({ color: '#efe9e1', roughness: 0.92 }));
      // Откос изнутри: у плоского окна 26 см; у эркера / угла — мелкий, иначе глубокая ниша в углу закрывает створки
      const rv = hs.length ? 60 : 260;
      const M = Math.max(W, H) * 1.6 + 2500, wz0 = -D / 2 - 140, wz1 = D / 2 + rv;
      const wall = (x0, y0, x1, y1) => { const m = new T.Mesh(keep(new T.BoxGeometry(x1 - x0, y1 - y0, wz1 - wz0)), wallMat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (wz0 + wz1) / 2); m.receiveShadow = m.castShadow = true; into.add(m); };
      const ox = W / 2 + 10, oy = H / 2 + 10;
      const sillMat = keep(new T.MeshPhysicalMaterial({ color: g.acc?.sill || '#f7f7f5', roughness: 0.3, clearcoat: 0.5 }));
      // Снаружи у оси блоки расходятся клином — кусок стены продлеваем за ось на ус (изнутри куски перекрываются)
      const miter = (i) => (i < 0 || i >= hs.length ? 0 : -wz0 * Math.tan(Math.abs(turns[i]) / 2) + 0.5);
      for (let n = 0; n <= hs.length; n++) {
        into = blocks ? blocks[n] : root;
        const first = n === 0, last = n === hs.length, dy = (n % 2) * 0.6; // сдвиг на доли мм — без мерцания на стыке кусков
        const xa = first ? -ox - M : X(hs[n - 1].x) - miter(n - 1), xb = last ? ox + M : X(hs[n].x) + miter(n);
        wall(xa, oy + dy, xb, oy + M); wall(xa, -oy - M, xb, -oy - dy);
        if (first) wall(-ox - M, -oy, -ox, oy);
        if (last) wall(ox, -oy, ox + M, oy);
        // Подоконник (изнутри)
        const sx0 = first ? -W / 2 - 80 : X(hs[n - 1].x), sx1 = last ? W / 2 + 80 : X(hs[n].x);
        const sill = new T.Mesh(keep(new RBG(sx1 - sx0, 22, rv + 40, 3, 4)), sillMat);
        sill.position.set((sx0 + sx1) / 2, -H / 2 - 11 - dy, D / 2 - 10 + (rv + 40) / 2);
        sill.castShadow = sill.receiveShadow = true;
        into.add(sill);
      }
      into = root;
      // За окном — небо и дальний план (виден сквозь стекло)
      const sky = document.createElement('canvas');
      sky.width = 16; sky.height = 256;
      const sc = sky.getContext('2d'), gr = sc.createLinearGradient(0, 0, 0, 256);
      gr.addColorStop(0, '#7fb2e5'); gr.addColorStop(0.55, '#cfe3f2'); gr.addColorStop(0.62, '#b9c7b0'); gr.addColorStop(1, '#8e9a84');
      sc.fillStyle = gr; sc.fillRect(0, 0, 16, 256);
      const skyTex = keep(new T.CanvasTexture(sky)); skyTex.colorSpace = T.SRGBColorSpace;
      const back = new T.Mesh(keep(new T.PlaneGeometry(W * 6 + 8000, H * 4 + 6000)), keep(new T.MeshBasicMaterial({ map: skyTex })));
      back.position.z = -6000;
      root.add(back);
      const front = back.clone(); front.material = keep(new T.MeshStandardMaterial({ color: '#e8e2d9', roughness: 1 }));
      front.position.z = 9000; front.rotation.y = Math.PI;
      root.add(front);

      // Свет: окружение + солнце сверху-слева с мягкой тенью + рассеянный
      const sun = new T.DirectionalLight('#fff1dc', 2.8);
      const out = props.view === 'out';
      sun.position.set(-W * 1.5 - 800, H * 1.3 + 600, (out ? -1 : 1) * Math.max(W, H) * 0.9);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      const sz = Math.max(W, H) * 0.9;
      Object.assign(sun.shadow.camera, { left: -sz, right: sz, top: sz, bottom: -sz, near: 10, far: 12000 });
      sun.shadow.bias = -0.0006;
      sun.shadow.normalBias = 2.5;
      sun.shadow.radius = 4;
      const fill = new T.DirectionalLight('#dfe8ff', 0.35);
      fill.position.set(W * 1.2, H * 0.2, (out ? -1 : 1) * Math.max(W, H));
      root.add(fill);
      root.add(sun);
      root.add(new T.HemisphereLight('#f4f7ff', '#b9ab98', 0.16));
      scene.add(root);
    }

    async function rebuild() {
      if (!scene) return;
      if (built) { scene.remove(built); built = null; }
      for (const d of disposables.splice(0)) d.dispose?.();
      await build();
      frame(true);
    }
    watch(() => [props.geometry, props.view], rebuild);
    onMounted(init);
    onBeforeUnmount(() => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro?.disconnect();
      controls?.dispose();
      for (const d of disposables) d.dispose?.();
      renderer?.dispose();
      renderer?.domElement?.remove();
    });
    return { wrap, loading, error };
  },
};
