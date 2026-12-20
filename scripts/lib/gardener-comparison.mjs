import { Box3, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3 } from 'three';
import conceptUrl from '../../docs/art/heart-grove-cast.webp?url';
import displayFontUrl from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2?url';
import labelFontUrl from '@fontsource/nunito-sans/files/nunito-sans-latin-800-normal.woff2?url';

// These landmarks are measured in the original 1774 × 887 reference sheet.
const crop = { left: 16, top: 7, right: 842, bottom: 465 };
const views = [
  { label: 'Front three-quarter', angle: 0.38, feetX: 164, crown: 21, sole: 456 },
  { label: 'Profile', angle: 1.53, feetX: 408, crown: 22, sole: 454 },
  { label: 'Rear three-quarter', angle: 2.77, feetX: 617, crown: 22, sole: 453 },
];

function labelRow(ink, label, y, width, margin) {
  ink.fillStyle = '#344b3c';
  ink.font = '18px "Study Sans"';
  ink.fillText(label, margin, y);
  const start = margin + ink.measureText(label).width + 15;
  ink.fillStyle = '#c5baa1';
  ink.fillRect(start, y - 6, width - margin - start, 1);
}

function measurePose(group, camera) {
  const bounds = new Box3();
  const vertex = new Vector3();
  const coordinates = [];
  group.traverseVisible(mesh => {
    if (!mesh.isMesh || mesh.userData.isGroundingShadow) return;
    const positions = mesh.geometry.getAttribute('position');
    for (let i = 0; i < positions.count; i++) {
      mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
      bounds.expandByPoint(vertex);
      coordinates.push(vertex.x, vertex.y);
    }
  });
  const height = bounds.max.y - bounds.min.y;
  const bootLine = bounds.min.y + height * 0.075;
  let leftBoot = Infinity;
  let rightBoot = -Infinity;
  for (let i = 0; i < coordinates.length; i += 2) {
    if (coordinates[i + 1] >= bootLine) continue;
    leftBoot = Math.min(leftBoot, coordinates[i]);
    rightBoot = Math.max(rightBoot, coordinates[i]);
  }
  return { height, sole: bounds.min.y, feetX: (leftBoot + rightBoot) / 2 };
}

export async function renderGardenerComparison(renderer, gardener) {
  const concept = new Image();
  concept.src = conceptUrl;
  const [, displayFont, labelFont] = await Promise.all([
    concept.decode(),
    new FontFace('Study Display', `url(${displayFontUrl})`).load(),
    new FontFace('Study Sans', `url(${labelFontUrl})`).load(),
  ]);
  document.fonts.add(displayFont);
  document.fonts.add(labelFont);
  if (concept.naturalWidth !== 1774 || concept.naturalHeight !== 887) {
    throw new Error('Update the gardener crop and pose landmarks for this concept sheet.');
  }
  const sheet = document.createElement('canvas');
  sheet.width = 922;
  sheet.height = 1190;
  const ink = sheet.getContext('2d');
  const margin = 32;
  const cropWidth = crop.right - crop.left;
  const cropHeight = crop.bottom - crop.top;
  const referenceScale = (sheet.width - 2 * margin) / cropWidth;
  ink.fillStyle = '#f8f2e4';
  ink.fillRect(0, 0, sheet.width, sheet.height);
  ink.fillStyle = '#22392e';
  ink.font = '46px "Study Display"';
  ink.fillText('The gardener', margin, 58);
  ink.font = '16px "Study Sans"';
  ink.textAlign = 'right';
  ink.fillStyle = '#425340';
  ink.fillText('Heart Grove', sheet.width - margin, 51);
  ink.textAlign = 'left';
  labelRow(ink, 'Concept art', 103, sheet.width, margin);
  labelRow(ink, 'In-game model', 636, sheet.width, margin);
  ink.drawImage(concept, crop.left, crop.top, cropWidth, cropHeight,
    margin, 120, cropWidth * referenceScale, cropHeight * referenceScale);

  const scene = new Scene();
  const sky = new HemisphereLight(0xfff0d5, 0xd5c0a7, 1.4);
  const key = new DirectionalLight(0xffe4bd, 2);
  const rim = new DirectionalLight(0xffe3bc, 1.3);
  scene.add(sky, key, rim, gardener.group);
  gardener.setAccent('#f5d48b');
  gardener.setRestoredWorlds(4);
  gardener.updateMotion(0.6, 0, true, false);
  gardener.group.updateWorldMatrix(true, true);
  const camera = new OrthographicCamera();
  const target = new Vector3(0, -0.25, 0);
  const width = 340, height = 487, bootPixelX = 132;
  renderer.setSize(width * 2, height * 2);
  renderer.toneMappingExposure = 1.04;
  for (const view of views) {
    const forward = new Vector3(Math.sin(view.angle), 0.09, Math.cos(view.angle));
    camera.position.copy(target).addScaledVector(forward, 4);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const cameraLeft = new Vector3(-Math.cos(view.angle), 0, Math.sin(view.angle));
    key.position.copy(forward).multiplyScalar(3.6).addScaledVector(cameraLeft, 3.2);
    key.position.y = 5;
    rim.position.copy(forward).multiplyScalar(-2.5).addScaledVector(cameraLeft, -1.5);
    rim.position.y = 3;

    // Match both the projected head-to-sole height and the stance on the painted baseline.
    const pose = measurePose(gardener.group, camera);
    const worldPerPixel = pose.height / ((view.sole - view.crown) * referenceScale);
    const bootPixelY = (view.sole - crop.top) * referenceScale;
    camera.left = pose.feetX - bootPixelX * worldPerPixel;
    camera.right = camera.left + width * worldPerPixel;
    camera.bottom = pose.sole - (height - bootPixelY) * worldPerPixel;
    camera.top = camera.bottom + height * worldPerPixel;
    camera.near = 0.01;
    camera.far = 20;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    const center = margin + (view.feetX - crop.left) * referenceScale;
    ink.drawImage(renderer.domElement, center - bootPixelX, 656, width, height);
    ink.font = '23px "Study Display"';
    ink.textAlign = 'center';
    ink.fillStyle = '#344b3c';
    ink.fillText(view.label, center + 15, 1171);
  }
  return sheet.toDataURL('image/png');
}
