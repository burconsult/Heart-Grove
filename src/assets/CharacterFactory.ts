import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import {
  getCharacterRecipe,
  type CharacterVariant,
} from './CharacterRecipes';
import type { GardenerCharacterVisual } from './CharacterVisual';
import { applyShadowPolicy } from './PrefabFactory';
import { createGroveGuide } from './GroveGuides';
import type { RegionStage } from '../world/types';

interface CharacterOptions {
  accent: string;
  variant: CharacterVariant;
}

interface CharacterMaterialBundle {
  bodyMaterials: MeshStandardMaterial[];
  accentMaterials: MeshStandardMaterial[];
  glowMaterials: MeshStandardMaterial[];
}

interface CharacterFallback extends CharacterMaterialBundle {
  group: Group;
}

interface FairyMotionNode {
  node: Object3D;
  position: Vector3;
  rotation: {
    x: number;
    y: number;
    z: number;
  };
  scale: Vector3;
}

interface FairyMotionRig {
  head: FairyMotionNode | null;
  faceRoot: FairyMotionNode | null;
  eyes: FairyMotionNode[];
  wingLeft: FairyMotionNode | null;
  wingRight: FairyMotionNode | null;
  skirt: FairyMotionNode | null;
  glow: FairyMotionNode | null;
}

export function createGardenerCharacter({
  accent,
  variant,
}: CharacterOptions): GardenerCharacterVisual {
  if (variant !== 'player') return createGroveGuide(variant, accent);
  const group = new Group();
  const fallback = createFallbackFairyBody();
  fallback.group.name = 'player-body-root';
  const accessory = createFairyAccents(accent);
  accessory.group.name = 'player-accent-root';
  group.add(fallback.group, accessory.group);
  const bodyMaterials = fallback.bodyMaterials;
  const accentMaterials = [...fallback.accentMaterials, ...accessory.accentMaterials];
  const glowMaterials = [...fallback.glowMaterials, ...accessory.glowMaterials];
  const fairyRig = resolveFairyRig(fallback.group);
  const blinkOffset = 0.82;
  applyShadowPolicy(group);

  setAccent(accent);
  applyStage('blighted');

  return {
    group,
    setAccent,
    applyStage,
    setSpeaking() {},
    updateMotion,
  };

  function setAccent(color: string): void {
    for (const material of accentMaterials) {
      material.color.set(color);
      material.emissive.set(color);
    }
    for (const material of glowMaterials) {
      material.color.set(color);
      material.emissive.set(color);
    }
  }

  function applyStage(stage: RegionStage): void {
    const tone =
      stage === 'blighted'
        ? { body: '#d9c9a9', glow: 0.78 }
        : stage === 'awakening'
          ? { body: '#f1e3bf', glow: 1.12 }
          : { body: '#fff1ce', glow: 1.52 };

    for (const material of bodyMaterials) {
      material.color.set(tone.body);
    }
    for (const material of glowMaterials) {
      material.emissiveIntensity = tone.glow;
    }
  }

  function updateMotion(
    elapsed: number,
    movementRatio: number,
    grounded: boolean,
    sprinting: boolean,
  ): void {
    const hover = grounded
      ? Math.sin(elapsed * (movementRatio > 0.05 ? 8.2 : 4.8)) *
        (0.014 + movementRatio * 0.028)
      : 0.07 + Math.sin(elapsed * 7.4) * 0.024;
    group.position.y = hover;

    if (!fairyRig) {
      return;
    }

    const flapSpeed = grounded
      ? sprinting
        ? 18
        : movementRatio > 0.05
          ? 13
          : 8
      : 20;
    const flapPhase = elapsed * flapSpeed;
    const flap = grounded
      ? 0.22 + movementRatio * 0.22 + Math.sin(flapPhase) * (0.12 + movementRatio * 0.16)
      : 0.44 + Math.sin(flapPhase) * 0.2;
    const bodySway = Math.sin(elapsed * (movementRatio > 0.05 ? 10 : 3.6)) *
      (0.02 + movementRatio * 0.025);

    if (fairyRig.wingLeft) {
      fairyRig.wingLeft.node.rotation.y =
        fairyRig.wingLeft.rotation.y - flap;
      fairyRig.wingLeft.node.rotation.z =
        fairyRig.wingLeft.rotation.z - 0.06 - movementRatio * 0.04;
    }
    if (fairyRig.wingRight) {
      fairyRig.wingRight.node.rotation.y =
        fairyRig.wingRight.rotation.y + flap;
      fairyRig.wingRight.node.rotation.z =
        fairyRig.wingRight.rotation.z + 0.06 + movementRatio * 0.04;
    }
    if (fairyRig.head) {
      fairyRig.head.node.rotation.x =
        fairyRig.head.rotation.x + 0.03 + Math.sin(elapsed * 2.8) * 0.03;
      fairyRig.head.node.rotation.y =
        fairyRig.head.rotation.y + bodySway * 1.2;
      fairyRig.head.node.rotation.z =
        fairyRig.head.rotation.z + Math.sin(elapsed * 4.2) * 0.018;
    }
    if (fairyRig.faceRoot) {
      fairyRig.faceRoot.node.position.x =
        fairyRig.faceRoot.position.x + Math.sin(elapsed * 0.9 + blinkOffset) * 0.01;
      fairyRig.faceRoot.node.position.y =
        fairyRig.faceRoot.position.y + Math.sin(elapsed * 1.8 + blinkOffset) * 0.004;
    }
    applyBlinkToEyes(
      fairyRig.eyes,
      computeBlinkOpen(elapsed, blinkOffset, movementRatio * 0.1),
    );
    if (fairyRig.skirt) {
      fairyRig.skirt.node.rotation.x =
        fairyRig.skirt.rotation.x + Math.sin(elapsed * 7 + movementRatio * 2) * 0.04;
      fairyRig.skirt.node.rotation.z =
        fairyRig.skirt.rotation.z + bodySway;
      fairyRig.skirt.node.scale.set(
        fairyRig.skirt.scale.x * (1 + movementRatio * 0.03),
        fairyRig.skirt.scale.y * (1 - movementRatio * 0.04),
        fairyRig.skirt.scale.z * (1 + movementRatio * 0.02),
      );
    }
    if (fairyRig.glow) {
      const glowPulse = 1 + Math.sin(elapsed * 5.2) * 0.08 + movementRatio * 0.06;
      fairyRig.glow.node.scale.copy(fairyRig.glow.scale).multiplyScalar(glowPulse);
      fairyRig.glow.node.rotation.y =
        fairyRig.glow.rotation.y + elapsed * 0.6;
    }
  }
}

