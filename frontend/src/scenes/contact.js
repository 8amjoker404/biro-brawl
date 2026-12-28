import * as T from "three";

export const deskY = 0;
export const linerY = -103;
export const floorY = -394;

const PROFILE_SLICES = 32;
const PROFILE_DIRS = 16;
const DIR_COS = Float64Array.from({ length: PROFILE_DIRS }, (_, k) =>
  Math.cos((k * Math.PI * 2) / PROFILE_DIRS),
);
const DIR_SIN = Float64Array.from({ length: PROFILE_DIRS }, (_, k) =>
  Math.sin((k * Math.PI * 2) / PROFILE_DIRS),
);
const MAX_GAP = 28;

// Transform real mesh vertices once per rebuild. With yaw removed the problem
// reduces to the lower convex hull of (axial position, rolled height).
// Also precompute a compact 16-direction cross-section envelope per axial slice
// so the contact shadow stays locked to the pen through roll, pitch and fittings.
export function supports(model, balance) {
  const vertices = [],
    v = new T.Vector3();
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  let minX = Infinity,
    maxX = -Infinity;
  for (const mesh of model.children) {
    mesh.updateMatrix();
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrix);
      if (v.x < minX) minX = v.x;
      if (v.x > maxX) maxX = v.x;
      vertices.push(v.clone());
    }
  }
  const spanX = Math.max(1e-3, maxX - minX);
  const dx = spanX / PROFILE_SLICES;
  const env = new Float64Array(PROFILE_SLICES * PROFILE_DIRS);
  env.fill(-Infinity);
  const sliceCount = new Uint8Array(PROFILE_SLICES);

  function addPoint(slice, y, z) {
    const base = slice * PROFILE_DIRS;
    sliceCount[slice] = 1;
    for (let k = 0; k < PROFILE_DIRS; k++) {
      const val = DIR_COS[k] * y + DIR_SIN[k] * z;
      if (val > env[base + k]) env[base + k] = val;
    }
  }
  function addEdge(p, q) {
    let p0 = p,
      p1 = q;
    if (p0.x > p1.x) {
      p0 = q;
      p1 = p;
    }
    const s0 = Math.max(0, Math.min(PROFILE_SLICES - 1, Math.floor((p0.x - minX) / dx)));
    const s1 = Math.max(0, Math.min(PROFILE_SLICES - 1, Math.floor((p1.x - minX) / dx)));
    addPoint(s0, p0.y, p0.z);
    addPoint(s1, p1.y, p1.z);
    const len = p1.x - p0.x;
    if (s1 > s0 && len > 1e-6) {
      for (let s = s0 + 1; s < s1; s++) {
        const xc = minX + (s + 0.5) * dx;
        const t = Math.max(0, Math.min(1, (xc - p0.x) / len));
        addPoint(s, p0.y + (p1.y - p0.y) * t, p0.z + (p1.z - p0.z) * t);
      }
    }
  }
  for (const mesh of model.children) {
    const positions = mesh.geometry.attributes.position;
    const index = mesh.geometry.index;
    const triCount = index ? index.count : positions.count;
    for (let i = 0; i < triCount; i += 3) {
      const i0 = index ? index.getX(i) : i;
      const i1 = index ? index.getX(i + 1) : i + 1;
      const i2 = index ? index.getX(i + 2) : i + 2;
      a.fromBufferAttribute(positions, i0).applyMatrix4(mesh.matrix);
      b.fromBufferAttribute(positions, i1).applyMatrix4(mesh.matrix);
      c.fromBufferAttribute(positions, i2).applyMatrix4(mesh.matrix);
      addEdge(a, b);
      addEdge(b, c);
      addEdge(c, a);
    }
  }

  // Fill any empty axial slice from its nearest populated neighbor.
  for (let s = 0; s < PROFILE_SLICES; s++) {
    if (sliceCount[s]) continue;
    let src = -1;
    for (let d = 1; d < PROFILE_SLICES; d++) {
      if (s - d >= 0 && sliceCount[s - d]) {
        src = s - d;
        break;
      }
      if (s + d < PROFILE_SLICES && sliceCount[s + d]) {
        src = s + d;
        break;
      }
    }
    if (src >= 0) env.copyWithin(s * PROFILE_DIRS, src * PROFILE_DIRS, (src + 1) * PROFILE_DIRS);
  }

  function supportAt(slice, dy, dz) {
    const base = slice * PROFILE_DIRS;
    let angle = Math.atan2(dz, dy);
    if (angle < 0) angle += Math.PI * 2;
    const f = (angle * PROFILE_DIRS) / (Math.PI * 2);
    const k0 = Math.floor(f) % PROFILE_DIRS;
    const k1 = (k0 + 1) % PROFILE_DIRS;
    const t = f - Math.floor(f);
    return env[base + k0] * (1 - t) + env[base + k1] * t;
  }

  vertices.sort((a, b) => a.x - b.x);
  const hull = [],
    heights = [];
  let previous, result;
  const sliceX = new Float64Array(PROFILE_SLICES);
  const sliceCenterZ = new Float64Array(PROFILE_SLICES);
  const sliceHalfW = new Float64Array(PROFILE_SLICES);
  const sliceGap = new Float64Array(PROFILE_SLICES);
  const texGap = new Float64Array(PROFILE_SLICES);
  const texCenterZ = new Float64Array(PROFILE_SLICES);
  const texHalfW = new Float64Array(PROFILE_SLICES);
  const texValid = new Uint8Array(PROFILE_SLICES);

  const support = (roll) => {
    if (previous === roll) return result;
    previous = roll;
    const c = Math.cos(roll),
      s = Math.sin(roll);
    let n = 0;
    for (const { x, y, z } of vertices) {
      const h = c * y - s * z;
      if (n && x === hull[n - 1]) {
        if (h >= heights[n - 1]) continue;
        n--;
      }
      while (
        n > 1 &&
        (heights[n - 1] - heights[n - 2]) * (x - hull[n - 1]) >=
          (h - heights[n - 1]) * (hull[n - 1] - hull[n - 2])
      )
        n--;
      hull[n] = x;
      heights[n++] = h;
    }
    let i = 1;
    while (i < n - 1 && hull[i] < balance) i++;
    const tilt = Math.atan2(heights[i - 1] - heights[i], hull[i] - hull[i - 1]);
    const height = -heights[i] * Math.cos(tilt) - hull[i] * Math.sin(tilt);
    return (result = { tilt, height });
  };

  // Write the pen's real rolled/pitched cross-section footprint into a 1D DataTexture
  // and return the shadow plane's local center and dimensions.
  support.updateShadow = (shadow, roll, angle, localSurfaceY) => {
    const cr = Math.cos(roll),
      sr = Math.sin(roll);
    const ca = Math.cos(angle),
      sa = Math.sin(angle);
    let projMinX = Infinity,
      projMaxX = -Infinity,
      projMinZ = Infinity,
      projMaxZ = -Infinity,
      maxHalfW = 1,
      minGap = Infinity;

    for (let s = 0; s < PROFILE_SLICES; s++) {
      const x0 = minX + (s + 0.5) * dx;
      const minY = -supportAt(s, -cr, sr);
      const maxY = supportAt(s, cr, -sr);
      const minZ = -supportAt(s, -sr, -cr);
      const maxZ = supportAt(s, sr, cr);
      const bottomY = ca >= 0 ? minY : maxY;
      const worldX = x0 * ca - bottomY * sa;
      const worldY = x0 * sa + bottomY * ca;
      const gap = Math.max(0, worldY - localSurfaceY);
      const cz = (minZ + maxZ) * 0.5;
      const hw = Math.max(0.5, (maxZ - minZ) * 0.5);
      sliceX[s] = worldX;
      sliceCenterZ[s] = cz;
      sliceHalfW[s] = hw;
      sliceGap[s] = gap;
      if (worldX < projMinX) projMinX = worldX;
      if (worldX > projMaxX) projMaxX = worldX;
      if (cz - hw < projMinZ) projMinZ = cz - hw;
      if (cz + hw > projMaxZ) projMaxZ = cz + hw;
      if (hw > maxHalfW) maxHalfW = hw;
      if (gap < minGap) minGap = gap;
    }

    const padX = Math.max(3.5, Math.min(8, maxHalfW * 0.72));
    const padZ = Math.max(maxHalfW * 1.65, 11) + Math.min(minGap, MAX_GAP) * 0.45;
    const halfSliceX = Math.max(dx * Math.abs(ca) * 0.55, 2.2);
    const minSX = projMinX - padX - halfSliceX;
    const maxSX = projMaxX + padX + halfSliceX;
    const minSZ = projMinZ - padZ;
    const maxSZ = projMaxZ + padZ;
    const sizeX = Math.max(4, maxSX - minSX);
    const sizeZ = Math.max(4, maxSZ - minSZ);

    texGap.fill(Infinity);
    texValid.fill(0);
    for (let s = 0; s < PROFILE_SLICES; s++) {
      const i0 = Math.max(
        0,
        Math.min(PROFILE_SLICES - 1, Math.floor(((sliceX[s] - halfSliceX - minSX) / sizeX) * PROFILE_SLICES)),
      );
      const i1 = Math.max(
        0,
        Math.min(PROFILE_SLICES - 1, Math.floor(((sliceX[s] + halfSliceX - minSX) / sizeX) * PROFILE_SLICES)),
      );
      for (let t = i0; t <= i1; t++) {
        if (sliceGap[s] < texGap[t]) {
          texGap[t] = sliceGap[s];
          texCenterZ[t] = sliceCenterZ[s];
          texHalfW[t] = sliceHalfW[s];
          texValid[t] = 1;
        }
      }
    }

    // Pad empty end texels with the nearest valid slice so linear filtering
    // fades smoothly without pinching width or shifting centerZ toward 0.
    let firstValid = -1,
      lastValid = -1;
    for (let t = 0; t < PROFILE_SLICES; t++) {
      if (texValid[t]) {
        if (firstValid < 0) firstValid = t;
        lastValid = t;
      }
    }
    if (firstValid < 0) return false;
    for (let t = 0; t < firstValid; t++) {
      texCenterZ[t] = texCenterZ[firstValid];
      texHalfW[t] = texHalfW[firstValid];
      texGap[t] = texGap[firstValid];
    }
    for (let t = lastValid + 1; t < PROFILE_SLICES; t++) {
      texCenterZ[t] = texCenterZ[lastValid];
      texHalfW[t] = texHalfW[lastValid];
      texGap[t] = texGap[lastValid];
    }
    for (let t = firstValid + 1; t < lastValid; t++) {
      if (!texValid[t]) {
        texCenterZ[t] = texCenterZ[t - 1];
        texHalfW[t] = texHalfW[t - 1];
        texGap[t] = texGap[t - 1];
        texValid[t] = 1;
      }
    }

    const data = shadow.userData.profile.image.data;
    for (let t = 0; t < PROFILE_SLICES; t++) {
      const o = t * 4;
      data[o] = Math.max(0, Math.min(255, Math.round(((texCenterZ[t] - minSZ) / sizeZ) * 255)));
      data[o + 1] = Math.max(0, Math.min(255, Math.round((texHalfW[t] / sizeZ) * 255)));
      data[o + 2] = Math.max(0, Math.min(255, Math.round((Math.min(texGap[t], MAX_GAP) / MAX_GAP) * 255)));
      data[o + 3] = texValid[t] ? 255 : 0;
    }
    shadow.userData.profile.needsUpdate = true;
    shadow.position.set((minSX + maxSX) * 0.5, shadow.position.y, (minSZ + maxSZ) * 0.5);
    shadow.scale.set(sizeX, sizeZ, 1);
    shadow.material.uniforms.span.value.set(sizeX, sizeZ);
    return minGap < MAX_GAP;
  };

  return support;
}

