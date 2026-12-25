import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Each component is rigid. The shader applies the matrix of the owning joint
// to every vertex so the entire mechanism needs only one draw call.
const vertexShader = `
  attribute float joint;
  attribute vec4 finish;
  uniform mat4 bones[24];
  varying vec3 N;
  varying vec3 P;
  varying vec4 paint;
  void main() {
    mat4 bone = bones[int(joint)];
    N = normalize(mat3(bone) * normal);
    P = (bone * vec4(position,1.)).xyz;
    paint = finish;
    gl_Position = projectionMatrix * viewMatrix * vec4(P,1.);
  }
`;
const fragmentShader = `
  varying vec3 N;
  varying vec3 P;
  varying vec4 paint;
  uniform vec3 lightPosition;
  uniform float energy;
  void main() {
    vec3 n = normalize(N);
    vec3 r = reflect(vec3(0.,0.,-1.),n);
    float m = paint.w;
    float shade = dot(n,normalize(vec3(-.6,1.,.65)));
    vec3 base = paint.rgb * (.54 + .33*shade + .18*n.z);
    vec3 reflected = vec3(.15,.21,.32);
    reflected += vec3(.72,.76,.84)*smoothstep(.02,.78,r.y);
    reflected += vec3(.62,.68,.95)*smoothstep(.78,.93,abs(r.x));
    reflected += vec3(.2,.21,.33)*smoothstep(.74,.98,-r.y);
    reflected += vec3(.30,.31,.32)*smoothstep(.45,.57,r.z);
    float box = smoothstep(.92,.99,dot(r,normalize(vec3(-.52,.54,.68))));
    float strip = pow(max(0.,1.-abs(r.x-.48)),8.)*smoothstep(-.25,.35,r.z);
    vec3 color = mix(base,reflected*paint.rgb,m);
    color += (strip*.48 + box*.50) * (.14+m*.86);
    float edge = pow(1.-max(0.,n.z),3.);
    color += edge*vec3(.12,.18,.34);
    vec3 dl = lightPosition-P;
    float blue = max(0.,dot(n,normalize(dl))) / (1. + dot(dl,dl));
    color += vec3(.03,.13,1.)*(.24+.76*blue)*energy*blue*3.;
    gl_FragColor = vec4(color,1.);
  }
`;
export function build(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setSize(512, 512, false);
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 50);
  camera.position.set(0, 0, 18);
  const skeleton = new T.Group();
  const chrome = [0.87, 0.93, 1, 0.99],
    polymer = [0.945, 0.957, 1, 0.12],
    rubber = [0.077, 0.102, 0.164, 0],
    titanium = [0.237, 0.29, 0.4, 0.69],
    cobalt = [0.032, 0.17, 1, 0.33],
    bright = [0.2, 0.5, 1, 0.22];
  const attach = (parent, obj, x = 0, y = 0, z = 0) => {
    obj.position.set(x, y, z);
    parent.add(obj);
    return obj;
  };
  const group = (parent, ...pos) => attach(parent, new T.Group(), ...pos);
  const mesh = (p, geo, m, ...pos) =>
    attach(p, Object.assign(new T.Object3D(), { surface: m, geometry: geo }), ...pos);
  const box = (p, m, x, y, z, w, h, d, r) => mesh(p, new RoundedBoxGeometry(w, h, d, 2, r), m, x, y, z);
  const cyl = (p, m, x, y, z, r, h, axis = "y", r2 = r) => {
    const o = mesh(p, new T.CylinderGeometry(r, r2, h, 24), m, x, y, z);
    o.rotation.z = axis === "x" ? Math.PI / 2 : 0;
    o.rotation.x = axis === "z" ? Math.PI / 2 : 0;
    return o;
  };
  const ball = (p, m, x, y, z, w, h = w, d = w) => {
    const o = mesh(p, new T.SphereGeometry(1, 20, 12), m, x, y, z);
    o.scale.set(w, h, d);
    return o;
  };
  const hand = group(skeleton);
  const palm = group(hand);
  // A reinforced wrist with rotating collars and a ceramic carpal shell.
  cyl(palm, titanium, 0, -1.98, 0, 0.77, 1.26, "y", 0.68);
  for (const [i, m] of [chrome, rubber, cobalt, chrome, rubber, chrome].entries())
    cyl(palm, m, 0, -2.49 + 0.147 * i, 0, 0.74 + i * 0.022, 0.113);
  cyl(palm, titanium, 0, -2.6, 0, 0.73, 0.1);
  cyl(palm, rubber, 0, -2.66, 0, 0.62, 0.04);
  ball(palm, titanium, 0, -1.39, 0, 0.91, 0.77, 0.56);
  box(palm, rubber, 0, -0.21, 0, 2.53, 2.62, 0.84, 0.38);
  box(palm, polymer, 0, -0.23, -0.22, 2.65, 2.53, 0.71, 0.34);
  box(palm, titanium, 0, -0.15, 0.21, 2.48, 2.41, 0.6, 0.28);
  // Keep the outer shell visible on the reverse side of a pointing gesture.
  for (const [r, z, m] of [
    [0.58, -0.565, titanium],
    [0.49, -0.591, chrome],
    [0.43, -0.61, cobalt],
    [0.34, -0.627, rubber],
    [0.23, -0.646, chrome],
    [0.12, -0.664, bright],
  ])
    cyl(palm, m, 0, -0.2, z, r, 0.052, "z");
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      box(
        palm,
        i === 2 ? cobalt : titanium,
        side * 0.82,
        0.27 - i * 0.19,
        -0.575,
        0.41,
        0.078,
        0.046,
        0.021,
      ).rotation.z = side * 0.24;
    }
    for (const y of [-1.04, 0.57]) {
      cyl(palm, titanium, side * 0.94, y, -0.579, 0.095, 0.047, "z");
      cyl(palm, chrome, side * 0.94, y, -0.603, 0.051, 0.022, "z");
    }
  }
  for (const side of [-1, 1]) {
    const panel = group(palm, side * 0.83, -0.48, 0.38);
    panel.rotation.z = -side * 0.15;
    box(panel, polymer, 0, 0, 0, 0.81, 1.77, 0.49, 0.22);
    for (let i = 0; i < 3; i++)
      box(panel, titanium, side * 0.21, -0.29 + i * 0.14, 0.24, 0.17, 0.048, 0.023, 0.012);
    cyl(panel, titanium, side * 0.42, -0.33, -0.08, 0.101, 0.035, "x");
    cyl(panel, chrome, side * 0.44, -0.33, -0.08, 0.053, 0.04, "x");
  }
  box(palm, polymer, 0, 0.78, 0.35, 2.36, 0.53, 0.33, 0.16);
  for (const [r, z, m] of [
    [0.72, 0.51, rubber],
    [0.64, 0.56, chrome],
    [0.55, 0.61, cobalt],
    [0.49, 0.65, titanium],
    [0.4, 0.67, rubber],
    [0.27, 0.68, bright],
    [0.18, 0.7, polymer],
  ])
    cyl(palm, m, 0, -0.16, z, r, 0.075, "z");
  // Concentric hinge pins, side rails and finger pads on all three phalanges.
  function hinge(parent, w) {
    cyl(parent, rubber, 0, 0, 0, w * 0.5, w, "x");
    cyl(parent, chrome, 0, 0, 0, w * 0.4, w * 1.04, "x");
    cyl(parent, titanium, 0, 0, 0, w * 0.32, w * 1.09, "x");
    cyl(parent, cobalt, 0, 0, 0, w * 0.245, w * 1.12, "x");
    cyl(parent, chrome, 0, 0, 0, w * 0.114, w * 1.15, "x");
  }
  const joints = [];
  function finger(base, lengths, width, index) {
    const bones = [];
    let p = base;
    lengths.forEach((len, j) => {
      const joint = group(p, 0, j ? lengths[j - 1] : 0, 0);
      const w = width * (1 - 0.085 * j);
      hinge(joint, w);
      const bone = group(joint);
      bones.push(bone);
      box(bone, titanium, 0, len * 0.5, 0, w * 0.78, len, w * 0.76, 0.13);
      box(bone, polymer, 0, len * 0.52, -w * 0.045, w * 0.98, len - w * 0.56, w * 0.88, w * 0.23);
      box(bone, rubber, 0, len * 0.54, w * 0.36, w * 0.7, (len - w * 0.57) * 0.75, w * 0.22, 0.085);
      for (const side of [-1, 1]) {
        box(
          bone,
          j === 0 ? cobalt : chrome,
          side * w * 0.488,
          len * 0.5,
          -w * 0.05,
          0.018,
          (len - w * 0.6) * 0.58,
          w * 0.14,
          0.008,
        );
      }
      if (j === lengths.length - 1) {
        ball(bone, polymer, 0, len - 0.13, -0.033, w * 0.48, 0.23, w * 0.44);
        ball(bone, rubber, 0, len - 0.13, w * 0.26, w * 0.37, 0.206, w * 0.18);
      }
      p = bone;
    });
    joints[index] = { base, bones };
  }
  const centres = [
    [-1.02, 1.06],
    [-0.335, 1.18],
    [0.34, 1.1],
    [0.975, 0.91],
  ];
  for (let i = 0; i < 4; i++) {
    const [x, y] = centres[i];
    box(palm, titanium, x, y - 0.24, 0, 0.56, 0.91, 0.64, 0.19);
    finger(
      group(palm, x, y, 0),
      [
        [1.26, 0.88, 0.7],
        [1.38, 0.96, 0.78],
        [1.29, 0.92, 0.73],
        [1.04, 0.75, 0.63],
      ][i],
      i === 3 ? 0.498 : 0.56,
      i,
    );
  }
  const thumb = group(palm, -1.02, -0.64, 0.21);
  ball(thumb, titanium, 0, 0, 0, 0.46, 0.54, 0.43);
  finger(thumb, [1.06, 0.94, 0.82], 0.674, 4);

  // Bake fixed offsets into each joint's local space. No CPU skinning or
  // geometry allocations during animation, even for the individual hinge pins.
  const form = group(skeleton);
  const ico = new T.IcosahedronGeometry(1.08, 0);
  const edges = new T.EdgesGeometry(ico);
  ico.dispose();
  const edgeMesh = new T.LineSegments(edges, new T.LineBasicMaterial({ color: 0x628bff }));
  scene.add(edgeMesh);
  mesh(form, new T.IcosahedronGeometry(0.75, 0), cobalt);
  const unique = new Set();
  const ep = edges.getAttribute("position");
  for (let i = 0; i < ep.count; i++) {
    const pt = [ep.getX(i), ep.getY(i), ep.getZ(i)];
    if (!unique.has(pt.join())) ball(form, [0.28, 0.47, 1, 0.17], ...pt, 0.046);
    unique.add(pt.join());
  }
  const nodes = [hand, ...joints.flatMap(({ base, bones }) => [base, ...bones]), form];
  const palette = Array.from({ length: 24 }, (_, i) => nodes[i]?.matrixWorld || new T.Matrix4());
  skeleton.updateMatrixWorld();
  const positions = [],
    normals = [],
    finishes = [],
    indices = [],
    owners = [];
  const pieces = [];
  skeleton.traverse((obj) => {
    if (obj.geometry) pieces.push(obj);
  });
  for (const part of pieces) {
    let parent = part.parent;
    while (!nodes.includes(parent)) parent = parent.parent;
    const bone = nodes.indexOf(parent);
    const local = parent.matrixWorld.clone().invert().multiply(part.matrixWorld);
    const geometry = part.geometry.applyMatrix4(local);
    const start = owners.length;
    const { position, normal } = geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i), position.getY(i), position.getZ(i));
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i));
      finishes.push(...part.surface);
      owners.push(bone);
    }
    const index = geometry.index;
    for (let i = 0; i < (index ? index.count : position.count); i++)
      indices.push(start + (index ? index.getX(i) : i));
    geometry.dispose();
    part.removeFromParent();
  }
  const all = new T.BufferGeometry();
  for (const [name, attr, size] of [
    ["position", positions, 3],
    ["normal", normals, 3],
    ["finish", finishes, 4],
    ["joint", owners, 1],
  ]) {
    all.setAttribute(name, new T.Float32BufferAttribute(attr, size));
    attr.length = 0;
  }
  all.setIndex(indices);
  indices.length = pieces.length = 0;
  const uniforms = {
    bones: { value: palette },
    lightPosition: { value: form.position },
    energy: { value: 0 },
  };
  const skin = new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader });
  const model = new T.Mesh(all, skin);
  model.frustumCulled = false;
  scene.add(model);
  const ease = (t) => {
    t = Math.max(0, Math.min(1, t));
    return t * t * (3 - 2 * t);
  };
  // Art direction per section. Entries encode scroll position, wrist orientation,
  // translation, extension, finger spread, pointing, size and the waving gesture.
  const keys = [
    // t       roll  yaw    x     y    curl  spread  point  scale wave
    [0, -1.26, -0.78, -0.8, -1.28, 0.02, 0.95, 0, 1.13, 0],
    [0.06, -0.74, -0.58, -0.39, -0.89, 0.44, 0.52, 0, 1.1, 0],
    [0.104, 0.71, -1.39, 0.46, -0.48, 0.82, 0.35, 0.24, 1.07, 0],
    [0.15, 1.78, -1.96, 0.85, 0.34, 0.92, 0.12, 1, 1.12, 0],
    [0.235, 1.41, -1.78, 0.82, -0.17, 0.67, 0.24, 0.93, 1.15, 0],
    [0.3, 1.63, -1.98, 0.83, 0.12, 0.95, 0.21, 1, 1.14, 0],
    [0.39, 1.72, -1.86, 0.77, 0.22, 0.81, 0.26, 0.98, 1.13, 0],
    [0.5, 1.39, -2.03, 0.8, -0.44, 0.94, 0.12, 1, 1.12, 0],
    [0.531, 0.16, -1.24, 0.23, -0.37, 0.91, 0.16, 0.12, 1.05, 0],
    [0.56, -1.06, -0.74, -0.69, -0.68, 0.96, 0.08, 0, 1.2, 0],
    [0.658, -1.2, -1.21, -0.82, -0.97, 0.56, 0.47, 0, 1.16, 0],
    [0.75, -1.28, -0.91, -0.83, -1.29, 0.02, 0.94, 0, 1.12, 0],
    [0.8, -1.27, -0.72, -0.88, -1.14, 0.04, 0.88, 0, 1.12, 0],
    [0.87, -1.6, 0.49, -0.77, 0.15, 0.85, 0.27, 1, 1.13, 0],
    [0.925, -0.69, 0.2, -0.28, -0.96, 0.32, 0.59, 0.4, 1.04, 0],
    [1, 0.04, -0.14, 0.02, -0.87, 0.0, 1.04, 0, 1.11, 1],
  ];
  const vec = new Float32Array(10);
  function pose(progress, seconds = 0, px = 0, py = 0, focus = 0) {
    const t = Math.min(1, Math.max(0, progress));
    let i = 1;
    while (i < keys.length - 1 && t > keys[i][0]) i++;
    const a = keys[i - 1],
      b = keys[i],
      k = ease((t - a[0]) / (b[0] - a[0]));
    for (let n = 1; n < 10; n++) vec[n] = a[n] + (b[n] - a[n]) * k;
    const [, roll, yaw, x, y, curl, spread, point, size, wave] = vec;
    const sin = Math.sin;
    const pulse = sin(seconds * 1.55);
    const wobble = sin(seconds * 2.65 + px * 0.54);
    const reach = focus * point;
    const side = roll > 0 ? -1 : 1;
    const bend = wave * 0.26 * wobble + 0.021 * pulse + py * 0.085 * point * -side;
    hand.position.set(x + reach * 0.27 * side + px * 0.08, y + 0.092 * pulse - py * 0.11, 0);
    hand.scale.setScalar(size);
    hand.rotation.set(
      0.08 * py + 0.028 * sin(seconds * 0.88),
      yaw + 0.1 * px + 0.048 * sin(seconds * 0.96),
      roll + bend,
      "ZXY",
    );
    for (let j = 0; j < 4; j++) {
      const { base, bones } = joints[j];
      const easing = curl * (1 - curl);
      const fold = curl + easing * 0.36 * (j - 1.5);
      const flex =
        0.027 * sin(seconds * 1.86 - 0.61 * j) + 0.06 * wave * (1 + sin(seconds * 2.65 - 0.51 * j));
      const select = j === 0 ? point : 0;
      const trigger = reach * select * (0.055 + 0.044 * sin(seconds * 3.6));
      const cupping = 1 - wave;
      base.rotation.z = (1.38 - j) * (0.043 + 0.121 * spread) - 0.075 * select;
      bones[0].rotation.x = (0.033 + 0.088 * j * cupping + fold * 1.04 + flex) * (1 - select) + trigger;
      bones[1].rotation.x =
        (0.08 + 0.14 * cupping + 0.042 * j * cupping + fold * 1.24 + flex) * (1 - select) + trigger * 0.8;
      bones[2].rotation.x =
        (0.06 + 0.11 * cupping + 0.024 * j * cupping + fold * 0.77 + flex) * (1 - select) + trigger * 0.35;
    }
    thumb.rotation.set(0.26 + 0.47 * curl - 0.16 * wave, 1.27, 0.92 + 0.18 * spread - 0.17 * point, "ZXY");
    joints[4].bones[0].rotation.x = 0.05 + 0.025 * wobble;
    joints[4].bones[1].rotation.x = 0.22 + 0.69 * curl;
    joints[4].bones[2].rotation.x = 0.28 + 0.48 * curl - 0.12 * wave;
    const life = ease((t - 0.586) / 0.115) * (1 - ease((t - 0.8) / 0.048));
    const lift = ease((t - 0.6) / 0.17);
    form.scale.setScalar(0.0001 + life * (1 + 0.05 * focus));
    form.position.set(0.24 + 0.43 * lift + 0.07 * px, 0.78 + 1.91 * lift + 0.09 * pulse, 1.35);
    form.rotation.set(t * 12 + seconds * 0.19, t * 21 + seconds * 0.28, -t * 6);
    edgeMesh.visible = life > 0.001;
    edgeMesh.position.copy(form.position);
    edgeMesh.quaternion.copy(form.quaternion);
    edgeMesh.scale.copy(form.scale);
    uniforms.energy.value = life * 0.85;
    skeleton.updateMatrixWorld();
    renderer.render(scene, camera);
  }
  function dispose() {
    all.dispose();
    skin.dispose();
    edges.dispose();
    edgeMesh.material.dispose();
    renderer.dispose();
  }
  return { pose, dispose };
}