function createFallbackFairyBody(): CharacterFallback {
  const group = new Group();
  const bodyMaterials: MeshStandardMaterial[] = [];
  const accentMaterials: MeshStandardMaterial[] = [];
  const glowMaterials: MeshStandardMaterial[] = [];
  const recipe = getCharacterRecipe('player');

  const dressMaterial = makeBodyMaterial(recipe.palette.body ?? '#f7ecff');
  const skinMaterial = makeBodyMaterial(recipe.palette.skin ?? '#f8dfc6');
  const hairMaterial = makeBodyMaterial(recipe.palette.hair ?? '#f2bedb');
  const bootMaterial = makeBodyMaterial(recipe.palette.boot ?? '#877894');
  const accentMaterial = makeAccentMaterial(recipe.palette.accent ?? '#8de3d0', 0.56);
  const glowMaterial = makeAccentMaterial(recipe.palette.glow ?? '#8de3d0', 1.28);

  const torso = new Mesh(new CylinderGeometry(0.28, 0.34, 0.76, 10), dressMaterial);
  torso.position.y = 1;
  torso.scale.z = 0.82;
  group.add(torso);

  const waist = new Mesh(new TorusGeometry(0.24, 0.03, 8, 18), accentMaterial);
  waist.position.y = 0.72;
  waist.rotation.x = Math.PI / 2;
  group.add(waist);

  const skirt = new Group();
  skirt.name = 'fairy-skirt';
  skirt.position.y = 0.58;
  const skirtCone = new Mesh(new ConeGeometry(0.46, 0.72, 6), dressMaterial.clone());
  skirtCone.scale.set(1, 0.92, 0.84);
  const petalFront = new Mesh(new SphereGeometry(0.12, 10, 10), accentMaterial.clone());
  petalFront.scale.set(0.8, 0.28, 1.52);
  petalFront.position.set(0, -0.16, 0.28);
  const petalLeft = petalFront.clone();
  petalLeft.position.set(-0.2, -0.14, 0.1);
  petalLeft.rotation.y = -0.8;
  const petalRight = petalFront.clone();
  petalRight.position.set(0.2, -0.14, 0.1);
  petalRight.rotation.y = 0.8;
  skirt.add(skirtCone, petalFront, petalLeft, petalRight);
  group.add(skirt);
  bodyMaterials.push(
    dressMaterial,
    skirtCone.material as MeshStandardMaterial,
  );
  accentMaterials.push(
    waist.material as MeshStandardMaterial,
    petalFront.material as MeshStandardMaterial,
  );

  for (const x of [-0.24, 0.24]) {
    const arm = new Mesh(new CylinderGeometry(0.055, 0.06, 0.56, 8), skinMaterial.clone());
    arm.position.set(x, 0.92, 0.05);
    arm.rotation.z = x < 0 ? 0.34 : -0.34;
    group.add(arm);

    const sleeve = new Mesh(new SphereGeometry(0.08, 10, 10), accentMaterial.clone());
    sleeve.position.set(x * 0.9, 1.08, 0.02);
    sleeve.scale.set(1.2, 0.7, 1);
    group.add(sleeve);
    accentMaterials.push(sleeve.material as MeshStandardMaterial);
  }

  for (const x of [-0.11, 0.11]) {
    const leg = new Mesh(new CylinderGeometry(0.075, 0.08, 0.54, 8), skinMaterial.clone());
    leg.position.set(x, 0.2, 0.05);
    group.add(leg);

    const boot = new Mesh(new BoxGeometry(0.14, 0.12, 0.24), bootMaterial.clone());
    boot.position.set(x, -0.02, 0.15);
    boot.rotation.x = -0.12;
    group.add(boot);
    bodyMaterials.push(boot.material as MeshStandardMaterial);
  }

  const head = new Group();
  head.name = 'fairy-head';
  head.position.set(0, 1.56, 0.04);
  const face = new Mesh(new SphereGeometry(0.28, 12, 12), skinMaterial);
  face.scale.set(1.02, 1.08, 0.96);
  const fringe = new Mesh(new SphereGeometry(0.23, 10, 10), hairMaterial);
  fringe.position.set(0, 0.14, 0.04);
  fringe.scale.set(1.16, 0.6, 1.04);
  const bunLeft = new Mesh(new SphereGeometry(0.07, 8, 8), hairMaterial.clone());
  bunLeft.position.set(-0.18, 0.08, -0.12);
  const bunRight = bunLeft.clone();
  bunRight.position.x = 0.18;
  const crown = new Mesh(new TorusGeometry(0.16, 0.02, 8, 18), accentMaterial.clone());
  crown.position.set(0, 0.28, 0);
  crown.rotation.x = Math.PI / 2;
  const crownGem = new Mesh(new SphereGeometry(0.05, 8, 8), glowMaterial.clone());
  crownGem.position.set(0, 0.28, 0.16);
  crownGem.scale.set(0.9, 1.4, 0.9);
  head.add(face, fringe, bunLeft, bunRight, crown, crownGem);
  group.add(head);
  bodyMaterials.push(
    face.material as MeshStandardMaterial,
    fringe.material as MeshStandardMaterial,
  );
  accentMaterials.push(crown.material as MeshStandardMaterial);
  glowMaterials.push(crownGem.material as MeshStandardMaterial);

  const wingLeft = new Group();
  wingLeft.name = 'fairy-wing-left';
  wingLeft.position.set(-0.22, 1.08, -0.16);
  wingLeft.rotation.y = -0.2;
  const wingLeftMesh = new Mesh(new BoxGeometry(0.02, 0.5, 0.34), glowMaterial.clone());
  wingLeftMesh.position.set(0, 0.06, -0.02);
  wingLeftMesh.rotation.set(0.24, 0, 0.24);
  const wingLeftTop = new Mesh(new BoxGeometry(0.02, 0.34, 0.22), glowMaterial.clone());
  wingLeftTop.position.set(0.02, 0.26, 0.02);
  wingLeftTop.rotation.set(0.36, 0, 0.34);
  wingLeft.add(wingLeftMesh, wingLeftTop);

  const wingRight = new Group();
  wingRight.name = 'fairy-wing-right';
  wingRight.position.set(0.22, 1.08, -0.16);
  wingRight.rotation.y = 0.2;
  const wingRightMesh = wingLeftMesh.clone();
  wingRightMesh.rotation.z = -0.24;
  const wingRightTop = wingLeftTop.clone();
  wingRightTop.position.x = -0.02;
  wingRightTop.rotation.z = -0.34;
  wingRight.add(wingRightMesh, wingRightTop);
  group.add(wingLeft, wingRight);
  glowMaterials.push(
    wingLeftMesh.material as MeshStandardMaterial,
    wingLeftTop.material as MeshStandardMaterial,
    wingRightMesh.material as MeshStandardMaterial,
    wingRightTop.material as MeshStandardMaterial,
  );

  const glow = new Group();
  glow.name = 'fairy-glow';
  glow.position.set(0, 1.14, 0.28);
  const glowOrb = new Mesh(new SphereGeometry(0.08, 8, 8), glowMaterial.clone());
  const glowRing = new Mesh(new TorusGeometry(0.14, 0.018, 8, 18), accentMaterial.clone());
  glowRing.rotation.x = Math.PI / 2;
  glow.add(glowOrb, glowRing);
  group.add(glow);
  glowMaterials.push(glowOrb.material as MeshStandardMaterial);
  accentMaterials.push(glowRing.material as MeshStandardMaterial);

  const faceFeatures = createFaceFeatures(recipe.eyeShape, recipe.blushColor, true);
  faceFeatures.name = 'fairy-face';
  faceFeatures.position.set(0, 1.56, 0.26);
  group.add(faceFeatures);

  applyShadowPolicy(group);

  return {
    group,
    bodyMaterials,
    accentMaterials,
    glowMaterials,
  };
}

