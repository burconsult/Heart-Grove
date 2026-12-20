import { Color, DoubleSide, Mesh, ShaderMaterial, SRGBColorSpace, TextureLoader, UniformsLib, UniformsUtils, Vector3, Vector4 } from 'three';
import type { Material, Texture } from 'three';
import type { GameSceneId } from './regions/types';

import { crossingURL, gatePaintings, gatePaintingURL } from './GatePainting';

/** Each arch holds a destination-local view. UVs follow the door as the player orbits it. */
export class PortalVistaRig {
  private readonly entries: {
    mesh: Mesh; previous: Material | Material[]; material: ShaderMaterial; position: Vector3;
  }[] = [];
  private detail?: {url: string; material: ShaderMaterial; painting: Texture};
  private readonly textures = new Map<string, Texture>();

  constructor(surfaces: Mesh[]) {
    const loader = new TextureLoader();
    for (const mesh of surfaces) {
      const id = (mesh.userData.destination ?? 'hub') as GameSceneId;
      const url = gatePaintingURL(id);
      const art = gatePaintings[id];
      // The arch crops the panorama vertically. UVs start at bottom left.
      const frame = id === 'hub' ? new Vector4(.375, .05, .38, .90)
        : new Vector4(art.u + .075, 1 - art.v - .475, .33, .47);
      let texture = this.textures.get(url);
      if (!texture) {
        texture = loader.load(url);
        texture.colorSpace = SRGBColorSpace;
        this.textures.set(url, texture);
      }
      const material = new ShaderMaterial({
        fog: true,
        uniforms: {
          ...UniformsUtils.clone(UniformsLib.fog),
          paintingFrame: {value: frame}, ready: {value: 0},
          closePainting: {value: null}, closeFrame: {value: new Vector4()}, clarity: {value: 0},
          mended: {value: 0}, vista: {value: texture}, tint: {value: new Color(mesh.userData.portalAccent ?? '#ffc8ab')}, time: {value: 0},
        },
        side: DoubleSide,
        vertexShader: `#include <fog_pars_vertex>
          varying vec2 vDoor;
          void main() {
            vDoor = uv;
            vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mvPosition;
            #include <fog_vertex>
          }`,
        fragmentShader: `#include <fog_pars_fragment>
          uniform sampler2D closePainting; uniform vec4 closeFrame; uniform float clarity;
          uniform sampler2D vista; uniform vec4 paintingFrame; uniform vec3 tint; uniform float time, ready, mended;
          varying vec2 vDoor;
          void main() {
            vec2 uv = vDoor;
            vec2 toward = uv - vec2(.50,.47);
            float radius = length(toward * vec2(1.,1.28));
            float ripple = sin(radius*32. - time*2.7 + sin(uv.y*10.+time)*.65);
            uv += toward * (.009*ripple + .009*sin(time*.72)) + .0018 * sin(uv.yx * 22. + time * 1.4);
            vec3 scene = mix(tint * (0.35 + uv.y * 0.25), texture2D(vista, paintingFrame.xy + uv * paintingFrame.zw).rgb, ready);
            if (clarity > 0.) {
              vec3 closeView = texture2D(closePainting, closeFrame.xy + uv * closeFrame.zw).rgb;
              scene = mix(scene, closeView, clarity);
            }
            float side = min(vDoor.x, 1.0 - vDoor.x);
            float curve = length(vec2((vDoor.x - 0.5) * 2.0, max(0.0, (vDoor.y - 0.65) / 0.35)));
            float rim = 1.0 - smoothstep(0.0, 0.055, min(min(side, vDoor.y), 1.0 - curve));
            vec2 p = vec2(vDoor.x * 12.0, vDoor.y * 16.0 - time * 0.28);
            vec2 cell = floor(p);
            float scatter = fract(sin(dot(cell, vec2(13.7, 71.2))) * 4312.589);
            float mote = step(0.87, scatter) * (1.0 - smoothstep(0.015, 0.095, length(fract(p) - vec2(scatter, 0.5))));
            float thread = sin(curve * 17. - time * 1.3 + 4.*vDoor.x);
            float sheen = .5+.5*cos(time+vDoor.y*15.+vDoor.x*3.);
            float wall = max(.0, min(min(side,vDoor.y), 1.-curve));
            float line = 1.-smoothstep(.001, .009, abs(wall - .035 - .012*thread));
            float flash = pow(max(.0,ripple),7.) * smoothstep(.12,.50,radius);
            float grey = dot(scene, vec3(.26,.66,.08));
            scene = mix(grey*vec3(.53,.69,.93), scene, .74+.26*mended);
            vec3 edgeLight = mix(tint, vec3(1.,.86,.49), .32+.51*mended);
            scene += edgeLight*(.52*rim + .38*line*(.14+sheen)+.14*flash + mote*(.44+sheen));
            gl_FragColor = vec4(scene,1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
            #include <fog_fragment>
          }`,
      });
      this.entries.push({ mesh, previous: mesh.material, material, position: mesh.getWorldPosition(new Vector3()) });
      mesh.material = material;
    }
  }

  /** Distant windows share an atlas. As the gardener approaches, warm only
   * the corresponding crossing image and let it resolve inside that door.
   * The entry/exit arch has no garden destination. It keeps its own view. */
  render(delta: number, focus: Vector4 | undefined, portrait: boolean): void {
    for (const {material, mesh, position} of this.entries) {
      material.uniforms.mended.value = mesh.userData.mended ?? 1;
      material.uniforms.time.value += delta;
      material.uniforms.ready.value = material.uniforms.vista.value.image ? 1 : 0;
      const id: GameSceneId | undefined = mesh.userData.destination;
      if (!id || !mesh.visible || !focus?.w) continue;
      const range = Math.hypot(focus.x - position.x, focus.z - position.z);
      if (range < 5) {
        const url = crossingURL(id, material.uniforms.mended.value, portrait);
        if (this.detail?.url !== url) {
          this.releaseDetail();
          const painting = new TextureLoader().load(url);
          painting.colorSpace = SRGBColorSpace;
          this.detail = {url, material, painting};
          // Fit the central landmark to the 3:4 opening, with room for refraction.
          const w = portrait ? .96 : .405, h = portrait ? .72 : .96;
          material.uniforms.closeFrame.value.set((1 - w) / 2, (1 - h) / 2, w, h);
        }
      }
      if (this.detail?.material !== material || !this.detail.painting.image) continue;
      material.uniforms.closePainting.value = this.detail.painting;
      const u = material.uniforms.clarity;
      u.value = delta ? Math.min(1, u.value + delta * 3.2) : 1;
    }
  }

  private releaseDetail(): void {
    if (!this.detail) return;
    const {material, painting} = this.detail;
    material.uniforms.closePainting.value = null;
    material.uniforms.clarity.value = 0;
    painting.dispose();
    this.detail = undefined;
  }

  dispose(): void {
    this.releaseDetail();
    for (const { mesh, previous, material } of this.entries) {
      mesh.material = previous;
      material.dispose();
    }
    for (const texture of this.textures.values()) texture.dispose();
  }
}
