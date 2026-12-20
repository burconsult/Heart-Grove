import {
  Material,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';

const SCALE = new Vector3();

export function applyShadowPolicy(root: Object3D): void {
  root.traverse((child) => {
    if (!(child instanceof Mesh) || child.userData.isGroundingShadow) {
      return;
    }

    const materials = Array.isArray(child.material) ? child.material : [child.material];
    const shadowFlags = getShadowMaterialFlags(materials);
    const forceReceiveShadow = child.userData.forceReceiveShadow === true;
    child.receiveShadow =
      forceReceiveShadow ||
      (!shadowFlags.isMostlyTransparent && !shadowFlags.isStronglyEmissive);

    child.geometry.computeBoundingSphere();
    const radius = child.geometry.boundingSphere?.radius ?? 0;
    child.getWorldScale(SCALE);
    const scale = Math.max(SCALE.x, SCALE.y, SCALE.z);
    const forceShadow = child.userData.forceShadow === true;
    child.castShadow =
      forceShadow ||
      (!child.userData.receiveOnly &&
        !shadowFlags.isMostlyTransparent &&
        !shadowFlags.isStronglyEmissive &&
        radius * scale >= 0.18);
  });
}

export function collectEmissiveMaterials(root: Object3D): MeshStandardMaterial[] {
  const materials = new Set<MeshStandardMaterial>();

  root.traverse((child) => {
    const mesh = child as Mesh;
    const childMaterials = mesh.material as Material | Material[] | undefined;
    if (!childMaterials) {
      return;
    }

    const bucket = Array.isArray(childMaterials) ? childMaterials : [childMaterials];
    bucket.forEach((material) => {
      if (
        material instanceof MeshStandardMaterial &&
        material.emissiveIntensity > 0
      ) {
        materials.add(material);
      }
    });
  });

  return [...materials];
}

function getShadowMaterialFlags(materials: Material[]): {
  isMostlyTransparent: boolean;
  isStronglyEmissive: boolean;
} {
  let isMostlyTransparent = false;
  let isStronglyEmissive = false;

  for (const material of materials) {
    if (!(material instanceof MeshStandardMaterial)) {
      continue;
    }

    if (
      material.transparent &&
      material.opacity < 0.88 &&
      material.alphaTest <= 0
    ) {
      isMostlyTransparent = true;
    }

    if (
      material.emissiveIntensity >= 0.42 &&
      material.emissive.getHex() !== 0
    ) {
      isStronglyEmissive = true;
    }
  }

  return {
    isMostlyTransparent,
    isStronglyEmissive,
  };
}
