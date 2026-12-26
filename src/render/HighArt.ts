import { InstancedMesh, Material, Mesh, RepeatWrapping, Texture, type Scene } from 'three';
import { rootContacts, unfurl } from './HighBanks';
import { PondMirror } from './WaterMirror';
import { waterSun } from './WaterOptics';
import type { GameSceneId } from './regions/types';
import { finishShader, plates, type Finish } from './HighFinishes';

interface Plate {
  controller: AbortController;
  ready: Promise<Texture>;
  texture?: Texture;
}

// Decoding can finish after a gate has closed or the player has changed quality.
// Keep bitmaps alive for context restoration only while their texture is owned.
function requestPlate(name: string): Plate {
  const controller = new AbortController();
  const { signal } = controller;
  const ready = fetch(`/high/${name}.webp`, { signal }).then(async response => {
    if (!response.ok) throw new Error(name);
    const bitmap = await createImageBitmap(await response.blob(), {
      imageOrientation: 'flipY', colorSpaceConversion: 'none',
    });
    if (signal.aborted) {
      bitmap.close();
      throw signal.reason;
    }
    const texture = new Texture(bitmap);
    texture.wrapS = RepeatWrapping;
    if (!name.endsWith('-vista')) texture.wrapT = RepeatWrapping;
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    texture.addEventListener('dispose', () => bitmap.close());
    return plate.texture = texture;
  });
  const plate: Plate = { controller, ready };
  return plate;
}

type Slots = Record<string, { value: Texture | number | null }>;
interface Clock { value: number }
// Three keeps linked variants per material, including on a sleeping Grove.
// Reuse uniform objects, not a closure over a former scene or texture. Preserve
// the underlying animation/season callbacks, material identity and disposal hooks.
const bindings = new WeakMap<Material, { slots: Slots; enabled: boolean; clock?: Clock }>();
function bind(material: Material, finish: Finish, textures: Texture[], clock: Clock, contact?: Texture, reflection?: PondMirror) {
  let state = bindings.get(material);
  if (!state) {
    const key = material.customProgramCacheKey();
    // The raised waterworks have no footstep pass to supply sunlight.
    if (finish === 'spring' && !reflection) waterSun(material);
    const base = material.onBeforeCompile;
    const binding = { slots: {} as Slots, enabled: false, clock: undefined as Clock | undefined };
    for (const plate of plates[finish]) binding.slots['hg_' + plate] = {value: null};
    binding.slots.hg_clock = { get value() { return binding.clock?.value ?? 0; } };
    if (contact) binding.slots.hg_contact = {value: null};
    if (reflection) {
      binding.slots.hg_mirror = {value: null};
      binding.slots.hg_plane = {value: 0};
    }
    const illuminated = `${key}:illuminated:${finish}${reflection ? ':plane' : ''}`;
    material.customProgramCacheKey = () => binding.enabled ? illuminated : key;
    material.onBeforeCompile = function(shader, renderer) {
      base.call(this, shader, renderer);
      Object.assign(shader.uniforms, binding.slots);
      if (binding.enabled) finishShader(shader, finish);
    };
    bindings.set(material, binding);
    state = binding;
  }
  const live = state;
  plates[finish].forEach((name, i) => { live.slots['hg_' + name].value = textures[i]; });
  live.clock = clock;
  if (contact) live.slots.hg_contact.value = contact;
  if (reflection) {
    live.slots.hg_mirror.value = reflection.texture;
    live.slots.hg_plane.value = reflection.height;
  }
  live.enabled = true;
  material.needsUpdate = true;
  return () => {
    live.enabled = false;
    live.clock = undefined;
    if (contact) live.slots.hg_contact.value = null;
    if (reflection) live.slots.hg_mirror.value = null;
    for (const name of plates[finish]) live.slots['hg_' + name].value = null;
    material.needsUpdate = true;
  };
}

/** A single active set. Share only plates required on both sides of a gate. */
export class HighArt {
  mirror?: PondMirror;
  private contact?: Texture;
  private epoch = 0;
  private readonly loaded = new Map<string, Plate>();
  private readonly unbind: Array<() => void> = [];

  attach(scene: Scene) {
    const id: GameSceneId | undefined = scene.userData.gardenId;
    const epoch = ++this.epoch;
    const needed = new Set<string>();
    const seen = new Set<Material>();
    let meadow: InstancedMesh | undefined;
    if (id) scene.traverse(object => {
      if (!(object instanceof Mesh)) return;
      if (object instanceof InstancedMesh && object.userData.understory) meadow = object;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        const finish: Finish = material.userData.finish;
        if (!Object.hasOwn(plates, finish) || seen.has(material)) continue;
        seen.add(material);
        const assets = plates[finish].map(plate => {
          const name = plate === 'floor' || plate === 'vista' ? `${id}-${plate}` : plate;
          needed.add(name);
          if (!this.loaded.has(name)) this.loaded.set(name, requestPlate(name));
          return this.loaded.get(name)!.ready;
        });
        void Promise.all(assets).then(textures => {
          if (epoch !== this.epoch) return;
          const contact = finish === 'pond' || finish === 'floor' ? this.contact ??= rootContacts(scene) : undefined;
          const mirror = object.userData.reflectionPlane ? this.mirror ??= new PondMirror(scene, object) : undefined;
          this.unbind.push(bind(material, finish, textures, scene.userData.canopyClock, contact, mirror));
        }, () => { /* A missing plate leaves only dependent surfaces in their base finish. */ });
      }
    });
    this.releaseExcept(needed);
    if (id && meadow) this.unbind.push(unfurl(scene, meadow, id));
  }

  private releaseExcept(keep: Set<string>) {
    for (const reset of this.unbind.splice(0)) reset();
    this.mirror?.dispose();
    this.mirror = undefined;
    this.contact?.dispose();
    this.contact = undefined;
    for (const [name, plate] of this.loaded) {
      if (keep.has(name)) continue;
      plate.controller.abort();
      plate.texture?.dispose();
      this.loaded.delete(name);
    }
  }

  dispose() {
    this.epoch++;
    this.releaseExcept(new Set());
  }
}