function createFairyAccents(accent: string) {
  const group = new Group();
  const accentMaterial = makeAccentMaterial(accent, 0.52);
  const glowMaterial = makeAccentMaterial(accent, 1.1);
  const accentMaterials = [accentMaterial];
  const glowMaterials = [glowMaterial];
  for (const [x, y, z, scale] of [
    [-0.26, 1.46, 0.16, 0.9],
    [0.22, 1.32, 0.22, 0.74],
    [0.08, 1.68, 0.08, 0.6],
  ]) {
    const mote = new Mesh(new SphereGeometry(0.05, 8, 8), glowMaterial.clone());
    mote.position.set(x, y, z);
    mote.scale.setScalar(scale);
    mote.name = 'player-accent';
    group.add(mote);
    glowMaterials.push(mote.material as MeshStandardMaterial);
  }

  const halo = new Mesh(new TorusGeometry(0.18, 0.016, 8, 18), accentMaterial.clone());
  halo.position.set(0, 1.92, 0);
  halo.rotation.x = Math.PI / 2;
  halo.name = 'player-accent';
  group.add(halo);
  accentMaterials.push(halo.material as MeshStandardMaterial);

  return {
    group,
    accentMaterials,
    glowMaterials,
  };
}

function resolveFairyRig(root: Object3D): FairyMotionRig | null {
  const head = resolveFairyNode(root, 'fairy-head');
  const faceRoot = resolveFairyNode(root, 'fairy-face');
  const eyes = resolveFaceEyes(root);
  const wingLeft = resolveFairyNode(root, 'fairy-wing-left');
  const wingRight = resolveFairyNode(root, 'fairy-wing-right');
  const skirt = resolveFairyNode(root, 'fairy-skirt');
  const glow = resolveFairyNode(root, 'fairy-glow');

  if (!head && !faceRoot && eyes.length === 0 && !wingLeft && !wingRight && !skirt && !glow) {
    return null;
  }

  return {
    head,
    faceRoot,
    eyes,
    wingLeft,
    wingRight,
    skirt,
    glow,
  };
}

