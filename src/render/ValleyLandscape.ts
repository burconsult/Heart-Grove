import { FirstFlight } from './FirstFlight';
import { createAwakening } from './Awakening';
import { season } from './Season';
import { visiblePlants } from './VisiblePlants';
import { Color, Fog, InstancedMesh, MeshStandardMaterial, Scene, Vector2, Vector3 } from 'three';
import type { GameSceneId } from './regions/types';
import type { LightingRig } from './Lighting';
import { aimSun, fitSunShadow, sunDirection } from './GardenSun';
import { createGardenMist } from './GardenMist';
import { createMendingLight } from './MendingLight';
import { createGardenLight } from './GardenLight';
import { createButterflies } from './Butterflies';
import { createGroveJourney, type GroveJourneyPhase } from './GroveJourney';
import { createBloomFestival } from './BloomFestival';
import { settledAge, type GardenSite } from './GardenRestoration';
import { createValleySky } from './ValleySky';
import { createGardenPond } from './GardenPond';
import { createFoothills } from './ValleyFoothills';
import { createWildflowerBeds, createDriftingPetals, createMendingPetals } from './ValleyFlowers';
import { createHeartTree } from './HeartTree';
import { paintValleyGround } from './ValleyGround';

// The mist refracts the same blue-violet night differently over water,
// ash, moss and high cloud. Keep some of each garden's local colour.
const coldAir = {
  sunken_garden: ['#76a6ae', '#abc4eb', '#9c9bbc', '#c8d7ff'],
  cinder_meadow: ['#b48b8b', '#c7bfdc', '#8a7e99', '#f6cfba'],
  mosslight_hollow: ['#446984', '#9db7de', '#7885aa', '#acccff'],
  cloudmill_ridge: ['#969bc9', '#c3d3e9', '#888aa5', '#ced5fb'],
} as const;

// Separate sky, bounce, and directional colors keep each biome readable in shadow.
const pocketLight = {
  sunken_garden: {
    skyTint: '#fffcf3',
    mist: '#a1c6bb',
    near: 15,
    far: 77,
    fill: '#d9eeea',
    bounce: '#91ad93',
    ambient: 1.64,
    sun: '#ffe2b1',
    key: 2.14,
  },
  cinder_meadow: {
    skyTint: '#fff2eb',
    mist: '#c3a29a',
    near: 19,
    far: 89,
    fill: '#e1d8e4',
    bounce: '#ad9373',
    ambient: 1.44,
    sun: '#ffd49e',
    key: 2.15,
  },
  mosslight_hollow: {
    skyTint: '#a4bcd5',
    mist: '#497980',
    near: 13,
    far: 77,
    fill: '#aecfea',
    bounce: '#8d9eaa',
    ambient: 1.58,
    sun: '#ffdfb9',
    key: 1.95,
  },
  cloudmill_ridge: {
    skyTint: '#f2f6ff',
    mist: '#b1b6ca',
    near: 18,
    far: 95,
    fill: '#d3dff7',
    bounce: '#98a99f',
    ambient: 1.58,
    sun: '#ffecd0',
    key: 2.05,
  },
};

const landscapes = new WeakMap<Scene, ValleyLandscape>();
// Cache palette endpoints. Lighting changes continuously while a restored garden opens.
const palette = new Map<string, Color>();
function pigment(hex: string) {
  let color = palette.get(hex);
  if (!color) {
    color = new Color(hex);
    palette.set(hex, color);
  }
  return color;
}

export function getGardenTaskAge(scene: Scene, taskId: string): number {
  return landscapes.get(scene)?.taskAge(taskId) ?? -1;
}

export function getSunkenWaterLevels(scene: Scene) {
  return landscapes.get(scene)?.sunkenWaterLevels;
}

export function updatePlantVisibility(scene: Scene, camera: import('three').Camera) {
  landscapes.get(scene)?.cull(camera);
}

