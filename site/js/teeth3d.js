// Lotus Dental: interactive 3D teeth (upper + lower jaw), built from shapes in code (no model file).
// Loaded only when the "Where does it hurt?" section comes near the screen. Uses three.js (js/three.module.min.js).
import * as THREE from './three.module.min.js';

const SORE = 0xF6A3A8, TOOTH_TOY = 0xFFFFFF, TOOTH = 0xFBF6EC, GUM = 0xF2A0B4, GUM_SORE = 0xC72E52, LIME = 0xB0E018, RED = 0xFF2E55, YELLOW = 0xE2C27A;

// tooth shapes, from the middle of the mouth to the back: [kind, width, depth, height]
const KINDS = [
  ['incisor', 0.62, 0.40, 1.02], ['incisor', 0.52, 0.38, 0.94], ['canine', 0.56, 0.52, 0.98],
  ['premolar', 0.54, 0.62, 0.86], ['premolar', 0.54, 0.62, 0.84],
  ['molar', 0.80, 0.80, 0.76], ['molar', 0.76, 0.78, 0.74], ['wisdom', 0.70, 0.74, 0.70]
];
const PROFILES = {
  incisor: [[0.001, -0.32], [0.30, -0.32], [0.38, 0], [0.46, 0.38], [0.48, 0.78], [0.44, 0.95], [0.001, 1.0]],
  canine: [[0.001, -0.32], [0.30, -0.32], [0.40, 0], [0.47, 0.36], [0.45, 0.72], [0.32, 0.93], [0.001, 1.02]],
  premolar: [[0.001, -0.32], [0.31, -0.32], [0.41, 0], [0.48, 0.3], [0.49, 0.6], [0.40, 0.84], [0.18, 0.92], [0.001, 0.86]],
  molar: [[0.001, -0.32], [0.32, -0.32], [0.42, 0], [0.49, 0.3], [0.50, 0.6], [0.45, 0.82], [0.28, 0.9], [0.001, 0.8]]
};
PROFILES.wisdom = PROFILES.molar;
const CHUNKY = [[0.001, -0.32], [0.34, -0.32], [0.45, 0], [0.5, 0.25], [0.5, 0.58], [0.45, 0.8], [0.3, 0.9], [0.001, 0.93]];

function toothGeometry(kind, longRoots, chunky, segs = 40) {
  const prof = chunky ? CHUNKY : longRoots ? [[0.001, -1.25], [0.14, -1.18], [0.3, -0.55]].concat(PROFILES[kind].slice(2)) : PROFILES[kind];
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), segs);
  if (!chunky && (kind === 'molar' || kind === 'wisdom' || kind === 'premolar')) { // cusps on the biting surface
    const p = g.attributes.position, n = kind === 'premolar' ? 1 : 2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > 0.55) p.setY(i, y + 0.07 * Math.cos(n * 2 * Math.atan2(z, x)) * Math.min(1, Math.hypot(x, z) / 0.4));
    }
  }
  g.computeVertexNormals();
  return g;
}

// the dental arch: rounded front, straighter sides. Returns points spaced by distance.
function makeArch(scale) {
  const pts = [];
  for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI / 2; pts.push(new THREE.Vector3(2.05 * Math.sin(a), 0, 1.9 * Math.cos(a))); }
  for (let i = 1; i <= 24; i++) pts.push(new THREE.Vector3(2.05 + 0.18 * i / 24, 0, -2.25 * i / 24));
  pts.forEach(p => p.multiplyScalar(scale));
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const at = s => { // point + tangent at distance s from the middle
    let i = 1; while (i < len.length - 1 && len[i] < s) i++;
    const t = (s - len[i - 1]) / (len[i] - len[i - 1]);
    return { p: pts[i - 1].clone().lerp(pts[i], Math.min(1, Math.max(0, t))), t: pts[i].clone().sub(pts[i - 1]).normalize() };
  };
  return { at, pts };
}