function resolveFairyNode(root: Object3D, name: string): FairyMotionNode | null {
  const node = root.getObjectByName(name);
  if (!node) {
    return null;
  }

  return {
    node,
    position: node.position.clone(),
    rotation: {
      x: node.rotation.x,
      y: node.rotation.y,
      z: node.rotation.z,
    },
    scale: node.scale.clone(),
  };
}

function resolveFaceEyes(root: Object3D): FairyMotionNode[] {
  return ['face-eye-left', 'face-eye-right']
    .map((name) => resolveFairyNode(root, name))
    .filter((node): node is FairyMotionNode => Boolean(node));
}

function createFaceFeatures(
  eyeShape: 'round' | 'soft' | 'wide' | 'bright',
  blushColor: string,
  youthful = false,
): Group {
  const group = new Group();
  const eyeMaterial = new MeshStandardMaterial({
    color: youthful ? '#47365f' : '#4d3e3b',
    roughness: 0.4,
  });
  const blushMaterial = new MeshStandardMaterial({
    color: blushColor,
    roughness: 0.5,
    transparent: true,
    opacity: 0.84,
  });

  const eyeScale = eyeShape === 'wide'
    ? [0.05, 0.07]
    : eyeShape === 'bright'
      ? [0.042, 0.062]
      : eyeShape === 'soft'
        ? [0.036, 0.052]
        : [0.04, 0.058];

  for (const x of [-0.08, 0.08]) {
    const eye = new Mesh(new SphereGeometry(0.03, 10, 10), eyeMaterial);
    eye.name = x < 0 ? 'face-eye-left' : 'face-eye-right';
    eye.position.set(x, youthful ? 0.02 : 0.01, 0);
    eye.scale.set(eyeScale[0], eyeScale[1], 0.02);
    group.add(eye);

    const highlight = new Mesh(
      new SphereGeometry(0.012, 8, 8),
      new MeshStandardMaterial({
        color: '#fff8ef',
        emissive: new Color('#fff8ef'),
        emissiveIntensity: 0.08,
        roughness: 0.24,
      }),
    );
    highlight.position.set(x + (x < 0 ? -0.008 : 0.008), 0.036, 0.014);
    highlight.scale.set(1, 1.2, 0.6);
    group.add(highlight);
  }

  for (const x of [-0.12, 0.12]) {
    const blush = new Mesh(new SphereGeometry(0.026, 8, 8), blushMaterial.clone());
    blush.position.set(x, -0.05, -0.01);
    blush.scale.set(1.4, 0.5, 0.4);
    group.add(blush);
  }

  return group;
}

function computeBlinkOpen(
  elapsed: number,
  offset: number,
  extraLift: number,
): number {
  const phase = (elapsed * 0.42 + offset) % 3.6;
  const blink =
    phase > 2.96 && phase < 3.06
      ? 0.12
      : phase > 3.06 && phase < 3.14
        ? 0.4
        : phase > 3.16 && phase < 3.22
          ? 0.18
          : 1;
  return Math.min(1.08, blink + extraLift);
}

function applyBlinkToEyes(eyes: FairyMotionNode[], openness: number): void {
  for (const eye of eyes) {
    eye.node.scale.x = eye.scale.x;
    eye.node.scale.y = eye.scale.y * openness;
    eye.node.scale.z = eye.scale.z;
  }
}

function makeBodyMaterial(color: string): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    roughness: 0.7,
  });
}

function makeAccentMaterial(color: string, intensity: number): MeshStandardMaterial {
  return new MeshStandardMaterial({
    color,
    emissive: new Color(color),
    emissiveIntensity: intensity,
    roughness: 0.28,
  });
}