export function setLandscapeDetail(scene: Scene, low: boolean, reducedMotion: boolean): void {
  scene.userData.reducedMotion = reducedMotion;
  landscapes.get(scene)?.setDetail(low, reducedMotion);
}

export class ValleyLandscape {
  readonly ground: ReturnType<typeof paintValleyGround>;
  private readonly beds: ReturnType<typeof createWildflowerBeds>;
  private readonly sky: ReturnType<typeof createValleySky>;
  private readonly reply?: ReturnType<typeof createMendingLight>;
  private readonly air: ReturnType<typeof createGardenLight>;
  private readonly butterflies: ReturnType<typeof createButterflies>;
  private readonly petals: ReturnType<typeof createDriftingPetals>;
  private readonly bedView: ReturnType<typeof visiblePlants>;
  private readonly foothills: ReturnType<typeof createFoothills>;
  private readonly pond: ReturnType<typeof createGardenPond> | null;
  private readonly crown: ReturnType<typeof createHeartTree> | null;
  private readonly mist: ReturnType<typeof createGardenMist> | null;
  private readonly hush = { value: 0 };
  private readonly sunward: Vector3;
  private readonly festivalDusk = { value: 0 };
  private duskTarget = 0;
  private readonly lanternPath: ReturnType<typeof createGroveJourney> | null;
  private festival?: ReturnType<typeof createBloomFestival>;
  private phase?: GroveJourneyPhase;
  private lightTarget = 0;
  private initialized = false;
  private lowDetail = false;
  private reducedMotion = false;
  private healing = 0;
  private awakening?: ReturnType<typeof createAwakening>;
  private lightRatio = 0;

  constructor(
    private readonly scene: Scene,
    private readonly id: GameSceneId,
    private readonly center: Vector3,
    private readonly lights: LightingRig,
    terrainMaterial: MeshStandardMaterial,
  ) {
    landscapes.set(scene, this);
    scene.userData.gardenId = id;
    this.ground = paintValleyGround(id, new Vector2(center.x, center.z));
    this.beds = createWildflowerBeds(id, this.ground.nearPath);
    this.ground.follow(this.beds.clock, this.beds.restoration);
    scene.userData.season = season(this.beds.clock);
    scene.userData.season.ridge.value = id === 'cloudmill_ridge' ? 1 : 0;
    scene.userData.canopyClock = this.beds.clock;
    scene.userData.festivalDusk = this.festivalDusk;
    this.beds.group.position.copy(center);
    this.butterflies = createButterflies(id, this.beds.clock, this.beds.group);
    this.butterflies.cloud.position.copy(center);
    scene.add(this.butterflies.cloud);
    this.bedView = visiblePlants(this.beds.group.children.filter((child): child is InstancedMesh => child instanceof InstancedMesh));
    this.mist =
      id !== 'hub' && this.beds.restoration
        ? createGardenMist(id, this.beds.restoration, this.beds.clock)
        : null;
    if (this.mist) {
      this.mist.mesh.position.copy(center);
      scene.add(this.mist.mesh);
    }
    if (this.beds.restoration) {
      this.reply = createMendingLight(id, this.beds.restoration);
      this.reply.mesh.position.copy(center);
      scene.add(this.reply.mesh);
    }
    this.crown = id === 'hub' ? createHeartTree() : null;
    if (this.crown) scene.add(this.crown.group);
    this.petals = this.beds.restoration
      ? createMendingPetals(this.beds.clock, this.beds.restoration, id)
      : createDriftingPetals(this.beds.clock);
    this.petals.position.copy(center);
    scene.add(this.petals);
    this.lanternPath = id === 'hub' ? createGroveJourney(this.beds.clock) : null;
    if (this.lanternPath) {
      scene.add(this.lanternPath.group);
      this.lanternPath.setPhase('exploring', true);
    }
    scene.userData.restoration = this.lanternPath?.growth ?? this.beds.restoration;
    scene.userData.wickLight = this.lanternPath?.wickLight;
    this.sunward = sunDirection(id, 0);
    this.sky = createValleySky(id, this.hush, id === 'hub' ? this.festivalDusk : undefined, this.beds.clock, this.sunward);
    this.air = createGardenLight(id, this.beds.clock, this.festivalDusk, this.sunward);
    this.air.group.position.copy(center);
    scene.add(this.air.group);
    this.pond =
      id === 'sunken_garden'
        ? createGardenPond(this.beds.clock, this.sky.material.map, this.ground.nearPath)
        : null;
    if (this.pond) {
      this.pond.group.position.copy(center);
      scene.add(this.pond.group);
    }
    this.foothills = createFoothills(id, this.ground, terrainMaterial, this.beds.clock);
    this.foothills.group.position.copy(center);
    scene.add(this.sky, this.beds.group, this.foothills.group);

    fitSunShadow(lights.sun,id,center);
    scene.add(lights.sun.target);
    lights.heartGlow.position.copy(center).y += 6;
  }