// four looks to choose from: gloss (shiny model), clay (soft matte), xray (see-through with nerves), chart (dental chart from above)
// mark = how a picked tooth looks: 'fill' (turns lime, dark outline), 'outline' (thick pink outline), 'pin' (lime + a pink pin in front)
export function createTeeth(canvas, { reduce = false, style = 'gloss', mark = 'fill' } = {}) {
  const S = style, PLAY = ['buddy', 'toy', 'plush', 'jelly', 'lowpoly', 'float', 'mouth', 'balloon'].includes(style), PAPER = style === 'paper', BALLOON = style === 'balloon', LOTUS = style === 'lotus', FLOATY = style === 'float' || BALLOON, LOW = style === 'lowpoly', FLOAT = style === 'float', MOUTH = style === 'mouth', NOIR = style === 'noir', PREMIUM = style === 'porcelain' || NOIR;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xf6d3dd, style === 'toy' || style === 'buddy' ? 2.1 : style === 'plush' ? 1.5 : style === 'jelly' || LOW ? 1.6 : style === 'clay' ? 1.7 : style === 'xray' ? 0.9 : 1.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.7); key.position.set(2.5, 5, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0xffd6e2, 0.8); rim.position.set(-4, 1.5, -5); scene.add(rim);
  if (BALLOON || LOTUS) studioEnv(false);
  if (PAPER) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 4; key.shadow.bias = -0.0006; Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 }); key.position.set(-2, 6, 7); key.intensity = 2.2; }
  function studioEnv(dark) {
    const pm = new THREE.PMREMGenerator(renderer), studio = new THREE.Scene();
    studio.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: dark ? 0x1a1420 : 0xd9d2c8, side: THREE.BackSide })));
    [[0, 8, 4, 10, 4, 3.2], [-8, 3, 3, 4, 8, 1.6], [8, 2, -2, 4, 8, 1.2], [0, -2, 9, 12, 2, dark ? 0.5 : 1.2]].forEach(([x, y, z, w, h, i]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(i), side: THREE.DoubleSide }));
      p.position.set(x, y, z); p.lookAt(0, 0, 0); studio.add(p);
    });
    scene.environment = pm.fromScene(studio, 0.035).texture;
  }
  if (PREMIUM) { // studio look: soft-box reflections, real shadows, a coloured rim light
    studioEnv(NOIR);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0008;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
    key.intensity = NOIR ? 1.4 : 1.9; rim.color.set(NOIR ? 0xB0E018 : 0xffe2ea); rim.intensity = NOIR ? 2.4 : 0.9;
    renderer.toneMappingExposure = NOIR ? 1.0 : 0.95;
  }

  const root = new THREE.Group(); scene.add(root);
  // upper jaw hangs from a hinge at the back, so it can lift (mouth opens) to show the lower teeth
  const hinge = new THREE.Group(); hinge.position.set(0, 1.05, -2.9); root.add(hinge);
  const upper = new THREE.Group(); upper.position.set(0, 0.2, 2.9); hinge.add(upper);
  const lower = new THREE.Group(); lower.position.set(0, -1.25, 0); root.add(lower);

  const geos = {}; Object.keys(PROFILES).forEach(k => (geos[k] = PAPER ? paperGeo(k) : toothGeometry(k, S === 'xray', PLAY, LOW ? 7 : 40)));
  // paper-cut tooth: a flat card with a soft bevelled edge, shaped by tooth type
  function paperGeo(kind) {
    const g = new THREE.Shape(); g.moveTo(-0.44, -0.3); g.lineTo(-0.47, 0.6);
    if (kind === 'incisor') { g.quadraticCurveTo(-0.48, 1.0, -0.2, 1.0); g.lineTo(0.2, 1.0); g.quadraticCurveTo(0.48, 1.0, 0.47, 0.6); }
    else if (kind === 'canine') { g.quadraticCurveTo(-0.4, 0.9, 0, 1.12); g.quadraticCurveTo(0.4, 0.9, 0.47, 0.6); }
    else { g.quadraticCurveTo(-0.48, 0.95, -0.24, 0.95); g.quadraticCurveTo(-0.08, 0.95, 0, 0.84); g.quadraticCurveTo(0.08, 0.95, 0.24, 0.95); g.quadraticCurveTo(0.48, 0.95, 0.47, 0.6); }
    g.lineTo(0.44, -0.3); g.lineTo(-0.44, -0.3);
    const e = new THREE.ExtrudeGeometry(g, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 18 });
    e.translate(0, 0, -0.07); e.computeVertexNormals(); return e;
  }
  const nerveGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.15, 0), new THREE.Vector3(0.03, -0.4, 0), new THREE.Vector3(0, 0.45, 0)]), 20, 0.05, 6, false);
  const nerveMat = new THREE.MeshBasicMaterial({ color: LIME, transparent: true, opacity: 0.85 });
  const teeth = [], pickables = [];
  const gumMats = [];

  const outlineInk = new THREE.MeshBasicMaterial({ color: 0x3b2a33, side: THREE.BackSide });
  const outlineLime = new THREE.MeshBasicMaterial({ color: LIME, side: THREE.BackSide });
  const eyeGeo = new THREE.SphereGeometry(0.06, 12, 8), eyeMat = new THREE.MeshBasicMaterial({ color: 0x2b2228 });
  const mouthGeo = new THREE.TorusGeometry(0.12, 0.028, 6, 18, Math.PI), cheekGeo = new THREE.CircleGeometry(0.07, 16);
  const cheekMat = new THREE.MeshBasicMaterial({ color: 0xF46F92, transparent: true, opacity: 0.85 });
  // a little face on the front of each tooth (upper teeth are flipped, so their face is turned back upright)
  function makeFace(jaw) {
    const f = new THREE.Group(); f.position.set(0, 0.48, 0.505);
    if (jaw === 'upper') f.rotation.z = Math.PI;
    for (const x of [-0.14, 0.14]) { const e = new THREE.Mesh(eyeGeo, eyeMat); e.position.set(x, 0.1, 0); e.scale.z = 0.4; f.add(e); }
    const m = new THREE.Mesh(mouthGeo, eyeMat); m.rotation.z = Math.PI; m.position.y = -0.04; f.add(m);
    const cheeks = [-0.25, 0.25].map(x => { const c = new THREE.Mesh(cheekGeo, cheekMat); c.position.set(x, -0.04, 0.01); c.visible = false; f.add(c); return c; });
    f.userData = { mouth: m, cheeks };
    return f;
  }
  const pinMat = new THREE.MeshToonMaterial({ color: 0xEB4F7D }), pinDot = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const pinHead = new THREE.SphereGeometry(0.2, 20, 14), pinTip = new THREE.ConeGeometry(0.11, 0.26, 16), pinEye = new THREE.SphereGeometry(0.07, 12, 8);
  // a small pink map-pin floating in front of a picked tooth, pointing at it
  function makePin(jaw, depth) {
    const g = new THREE.Group(), head = new THREE.Mesh(pinHead, pinMat), tip = new THREE.Mesh(pinTip, pinMat), dot = new THREE.Mesh(pinEye, pinDot);
    const up = jaw === 'upper' ? -1 : 1; // the pin floats past the biting edge and points at the tooth
    tip.rotation.z = up > 0 ? Math.PI : 0; tip.position.y = -0.22 * up; dot.position.z = 0.17; g.add(head, tip, dot);
    g.position.set(0, up * 1.45, depth / 2); g.scale.setScalar(0.001); g.visible = false; g.raycast = () => {};
    g.traverse(o => (o.raycast = () => {}));
    return g;
  }
  const cushionGeo = new THREE.SphereGeometry(0.62, 28, 16), stringMat = new THREE.MeshStandardMaterial({ color: 0xd8d0d4, roughness: 0.5 });
  function buildJaw(group, jaw, scale) {
    const arch = makeArch(scale * (FLOATY ? 1.32 : 1));
    for (const side of [1, -1]) {
      let s = 0;
      KINDS.forEach(([kind, w, d, h], n) => {
        s += w / 2;
        const { p, t } = arch.at(s); s += w / 2 + (FLOATY ? 0.3 : PAPER ? 0.06 : 0.035);
        const BAL = [0xF8A0B8, 0xFFFFFF, 0xC8EC4A], baseHex = BALLOON ? BAL[(n + (side > 0 ? 0 : 1)) % 3] : PAPER ? 0xFFFDF8 : PLAY || S === 'chart' ? TOOTH_TOY : TOOTH;
        const mat = BALLOON ? new THREE.MeshPhysicalMaterial({ color: baseHex, metalness: 0.85, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.7, iridescenceIOR: 1.5, envMapIntensity: 1.4 })
          : LOTUS ? new THREE.MeshPhysicalMaterial({ color: 0xFFFFFF, roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.15, sheen: 0.4, sheenColor: new THREE.Color(0xfff0f4), envMapIntensity: 0.9 })
          : PAPER ? new THREE.MeshStandardMaterial({ color: baseHex, roughness: 1 })
          : S === 'clay' ? new THREE.MeshStandardMaterial({ color: TOOTH, roughness: 0.92 })
          : S === 'xray' ? new THREE.MeshPhysicalMaterial({ color: 0xEAF6FF, roughness: 0.12, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
          : S === 'plush' ? new THREE.MeshPhysicalMaterial({ color: 0xFFFBF2, roughness: 1, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0xffffff) })
          : S === 'jelly' ? new THREE.MeshPhysicalMaterial({ color: 0xFFFFFF, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.9, iridescence: 0.5, iridescenceIOR: 1.4 })
          : LOW ? new THREE.MeshStandardMaterial({ color: 0xFFFFFF, roughness: 0.75, flatShading: true })
          : S === 'chart' || PLAY ? new THREE.MeshToonMaterial({ color: TOOTH_TOY })
          : PREMIUM ? new THREE.MeshPhysicalMaterial({ color: 0xFFFCF6, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06, sheen: 0.35, sheenColor: new THREE.Color(0xfff1e6), iridescence: NOIR ? 0.45 : 0.2, iridescenceIOR: 1.35, envMapIntensity: 1.1 })
          : new THREE.MeshPhysicalMaterial({ color: TOOTH, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.3 });
        const mesh = new THREE.Mesh(geos[kind], mat);
        const big = BALLOON ? 1.3 : 1;
        const dims = PAPER ? [w * 1.08, 0.96, h * 0.95] : PLAY ? [w * big, Math.max(d, 0.6) * big, 0.9 * big] : [w, d, h]; // playful: chunky, all the same height
        mesh.scale.set(dims[0] / 0.96, dims[2], dims[1] / 0.96);
        const holder = new THREE.Group();
        holder.position.set(p.x * side, 0, p.z);
        holder.rotation.y = -Math.atan2(t.z, t.x) * side;
        if (jaw === 'upper' && !BALLOON) mesh.rotation.z = Math.PI; // upper teeth point down (front face stays at the front)
        holder.add(mesh); group.add(holder);
        if (S === 'xray') mesh.add(new THREE.Mesh(nerveGeo, nerveMat));
        let outline = null; if (S === 'toy' || S === 'buddy' || FLOAT || MOUTH) { outline = new THREE.Mesh(geos[kind], (S === 'toy' ? outlineLime : outlineInk).clone()); outline.scale.setScalar(1.07); outline.raycast = () => {}; mesh.add(outline); }
        const flip = jaw === 'upper' && !BALLOON;
        const pin = makePin(flip ? 'upper' : 'lower', dims[1]); holder.add(pin);
        const face = S === 'buddy' ? makeFace(jaw) : null; if (face) mesh.add(face);
        const id = (jaw === 'upper' ? 'U' : 'L') + (side > 0 ? 'R' : 'L') + (n + 1);
        const tooth = { id, jaw, side: side > 0 ? 'right' : 'left', n: n + 1, kind, mesh, holder, mat, dims, face, outline, pin, flip, hop: -9, pop: 0,
          base: { pos: holder.position.clone(), ry: holder.rotation.y },
          baseHex, goal: { color: new THREE.Color(baseHex), off: new THREE.Vector3(), ry: 0, rz: 0, scale: 1 } };
        mesh.userData.tooth = tooth; teeth.push(tooth); pickables.push(mesh);
        if (PAPER) { mesh.castShadow = true; mesh.receiveShadow = true; }
        if (BALLOON) { // a thin curly string under each balloon
          const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(new THREE.Vector3(0.08 * Math.sin(u * 14), -0.32 - u * 1.5, 0.08 * Math.cos(u * 14))); }
          const str = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.012, 5, false), stringMat); str.raycast = () => {}; holder.add(str);
        }
      });
    }
    // gums: a soft tube following the arch, from back left to back right
    const half = arch.pts.slice().reverse().map(v => new THREE.Vector3(-v.x, 0, v.z)).concat(arch.pts.slice(1));
    const curve = new THREE.CatmullRomCurve3(half);
    const gm = PAPER ? new THREE.MeshStandardMaterial({ color: 0xF7A8BD, roughness: 1 })
      : LOTUS ? new THREE.MeshPhysicalMaterial({ color: 0xF4A3BA, roughness: 0.35, sheen: 0.8, sheenColor: new THREE.Color(0xffe4ec), clearcoat: 0.5 })
      : BALLOON ? new THREE.MeshPhysicalMaterial({ color: 0xF58FB0, metalness: 0.6, roughness: 0.2, clearcoat: 1 })
      : S === 'xray' ? new THREE.MeshStandardMaterial({ color: GUM, roughness: 0.6, transparent: true, opacity: 0.18, depthWrite: false })
      : S === 'plush' ? new THREE.MeshPhysicalMaterial({ color: 0xF59AB4, roughness: 1, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffd6e2) })
      : S === 'jelly' ? new THREE.MeshPhysicalMaterial({ color: 0xF77FA3, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.88 })
      : LOW ? new THREE.MeshStandardMaterial({ color: 0xF59AB4, roughness: 0.8, flatShading: true })
      : S === 'chart' || PLAY ? new THREE.MeshToonMaterial({ color: S === 'toy' || FLOAT || MOUTH ? 0xF58FB0 : GUM })
      : NOIR ? new THREE.MeshPhysicalMaterial({ color: 0xF8A0B8, roughness: 0.12, transmission: 0.92, thickness: 0.8, ior: 1.42, attenuationColor: new THREE.Color(0xE8577E), attenuationDistance: 1.2, clearcoat: 1 })
      : PREMIUM ? new THREE.MeshPhysicalMaterial({ color: 0xD8879C, roughness: 0.38, sheen: 0.8, sheenRoughness: 0.3, sheenColor: new THREE.Color(0xffe4ec), clearcoat: 0.4, clearcoatRoughness: 0.4 })
      : new THREE.MeshStandardMaterial({ color: GUM, roughness: S === 'clay' ? 0.95 : 0.55 });
    if (PAPER) { // three layers of cut paper: pink, deeper pink, lime
      const up = jaw === 'upper' ? 1 : -1;
      [[0.46, 0.02, gm], [0.52, 0.2, new THREE.MeshStandardMaterial({ color: 0xEC7F9F, roughness: 1 })], [0.56, 0.38, new THREE.MeshStandardMaterial({ color: 0xC9E86A, roughness: 1 })]].forEach(([r, dy, m], i) => {
        const strip = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, r, 4, false), m); strip.scale.y = 0.34; strip.position.y = up * dy; strip.rotation.y = 0;
        strip.castShadow = strip.receiveShadow = true; strip.userData.gums = jaw; group.add(strip); pickables.push(strip);
      });
      gm.userData.jaw = jaw; gumMats.push(gm);
      return;
    }
    if (FLOATY) { // no gum band: each tooth sits on its own little pink cushion
      gm.userData.jaw = jaw; gumMats.push(gm);
      teeth.filter(t => t.jaw === jaw).forEach(t => {
        const c = new THREE.Mesh(cushionGeo, gm); if (BALLOON) c.scale.set(0.18, 0.22, 0.18); else c.scale.set(t.dims[0] * 1.0, 0.55, t.dims[1] * 1.1);
        c.position.y = BALLOON ? -0.34 : (jaw === 'upper' ? 1 : -1) * 0.12; c.userData.gums = jaw; t.holder.add(c); pickables.push(c);
      });
      return;
    }
    const R = PLAY ? 0.44 : S === 'clay' ? 0.42 : S === 'chart' ? 0.62 : S === 'xray' ? 0.5 : 0.34;
    const gum = new THREE.Mesh(new THREE.TubeGeometry(curve, LOW ? 40 : 160, R, LOW ? 6 : 20, false), gm);
    gum.scale.y = S === 'chart' ? 0.22 : S === 'xray' ? 1.3 : 0.95;
    gum.position.y = (jaw === 'upper' ? 1 : -1) * (S === 'chart' ? 0.02 : S === 'xray' ? 0.25 : 0.08);
    gum.userData.gums = jaw; group.add(gum); pickables.push(gum); gm.userData.jaw = jaw; gumMats.push(gm);
    for (const end of [half[0], half[half.length - 1]]) { // round off the back ends
      const cap = new THREE.Mesh(new THREE.SphereGeometry(R, LOW ? 6 : 20, LOW ? 4 : 14), gm);
      cap.position.copy(end); gum.add(cap);
    }
  }
  buildJaw(upper, 'upper', 1);
  buildJaw(lower, 'lower', 0.93);
  if (FLOATY) root.scale.setScalar(0.95);
  if (BALLOON) upper.position.y += 1.1;
  if (LOTUS) { // the lotus flower: two layers of petals + a lime seed-pod centre
    const flower = new THREE.Group(); flower.position.set(0, -2.4, -0.15); root.add(flower);
    const petalGeo = new THREE.SphereGeometry(1, 40, 20);
    [[12, 4.7, -0.22, 0, 0xF59AB5, 2.1], [10, 3.9, -0.42, Math.PI / 10, 0xE8648C, 1.6]].forEach(([n, r, tilt, off, col, len]) => {
      const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.4, sheen: 0.5, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffd0dd), clearcoat: 0.3, side: THREE.DoubleSide });
      for (let i = 0; i < n; i++) {
        const a = off + (i / n) * Math.PI * 2, g = new THREE.Group(); g.rotation.y = a; flower.add(g);
        const pet = new THREE.Mesh(petalGeo, m); pet.scale.set(0.95, 0.09, len); pet.position.set(0, 0, r * 0.72); pet.rotation.x = tilt; pet.raycast = () => {}; g.add(pet);
      }
    });
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.85, 0.5, 64), new THREE.MeshPhysicalMaterial({ color: 0xC5E35A, roughness: 0.45, clearcoat: 0.4 }));
    pod.position.y = 0.05; flower.add(pod);
    const seedMat = new THREE.MeshStandardMaterial({ color: 0x7FA51E, roughness: 0.6 });
    [[0, 0], [0.5, 0], [-0.5, 0], [0.25, 0.45], [-0.25, 0.45], [0.25, -0.45], [-0.25, -0.45]].forEach(([x, z]) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), seedMat); d.position.set(x, 0.31, z); d.scale.y = 0.5; flower.add(d); });
    root.scale.setScalar(0.86);
  }
  if (MOUTH) root.scale.setScalar(0.74);
  if (PREMIUM) { // a round display stand under the teeth + shadows
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.45, 0.32, 128), new THREE.MeshPhysicalMaterial(NOIR
      ? { color: 0x2A2230, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 } : { color: 0xEFE6DA, roughness: 0.5, sheen: 0.4, sheenColor: new THREE.Color(0xffffff) }));
    stand.position.set(0, -2.12, -0.2); stand.receiveShadow = true; root.add(stand);
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(3.38, 0.025, 8, 160), new THREE.MeshBasicMaterial({ color: NOIR ? LIME : 0xD9B98C }));
    rimRing.rotation.x = Math.PI / 2; rimRing.position.set(0, -1.96, -0.2); root.add(rimRing);
    root.traverse(o => { if (o.isMesh && o !== stand) { o.castShadow = true; o.receiveShadow = true; } });
    root.scale.setScalar(0.88);
  }
  if (MOUTH) { // a big cartoon smile around the teeth: glossy lips, a tongue and a dark-pink inside
    const lipMat = new THREE.MeshPhysicalMaterial({ color: 0xE8577E, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 });
    const lips = new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.62, 28, 96), lipMat);
    lips.scale.set(1.22, 0.92, 0.75); lips.position.set(0, -0.02, 2.15); root.add(lips);
    const inside = new THREE.Mesh(new THREE.SphereGeometry(3.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x8E2A4B, roughness: 0.9, side: THREE.BackSide }));
    inside.rotation.x = -Math.PI / 2; inside.scale.set(1.2, 1.4, 1.1); inside.position.set(0, -0.02, 1.9); root.add(inside);
    const tongue = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.MeshPhysicalMaterial({ color: 0xF26F93, roughness: 0.35, clearcoat: 0.5 }));
    tongue.scale.set(1.4, 0.4, 1.35); tongue.position.set(0, 0.05, -0.45); lower.add(tongue);
  }
  const byId = id => teeth.find(t => t.id === id);

  // problem extras (made per tooth, so a problem can sit on whichever teeth the patient picked)
  const decayMat = new THREE.MeshStandardMaterial({ color: 0x3a2218, roughness: 0.8 });
  const decayGeo = new THREE.SphereGeometry(0.5, 24, 12);
  const crackPath = new THREE.CatmullRomCurve3([[0.05, 0.93, 0.46], [-0.07, 0.78, 0.5], [0.08, 0.6, 0.51], [-0.04, 0.42, 0.5], [0.04, 0.24, 0.47]].map(a => new THREE.Vector3(...a)));
  const crackGeo = new THREE.TubeGeometry(crackPath, 40, 0.026, 6, false), crackMat = new THREE.MeshBasicMaterial({ color: 0x4a2e22 });
  const tartarMat = new THREE.MeshStandardMaterial({ color: 0xD2AE5C, roughness: 0.9 }), tartarGeo = new THREE.SphereGeometry(0.12, 10, 8);
  const ringGeo = new THREE.TorusGeometry(0.42, 0.03, 10, 48), ringMat = new THREE.MeshBasicMaterial({ color: LIME });
  const MAKE = {
    decay() { const g = new THREE.Group(); // a dark spot on the biting surface + one on the front, so it shows from any side
      const top = new THREE.Mesh(decayGeo, decayMat); top.scale.set(0.2, 0.06, 0.16); top.position.set(0.04, 0.86, 0.02); g.add(top);
      const front = new THREE.Mesh(decayGeo, decayMat); front.scale.set(0.16, 0.13, 0.05); front.position.set(-0.08, 0.68, 0.47); g.add(front); return g; },
    crack() { return new THREE.Mesh(crackGeo, crackMat); },
    tartar() { const g = new THREE.Group();
      [[-0.26, 0.44], [0, 0.4], [0.26, 0.45], [-0.13, 0.54], [0.14, 0.52]].forEach(([x, y]) => { const b = new THREE.Mesh(tartarGeo, tartarMat); b.position.set(x, y, 0.5); b.scale.set(1.3, 0.85, 0.5); g.add(b); });
      return g; },
    ring() { const r = new THREE.Mesh(ringGeo, ringMat); r.rotation.x = Math.PI / 2; r.position.y = 0.32; return r; }
  };
  let extras = []; // [parent, object]
  const addExtra = (parent, kind) => { const o = MAKE[kind](); parent.add(o); extras.push([parent, o]); return o; };
  const clearExtras = () => { extras.forEach(([p, o]) => p.remove(o)); extras = []; };
  const rings = () => extras.filter(([, o]) => o.geometry === ringGeo).map(([, o]) => o);

  // ---- views and problems
  const CHART = { rx: 1.42, ry: 0, open: 2.95, dist: 31, lookY: 0 };
  if (S === 'chart') root.position.set(0, -3.4, 2.9);
  const BALLV = { rx: 0.1, ry: 0, open: 0, dist: 21, lookY: 0.5 };
  const view = S === 'chart' ? { ...CHART } : BALLOON ? { ...BALLV } : LOTUS ? { rx: 0.32, ry: 0, open: 0, dist: 17, lookY: -0.5 } : { rx: 0.14, ry: 0, open: 0, dist: 15.5, lookY: 0.05 };
  const goalView = { ...view };
  let problem = null, hovered = null;
  const picked = new Set(); // teeth the patient tapped (more than one allowed)
  const PROBLEMS = {
    toothache: { view: { rx: 0.6, ry: 0.42, open: 0.5, dist: 15 } },
    scaling: { view: { rx: 0.22, ry: 0, open: 0.35, dist: 14, lookY: -0.3 } },
    cracked: { view: { rx: 0.04, ry: -0.12, open: 0, dist: 11.5, lookY: 0.3 } },
    gums: { view: { rx: 0.12, ry: 0, open: 0.1, dist: 13.5 } },
    crooked: { view: { rx: 0.3, ry: 0, open: 0.32, dist: 13.5 } },
    missing: { view: { rx: 0.6, ry: -0.45, open: 0.5, dist: 15 } },
    yellow: { view: { rx: 0.12, ry: 0.12, open: 0.08, dist: 13 } },
    wisdom: { view: { rx: 0.3, ry: -0.95, open: 0.32, dist: 15 } }
  };
  const CROOKED = { LR1: [0.7, 0.2], LL1: [-0.6, -0.12], LR2: [-0.65, 0.24], LL2: [0.7, 0.22], LR3: [0.4, -0.12], LL3: [-0.35, 0.1], UR2: [0.55, 0.16], UL2: [-0.5, 0.16] };

  // the teeth a problem shows on: the patient's picked teeth, or a sensible example
  const DEFAULTS = { toothache: ['LL6'], cracked: ['UR1'], missing: ['LR6'], scaling: ['LR1', 'LR2', 'LR3', 'LL1', 'LL2', 'LL3', 'UR1', 'UL1'], crooked: Object.keys(CROOKED), wisdom: ['UR8', 'UL8', 'LR8', 'LL8'], yellow: teethIds() };
  function teethIds() { return teeth.map(t => t.id); }
  let targets = new Set();
  function targetsFor(id) {
    if (!DEFAULTS[id]) return [];
    const mine = [...picked];
    return mine.length ? mine : DEFAULTS[id].map(byId);
  }
  function applyProblem(id) {
    teeth.forEach(t => { t.goal.color.set(t.baseHex); t.goal.off.set(0, 0, 0); t.goal.ry = 0; t.goal.rz = 0; t.goal.scale = 1; });
    clearExtras();
    const list = targetsFor(id); targets = new Set(list);
    if (id === 'toothache') list.forEach(t => { addExtra(t.mesh, 'decay'); t.goal.color.set(SORE); });
    if (id === 'scaling') { list.forEach(t => addExtra(t.mesh, 'tartar')); teeth.forEach(t => t.goal.color.set(0xF6F0DE)); }
    if (id === 'cracked') list.forEach(t => { addExtra(t.mesh, 'crack'); t.goal.color.set(0xEFE6D6); });
    if (id === 'crooked') list.forEach((t, i) => { const c = CROOKED[t.id]; t.goal.ry = c ? c[0] : (i % 2 ? -0.55 : 0.55); t.goal.off.set(0, 0, c ? c[1] : (i % 2 ? -0.14 : 0.18)); });
    if (id === 'missing') list.forEach(t => { t.goal.scale = 0; addExtra(t.holder, 'ring'); });
    if (id === 'yellow') list.forEach(t => t.goal.color.set(YELLOW));
    if (id === 'wisdom') list.forEach(t => { t.goal.color.set(SORE); if (t.jaw === 'lower' && t.n === 8) { t.goal.rz = 0.5 * (t.side === 'right' ? 1 : -1); t.goal.off.set(0, -0.28, 0); } });
  }
  // when the patient picked teeth, turn the view toward them instead of the example view
  function viewFor(id) {
    if (BALLOON) return { ...BALLV };
    if (S === 'chart') return { ...CHART };
    const v = { rx: LOTUS ? 0.32 : 0.14, ry: 0, open: 0, dist: LOTUS ? 17 : 15.5, lookY: LOTUS ? -0.5 : 0.05 };
    if (!id) return v;
    const mine = (DEFAULTS[id] || id === 'gums') && [...picked];
    if (!mine || !mine.length) return Object.assign(v, PROBLEMS[id].view);
    const x = mine.reduce((a, t) => a + t.holder.position.x, 0) / mine.length;
    const lower = mine.some(t => t.jaw === 'lower'), upperOnly = !lower;
    return Object.assign(v, { rx: upperOnly ? 0.05 : 0.45, ry: Math.max(-1, Math.min(1, -x * 0.32)), open: upperOnly ? 0.1 : 0.42, dist: 13.5, lookY: upperOnly ? 0.35 : -0.1 });
  }
  function setProblem(id) {
    problem = id;
    applyProblem(id);
    Object.assign(goalView, viewFor(id));
    if (S === 'chart') Object.assign(goalView, CHART);
    if (BALLOON) Object.assign(goalView, BALLV);
    drag.manual = false;
  }

  // ---- size
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    camera.userData.fit = w / h < 1 ? 1.25 / (w / h) : 1; // narrow screens: step back so the whole jaw fits
  }
  const ro = new ResizeObserver(resize); ro.observe(canvas); resize();

  // ---- drag to turn, tap to pick
  const drag = { on: false, x: 0, y: 0, moved: 0, ry: 0, rx: 0, manual: false };
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2();
  let pickCb = () => {};
  function hit(e) {
    const r = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const h = ray.intersectObjects(pickables, false).find(i => i.object.visible && (!i.object.userData.tooth || i.object.userData.tooth.mesh.scale.x > 0.01));
    return h ? h.object.userData : null;
  }
  canvas.addEventListener('pointerdown', e => { drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; drag.type = e.pointerType; });
  window.addEventListener('pointermove', e => {
    if (drag.on) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved > 6) {
        drag.manual = true;
        drag.ry += dx * 0.008;
        if (drag.type === 'mouse') drag.rx = Math.max(-0.35, Math.min(0.9, drag.rx + dy * 0.005));
      }
    } else if (e.pointerType === 'mouse' && e.target === canvas) {
      const u = hit(e); hovered = u && u.tooth ? u.tooth : null; canvas.style.cursor = u ? 'pointer' : 'grab';
    }
  }, { passive: true });
  window.addEventListener('pointerup', e => {
    if (drag.on && drag.moved <= 6 && e.target === canvas) {
      const u = hit(e);
      if (u && u.tooth) { const t = u.tooth, on = !picked.has(t); on ? picked.add(t) : picked.delete(t); t.hop = (performance.now() - t0) / 1000; if (problem) { applyProblem(problem); Object.assign(goalView, viewFor(problem)); } pickCb({ tooth: info(t), on }); }
      else if (u && u.gums) { pickCb({ gums: u.gums }); }
    }
    drag.on = false;
  });
  window.addEventListener('pointercancel', () => { drag.on = false; });
  canvas.addEventListener('pointerleave', () => { hovered = null; });
  const info = t => { const side = t.side === 'right' ? 'left' : 'right'; const q = t.jaw === 'upper' ? (side === 'right' ? 1 : 2) : (side === 'left' ? 3 : 4); return { id: t.id, jaw: t.jaw, side, n: t.n, kind: t.kind, fdi: q * 10 + t.n }; };

  // ---- loop (runs only while visible)
  let running = false, last = 0, raf = 0, t0 = performance.now();
  // how a picked tooth looks: tint = fill colour + strength, line = edge colour, grow = edge thickness, pulse = soft breathing edge
  const MARKS = {
    fill: { tint: 0xC8EC4A, amt: 0.9, line: 0x2b2228, grow: 0.03 }, outline: { tint: 0xC8EC4A, amt: 0, line: 0xEB4F7D, grow: 0.1 }, pin: { tint: 0xC8EC4A, amt: 0.55, line: null, grow: 0 },
    lime: { tint: 0xC8EC4A, amt: 0.9, line: 0x9ACB12, grow: 0.06 }, blush: { tint: 0xF59AB5, amt: 0.95, line: 0xE8577E, grow: 0.06 }, halo: { tint: 0xDDF59A, amt: 0.7, line: 0xB0E018, grow: 0.22, pulse: true }
  };
  const M = MARKS[mark] || MARKS.lime, markLine = new THREE.Color(M.line ?? (S === 'toy' ? LIME : 0x3b2a33));
  const TINT = { [mark]: M.amt }, outlineBase = new THREE.Color(S === 'toy' ? LIME : 0x3b2a33), pinkLine = new THREE.Color(0xEB4F7D), inkLine = new THREE.Color(0x2b2228);
  const pickTint = new THREE.Color(M.tint), tmp = new THREE.Color(), lime = new THREE.Color(LIME), red = new THREE.Color(RED), black = new THREE.Color(0);
  const gumBase = new THREE.Color(GUM), gumSore = new THREE.Color(GUM_SORE);
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const k = 1 - Math.exp(-dt * (reduce ? 14 : 5));
    const time = (now - t0) / 1000;
    const pulse = reduce ? 0.6 : 0.5 + 0.5 * Math.sin(time * 4);

    for (const key of ['rx', 'ry', 'open', 'dist', 'lookY']) view[key] += (goalView[key] - view[key]) * k;
    if (!drag.manual) { drag.ry += (0 - drag.ry) * k; drag.rx += (0 - drag.rx) * k; }
    const sway = !reduce && !problem && !drag.on && !drag.manual ? (S === 'chart' ? 0.08 : 0.32) * Math.sin(time * 0.45) : 0;
    root.rotation.set((view.rx + drag.rx) * (MOUTH ? 0.4 : 1), (view.ry + drag.ry + sway) * (MOUTH ? 0.45 : 1), 0);
    hinge.rotation.x = MOUTH ? 0 : -view.open; // the smile keeps its lips closed around the teeth
    const dist = view.dist * (camera.userData.fit || 1);
    camera.position.set(0, 1.2 + view.lookY, dist); camera.lookAt(0, view.lookY, 0);

    for (const t of teeth) {
      // picked teeth pop out of the arch, grow a little and turn lime, so they're easy to see
      t.pop += ((picked.has(t) ? 1 : 0) - t.pop) * k;
      t.mat.color.lerp(tmp.copy(t.goal.color).lerp(pickTint, targets.has(t) && problem ? 0 : TINT[mark] * t.pop), k);
      if (t.outline) { t.outline.material.color.copy(outlineBase).lerp(markLine, t.pop); t.outline.scale.setScalar(1.07 + M.grow * t.pop * (M.pulse && !reduce ? 0.75 + 0.25 * Math.sin(time * 3) : 1)); }
      if (mark === 'pin') { const ps = Math.max(0.001, t.pop); t.pin.visible = ps > 0.02; t.pin.scale.setScalar(ps); t.pin.position.y = (t.flip ? -1 : 1) * (1.45 + (reduce ? 0 : 0.08 * Math.sin(time * 3 + t.n))); } // a problem colour wins over the lime pick colour
      const since = time - t.hop, hop = since < 0.9 ? Math.abs(Math.sin(since * 7)) * (1 - since / 0.9) * 0.45 : 0;
      const bob = (PLAY || PAPER) && !reduce ? (FLOATY ? 0.12 : 0.035) * Math.sin(time * 2.6 + t.n * 0.8 + (t.side === 'left' ? 2 : 0)) : 0;
      t.holder.position.set(t.base.pos.x + t.goal.off.x, t.goal.off.y + (hop + bob) * (t.flip ? -1 : 1), t.base.pos.z + t.goal.off.z);
      if (t.face) {
        const sad = (problem === 'toothache' && t.id === 'LL6') || (problem === 'cracked' && t.id === 'UR1') || (problem === 'wisdom' && t.n === 8)
          || (problem === 'missing' && (t.id === 'LR5' || t.id === 'LR7')) || (problem === 'crooked' && CROOKED[t.id]) || problem === 'gums' || problem === 'yellow';
        const u = t.face.userData; u.mouth.rotation.z = sad ? 0 : Math.PI; u.mouth.position.y = sad ? -0.13 : -0.04; u.cheeks.forEach(c => (c.visible = !!sad));
      }
      t.holder.rotation.y += (t.base.ry + t.goal.ry - t.holder.rotation.y) * k;
      t.holder.rotation.z += (t.goal.rz - t.holder.rotation.z) * k;
      const sc = t.mesh.scale, [dw, dd, dh] = t.dims;
      const g = 1, want = t.goal.scale, cur = sc.y / dh;
      const s = cur + (want - cur) * k;
      sc.set(dw / 0.96 * s * g, dh * s * g, dd / 0.96 * s * g); t.mesh.visible = s > 0.02;
      // glow: red pulse for the problem tooth, lime for the one you tapped or point at
      let e = black, amt = 0;
      if ((problem === 'toothache' || problem === 'wisdom') && targets.has(t)) { e = red; amt = 0.25 + 0.45 * pulse; }
      else if (picked.has(t)) { e = lime; amt = 0.25; }
      else if (hovered === t) { e = lime; amt = 0.18; }
      t.mat.emissive.lerp(tmp.copy(e), 0.3); t.mat.emissiveIntensity = amt;
    }
    for (const g of gumMats) { // sore gums: only the jaw with picked teeth (or both if none picked)
      const sore = problem === 'gums' && (!picked.size || [...picked].some(t => t.jaw === g.userData.jaw));
      g.color.lerp(sore ? gumSore : gumBase, k);
      g.emissive.copy(sore ? red : black); g.emissiveIntensity = sore ? 0.08 + 0.18 * pulse : 0;
    }
    rings().forEach(r => r.scale.setScalar(1 + (reduce ? 0 : 0.08 * Math.sin(time * 3))));
    renderer.render(scene, camera);
  }
  function start() { if (!running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }
  const io = new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop()));
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : canvas.getBoundingClientRect().bottom > 0 && start()));

  return {
    setProblem,
    unpick(id) { if (id) picked.delete(byId(id)); else picked.clear(); if (problem) { applyProblem(problem); Object.assign(goalView, viewFor(problem)); } },
    onPick(cb) { pickCb = cb; },
    dispose() { stop(); io.disconnect(); ro.disconnect(); renderer.dispose(); }
  };
}