// A tight, soft occlusion footprint synced to the pen's real rolled/pitched mesh.
export function contactShadow() {
  const profileData = new Uint8Array(PROFILE_SLICES * 4);
  const profile = new T.DataTexture(profileData, PROFILE_SLICES, 1, T.RGBAFormat);
  profile.minFilter = T.LinearFilter;
  profile.magFilter = T.LinearFilter;
  profile.wrapS = T.ClampToEdgeWrapping;
  profile.wrapT = T.ClampToEdgeWrapping;
  profile.needsUpdate = true;

  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      strength: { value: 0.58 },
      bounds: { value: new T.Vector2(475, 265) },
      boundsCenter: { value: new T.Vector2(0, 0) },
      span: { value: new T.Vector2(160, 32) },
      lightDir: { value: new T.Vector2(1950, -735).normalize() },
      profile: { value: profile },
    },
    vertexShader: `
      varying vec2 vUv, desk;
      varying float shadowBiasZ;
      uniform vec2 lightDir;
      void main(){
        vUv=uv;
        vec4 p=modelMatrix*vec4(position,1.);
        desk=p.xz;
        // PlaneGeometry rotated -PI/2 around X maps local +Y to root -Z.
        vec2 negZ=normalize(modelMatrix[1].xz);
        shadowBiasZ=dot(lightDir,negZ);
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform float strength;
      uniform vec2 bounds;
      uniform vec2 boundsCenter;
      uniform vec2 span;
      uniform sampler2D profile;
      varying vec2 vUv, desk;
      varying float shadowBiasZ;
      void main(){
        if(any(greaterThan(abs(desk-boundsCenter),bounds))) discard;
        vec4 s=texture2D(profile,vec2(vUv.x,.5));
        if(s.a<.004) discard;
        // PlaneGeometry rotated -PI/2 around X maps uv.y=1 to -Z and uv.y=0 to +Z.
        float zNorm=1.-vUv.y;
        float halfW=max(.6,s.g*span.y);
        float gap=s.b*${MAX_GAP.toFixed(1)};
        // Tight, dark contact core directly beneath where the pen meets the wood.
        float dzCore=abs(zNorm-s.r)*span.y;
        float coreW=halfW*.46+gap*.24;
        float core=exp(-dzCore*dzCore/(coreW*coreW*1.35));
        // Soft outer penumbra subtly angled away from the window light.
        float softShift=shadowBiasZ*(halfW*.34+gap*.26);
        float dzSoft=abs((zNorm-s.r)*span.y-softShift);
        float spread=halfW*1.16+gap*.68;
        float soft=exp(-dzSoft*dzSoft/(spread*spread*1.45));
        float liftFade=1./(1.+gap*.17+gap*gap*.01);
        float edgeFade=1.-smoothstep(.78,1.,abs(zNorm*2.-1.));
        float ao=(.74*core+.26*soft)*liftFade*s.a*edgeFade;
        gl_FragColor=vec4(.022,.009,.005,ao*strength);
      }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  plane.rotation.x = -Math.PI / 2;
  plane.renderOrder = -1;
  plane.userData.profile = profile;
  return plane;
}