  cull(camera: import('three').Camera) {
    const fogEnd = this.scene.fog instanceof Fog ? this.scene.fog.far : Infinity;
    this.foothills.cull(camera, fogEnd);
    this.bedView.update(camera, fogEnd);
    this.awakening?.cull(camera, fogEnd);
  }

  taskAge(taskId: string): number {
    return this.beds.restoration?.age(taskId) ?? -1;
  }

  get sunkenWaterLevels() {
    return this.pond?.waterLevels;
  }

  configureSites(sites: GardenSite[]) {
    if (this.beds.restoration) this.beds.restoration.configure(sites);
    this.mist?.place(sites);
  }

  setDetail(low: boolean, reducedMotion: boolean): void {
    this.lowDetail = low;
    this.foothills.setDetail(low);
    this.air.setDetail(low);
    this.lanternPath?.setDetail(low);
    this.reducedMotion = reducedMotion;
    this.updateCounts();
  }

  setHealing(ratio: number, tasks: readonly string[], origin?: Vector3): void {
    if (origin && this.initialized && ratio > this.healing) this.pulse(origin);
    this.healing = ratio;
    const immediate = !this.initialized || this.reducedMotion;
    this.pond?.setRestoration(tasks, immediate);
    if (this.beds.restoration) {
      const local = origin && new Vector2(origin.x - this.center.x, origin.z - this.center.z);
      this.beds.restoration.sync(tasks, immediate, local);
    }
    this.initialized = true;
    this.setLightTarget(immediate);
    this.updateCounts();
  }

  setJourneyScene(phase: GroveJourneyPhase): void {
    if (!this.lanternPath || phase === this.phase) return;
    const immediate = !this.phase || this.reducedMotion;
    this.phase = phase;
    this.lanternPath.setPhase(phase, immediate);
    const festive = phase === 'homecoming' || phase === 'farewell';
    this.duskTarget = festive ? 1 : 0;
    if (immediate) this.festivalDusk.value = this.duskTarget;
    if (festive && !this.festival) {
      this.festival = createBloomFestival(this.beds.clock,this.festivalDusk);
      this.scene.add(this.festival);
    }
    if (this.festival) this.festival.visible = festive;
    this.setLightTarget(immediate);
    this.updateCounts();
  }

  private setLightTarget(immediate: boolean) {
    this.lightTarget =
      this.id !== 'hub'
        ? this.healing
        : this.phase === 'arrival'
          ? 0
          : this.phase === 'lantern'
            ? 0.32
            : this.phase === 'homecoming' || this.phase === 'farewell'
              ? 1
              : 0.5 + this.healing * 0.5;
    if (immediate) {
      this.lightRatio = this.lightTarget;
      this.setLight(this.lightRatio);
    }
  }

