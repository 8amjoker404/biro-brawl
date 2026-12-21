import { equipment } from "./elite";
import * as T from "three";
import { round } from "../game/physics.js";
const { lerp, smoothstep } = T.MathUtils;
const V = T.Vector3;

// Render a depth-aware focus pass only while the film owns the camera.
export function director(renderer, world, cam, pens, sun) {
  const screen = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  let buffer, film, positions;
  const uniforms = {
    image: { value: null },
    depth: { value: null },
    focus: { value: 0 },
    pixel: { value: new T.Vector2() },
    strength: { value: 1 },
  };
  const pass = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 v;
 uniform sampler2D image,depth;
 uniform vec2 pixel;
 uniform float focus,strength;
 void main(){
 float z=texture2D(depth,v).x;
 float dist=5000./(5000.-4999.*z);
 float blur=strength*smoothstep(.12,1.,abs(dist-focus)/focus);
 vec3 light=texture2D(image,v).rgb*2.;
 for(int i=0;i<8;i++){
 float a=float(i)*.785398;
 light+=texture2D(image,v+vec2(cos(a),sin(a))*pixel*blur).rgb;
 }
 vec2 uv=v-.5;
 vec3 color=light*.1;
 color*=mix(vec3(1.),vec3(1.11,1.01,.92)*(1.-.76*dot(uv,uv)),strength);
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  screen.add(pass);
  const motes = new T.BufferGeometry();
  const points = Array.from(
    { length: 270 },
    (_, i) =>
      new V(
        Math.sin(i * 133.78) * 640,
        12 + ((i * 79) % 365),
        Math.cos(i * 88.21) * 680,
      ),
  );
  motes.setFromPoints(points);
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffe3af,
      size: 1.35,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  dust.visible = false;
  world.add(dust);
  function render(next, time, mods, reduced) {
    if (next !== film) {
      film = next;
      positions = round(
        0,
        0,
        film.level,
        [film.player, film.enemy],
        0,
        mods[film.player],
        undefined,
        equipment[film.i],
      ).pens.map((p) => [
        p.position.x - 300 - p.spec.balance * Math.cos(p.angle),
        p.position.y - 300 - p.spec.balance * Math.sin(p.angle),
        -p.angle,
      ]);
    }
    const { cue, t } = film.at(time),
      shot = cue.shot,
      u = reduced ? 0.65 : smoothstep(t, 0, 1),
      a = cam.aspect,
      mobile = a < 0.95;
    const [near, far] = positions,
      mid = new V((near[0] + far[0]) / 2, 8, (near[1] + far[1]) / 2);
    const yaw = Math.atan2(near[0] - far[0], near[1] - far[1]),
      range = Math.max(
        358 / a,
        450,
        Math.hypot(near[0] - far[0], near[1] - far[1]) * 1.34 + 250,
      );
    const onDesk = !["hall", "graffiti"].includes(shot);
    const reveal = shot === "ace";
    // Each chapter has a preferred approach, spin and camera sweep.
    const [approach, spin, sweep] = [
      [322, 1.48, 0.56],
      [-295, -0.08, -0.26],
      [257, 2.7, 1.1],
      [-324, 0.83, -0.82],
      [190, -0.36, 0.38],
      [315, 0.12, 0.27],
      [-254, -2.2, 0.77],
      [330, 1.1, -0.97],
      [-215, 0.33, 0.48],
      [285, -1.77, -0.49],
    ][film.i];
    const slide =
      shot === "arrival" ? 1 - Math.pow(1 - smoothstep(t, 0.03, 0.47), 2) : 1;
    pens.forEach((p, i) => {
      p.visible =
        onDesk && (reveal ? i === 2 : i < 2 && (i === 0 || shot !== "player"));
      if (!p.visible) return;
      const id = [film.player, film.enemy, film.champion][i];
      p.userData.build(id, i ? equipment[i === 2 ? 9 : film.i] : mods[id]);
      const [x, z, r] = i === 2 ? [0, 0, -0.29] : positions[i];
      const move = i === 1 ? 1 - slide : 0;
      p.userData.place(
        x + move * approach,
        z - move * 51,
        r + move * spin,
        move * 5,
      );
    });
    let focus = mid,
      intensity = 1;
    const orbit = (at, theta, tilt, r) => {
      focus = at;
      cam.position
        .set(
          Math.sin(theta) * Math.sin(tilt),
          Math.cos(tilt),
          Math.cos(theta) * Math.sin(tilt),
        )
        .multiplyScalar(r)
        .add(at);
    };
    const az = (film.i % 2 ? -0.35 : 0.35) + 0.12 * Math.sin(film.i * 4);
    const macro = (pos, theta, from, to) => {
      const pan = (1 - u) * (mobile ? 14 : 30) - (mobile ? 7 : 12);
      orbit(
        new V(pos[0] + pan, 7, pos[1]),
        theta,
        0.96 + 0.14 * u,
        Math.max(lerp(from, to, u), (mobile ? 302 - 12 * u : 268) / a),
      );
    };
    const end = shot === "handoff";
    if (shot === "hall") {
      cam.position.set(490 - 95 * u, 310 - 147 * u, 820 - 1180 * u);
      focus = new V(60, -133 + 98 * u, -1370);
    } else if (shot === "graffiti") {
      orbit(
        new V(lerp(-342, -209, u), 0, lerp(43, -134, u)),
        0.44 - 0.72 * u,
        0.91,
        Math.max(285 - 48 * u, 171 / a),
      );
    } else if (shot === "player") macro(near, az - 0.52 * u, 322, 182);
    else if (reveal) macro([0, 0], -0.62 + 0.42 * u, 247, 172);
    else if (shot === "arrival" || shot === "portrait")
      macro(far, -az + sweep * u, 339, 219);
    else if (shot === "winner" || shot === "salute")
      macro(
        positions[film.victor],
        az + (shot === "winner" ? -sweep : sweep * 0.8) * u,
        shot === "winner" ? 240 : 325,
        shot === "winner" ? 315 : 205,
      );
    else if (end) {
      const rise = smoothstep(t, 0, 0.94);
      const start =
        film.kind === "opening" ? (mobile ? 0.6632 : 1.256) : -az + sweep;
      orbit(
        mid,
        lerp(start, yaw, rise),
        lerp(
          film.kind === "opening" ? 0.5152 : 0.55,
          mobile ? 0.93 : 0.79,
          rise,
        ),
        lerp(Math.max(632, 484 / a), range, rise),
      );
      intensity = 1 - rise;
    } else {
      const progress = shot === "logo" ? 1 + 0.12 * u : u;
      orbit(
        mid,
        lerp(mobile ? -0.49 : -0.76, mobile ? 0.54 : 1.04, progress),
        lerp(0.84, 0.55, progress),
        lerp(Math.max(520, 465 / a), Math.max(620, 482 / a), progress),
      );
    }
    cam.lookAt(focus);
    const width = renderer.domElement.width,
      height = renderer.domElement.height;
    const ratio = Math.min(1, 1440 / Math.max(width, height));
    if (!buffer) {
      buffer = new T.WebGLRenderTarget(1, 1, {
        depthTexture: new T.DepthTexture(1, 1),
      });
      uniforms.image.value = buffer.texture;
      uniforms.depth.value = buffer.depthTexture;
    }
    buffer.setSize(Math.floor(width * ratio), Math.floor(height * ratio));
    uniforms.focus.value =
      cam.position.distanceTo(focus) * (1 + 0.35 * (1 - u) * intensity);
    uniforms.pixel.value.set(2.55 / buffer.width, 2.55 / buffer.height);
    uniforms.strength.value = intensity;
    dust.visible = !reduced;
    dust.position.set(time * 1.7, Math.sin(time * 0.44) * 8, 0);
    dust.material.opacity = 0.44 * intensity;
    const original = sun.intensity;
    sun.intensity *= 1 + 0.16 * intensity;
    renderer.setRenderTarget(buffer);
    renderer.render(world, cam);
    renderer.setRenderTarget(null);
    renderer.render(screen, lens);
    sun.intensity = original;
    dust.visible = false;
  }
  return {
    render,
    release() {
      buffer?.dispose();
      buffer = null;
      film = null;
      uniforms.image.value = uniforms.depth.value = null;
    },
    dispose() {
      this.release();
      pass.geometry.dispose();
      pass.material.dispose();
    },
  };
}
