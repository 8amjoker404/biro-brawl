import * as T from "three";

export const deskY = 0;
export const linerY = -103;
export const floorY = -394;

// Transform real mesh vertices once per rebuild. With yaw removed the problem
// reduces to the lower convex hull of (axial position, rolled height).
export function supports(model, balance) {
  const vertices = [],
    v = new T.Vector3();
  for (const mesh of model.children) {
    mesh.updateMatrix();
    const positions = mesh.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrix);
      vertices.push(v.clone());
    }
  }
  vertices.sort((a, b) => a.x - b.x);
  const hull = [],
    heights = [];
  let previous, result;
  return (roll) => {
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
}

// A small, soft occlusion footprint, independent of the directional shadow map.
export function contactShadow() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      strength: { value: 0.54 },
      bounds: { value: new T.Vector2(475, 265) },
    },
    vertexShader: `
      varying vec2 axis, desk;
      void main(){
        axis=uv*2.-1.;
        vec4 p=modelMatrix*vec4(position,1.);
        desk=p.xz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      uniform float strength;
      uniform vec2 bounds;
      varying vec2 axis, desk;
      void main(){
        if(any(greaterThan(abs(desk),bounds))) discard;
        float d=axis.y*axis.y;
        float ao=(.62*exp(-18.*d)+.38*exp(-4.*d))*(1.-smoothstep(.76,1.,abs(axis.x)));
        gl_FragColor=vec4(.035,.014,.008,ao*strength);
      }`,
  });
  const plane = new T.Mesh(new T.PlaneGeometry(1, 1), material);
  plane.rotation.x = -Math.PI / 2;
  plane.renderOrder = -1;
  return plane;
}