  private setLight(ratio: number): void {
    const fog = this.scene.fog,
      { sky, sun } = this.lights;
    if (!(fog instanceof Fog)) return;
    this.scene.userData.gardenLight = ratio;
    this.ground.warmth.value = ratio;
    this.air.warmth.value = ratio;
    sunDirection(this.id, ratio, this.sunward);
    const dusk = this.festivalDusk.value;
    aimSun(sun,this.sunward,dusk);
    if (this.id === 'hub') {
      // A warm break in the sky is visible from the very first step. Lighting the
      // wick lets that light down through the blue-green shade of the canopy.
      this.hush.value = (1 - ratio) ** 2 * .52;
      this.sky.material.color.lerpColors(pigment('#ffe0dd'), pigment('#fff8ef'), ratio);
      fog.color.lerpColors(pigment('#9488a6'), pigment('#d3ad98'), ratio);
      fog.near = 7.8 + 10 * ratio;
      fog.far = 64 + 44 * ratio;
      sky.color.lerpColors(pigment('#afc8ef'), pigment('#ffece9'), ratio);
      sky.groundColor.lerpColors(pigment('#9785a8'), pigment('#a6b39d'), ratio);
      sky.intensity = 1.63 + 0.22 * ratio;
      sun.color.lerpColors(pigment('#ffdfb7'), pigment('#ffe3b2'), ratio);
      sun.intensity = 2.32 + 1.21 * ratio;
      sun.shadow.intensity = 0.74 + 0.06 * ratio;
      const heart = this.lights.heartGlow;
      heart.position.y = 6;
      heart.color.lerpColors(pigment('#ffdb92'),pigment('#fff2b8'),ratio*.72);
      heart.intensity = 1 + 1.35*ratio;
      if (dusk > 0) {
        // Violet skylight and a cool backlight leave room for the amber
        // pools from the festival's strings and the rose-colored heartwood.
        fog.color.lerp(pigment('#67578e'), dusk);
        fog.near -= 7 * dusk;
        fog.far -= 35 * dusk;
        sky.color.lerp(pigment('#768add'), dusk);
        sky.groundColor.lerp(pigment('#987591'), dusk);
        sky.intensity *= 1 - .416 * dusk;
        sun.color.lerp(pigment('#a3b9ff'), dusk);
        sun.intensity *= 1 - .71 * dusk;
        sun.shadow.intensity -= dusk * .05;
        heart.position.y -= 1.85*dusk;
        heart.color.lerp(pigment('#ff9774'),dusk);
        heart.intensity += 34*dusk;
      }
      return;
    }
    const mood = pocketLight[this.id];
    const [veil, fill, soil, rim] = coldAir[this.id];
    // Return bounce light first. As the last bed opens, the far ridge
    // comes into view and the late sun reaches the canopy.
    const daylight = ratio * (.77 + .23*ratio);
    this.hush.value = .57*(1-ratio);
    this.sky.material.color.copy(pigment(mood.skyTint));
    fog.color.lerpColors(pigment(veil), pigment(mood.mist), ratio);
    fog.near = 6.6 + (mood.near - 6.6)*ratio;
    fog.far = mood.far*(.58 + .42*daylight) + ratio*6;
    sky.color.lerpColors(pigment(fill), pigment(mood.fill), ratio);
    sky.groundColor.lerpColors(pigment(soil), pigment(mood.bounce), Math.sqrt(ratio));
    sky.intensity = mood.ambient * (.91 + ratio*.097);
    sun.color.lerpColors(pigment(rim), pigment(mood.sun), ratio);
    sun.intensity = mood.key * (.86 + .65*daylight);
    sun.shadow.intensity = .76 + .14*ratio;
  }

  pulse(at: Vector3) {
    if (this.reducedMotion) return;
    this.foothills.groundcover.pulse(at);
    this.butterflies.pulse(at);
  }

  setAwakening(progress: number) {
    season(this.beds.clock).tide.value = progress;
    if (!this.awakening && progress > 0) {
      this.awakening = createAwakening(this.id,this.beds.clock,this.ground.nearPath,
        this.crown?.crown ?? [],this.ground.lightCaps);
      this.awakening.group.position.copy(this.center);
      this.scene.add(this.awakening.group); // owned by disposeValleyScene
    }
    if (this.awakening) this.awakening.group.visible = progress > 0;
    this.updateCrown();
  }

  private updateCrown() {
    if (!this.crown) return;
    const old = this.phase === 'arrival' ? 0 : Math.min(this.healing,.75);
    this.crown.setDetail(this.lowDetail, old + (1-old)*season(this.beds.clock).tide.value);
  }

  tick(delta: number, gardener?: Vector3): void {
    if (!this.reducedMotion) this.beds.clock.value += delta;
    const {visitor} = season(this.beds.clock);
    if (gardener && !this.reducedMotion) visitor.value.set(gardener.x-this.center.x,gardener.z-this.center.z);
    else visitor.value.set(999,999);
    this.awakening?.update(this.lowDetail,this.reducedMotion);
    this.foothills.groundcover.tick(this.lightRatio, this.reducedMotion ? undefined : gardener);
    this.butterflies.tick(delta, this.lowDetail, this.lightRatio, this.reducedMotion ? undefined : gardener);
    this.pond?.tick(delta, this.reducedMotion);
    this.lanternPath?.tick(delta, this.reducedMotion, gardener, FirstFlight.in(this.scene));
    if (this.lightRatio !== this.lightTarget || this.festivalDusk.value !== this.duskTarget) {
      const remaining = this.lightTarget - this.lightRatio;
      const step = this.reducedMotion ? Math.abs(remaining) : delta / (this.id === 'hub' ? 8.5 : 12);
      this.lightRatio =
        Math.abs(remaining) <= step ? this.lightTarget : this.lightRatio + Math.sign(remaining) * step;
      const duskStep = this.reducedMotion ? 1 : delta * 0.45;
      this.festivalDusk.value += Math.max(-duskStep, Math.min(duskStep, this.duskTarget - this.festivalDusk.value));
      this.setLight(this.lightRatio);
    }
    if (this.beds.restoration) {
      const growth = this.beds.restoration;
      growth.tick(delta, this.reducedMotion);
      this.reply?.update(this.lowDetail, this.reducedMotion);
      if (this.mist) this.mist.mesh.visible = growth.fronts.some((f) => f.z < settledAge);
    }
  }

  private updateCounts(): void {
    const green = this.id === 'hub' && this.phase === 'arrival' ? 0 : this.healing;
    this.beds.setCounts(this.lowDetail, green);
    this.bedView.captureLimits();
    this.mist?.setDetail(this.lowDetail);
    this.petals.visible = !this.reducedMotion && green > 0.12;
    this.petals.count = this.beds.restoration ? (this.lowDetail ? 78 : 180)
      : Math.round((this.lowDetail ? 35 : 76) * (0.42 + this.healing * 0.58));
    this.updateCrown();
  }

  dispose(): void {
    landscapes.delete(this.scene);
    delete this.scene.userData.wickLight;
    delete this.scene.userData.restoration;
    this.mist?.dispose();
    this.air.dispose();
    this.reply?.dispose();
    this.butterflies.dispose();
    this.lanternPath?.dispose();
    this.petals.removeFromParent();
    this.petals.geometry.dispose();
    this.petals.material.dispose();
    this.petals.dispose();
    this.sky.removeFromParent();
    this.beds.group.removeFromParent();
    this.foothills.group.removeFromParent();
    this.pond?.group.removeFromParent();
    this.crown?.group.removeFromParent();
    this.sky.material.map?.dispose();
    this.sky.material.dispose();
    this.sky.geometry.dispose();
    this.ground.texture.dispose();
    this.beds.dispose();
    this.foothills.dispose();
    this.pond?.dispose();
    this.crown?.dispose();
  }
}
