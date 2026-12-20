import { ACESFilmicToneMapping, Box3, DefaultLoadingManager, DirectionalLight, HemisphereLight, OrthographicCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { buildPlayerAvatar } from '../../src/player/PlayerAvatar.ts';
import { createGroveGuide } from '../../src/assets/GroveGuides.ts';
import { createWoodlandAnimal } from '../../src/assets/AnimalFactory.ts';
import { createHummingbird, createPerchedCrow } from '../../src/assets/GardenBirds.ts';
import { createLunaMoth } from '../../src/assets/LunaMoth.ts';
import definitions from '../../src/content/dialogue/npcs.json';
import { renderKeeperPortraits } from './keeper-portraits.mjs';
import { renderGardenerComparison } from './gardener-comparison.mjs';

export async function renderCharacterStudy() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffefcf, 0xc4b79e, 1.65));
  const sun = new DirectionalLight(0xffefce, 2.1);
  sun.position.set(-3, 5, 4);
  const rim = new DirectionalLight(0xcbdfea, 1.15);
  rim.position.set(3, 2, -4);
  scene.add(sun, rim);
  const camera = new OrthographicCamera();
  const sheets = {};
  const ready = new Promise((resolve, reject) => {
    DefaultLoadingManager.onLoad = resolve;
    DefaultLoadingManager.onError = url => reject(new Error('Could not load character texture ' + url));
  });
  DefaultLoadingManager.itemStart('character-study');
  const guides = ['Juniper', 'Rowan', 'Mira', 'Sable', 'Ferrin', 'Ember', 'Lumen', 'Tavi'];
  const gardener = buildPlayerAvatar('#e7bc69');
  gardener.updateMotion(0.45, 0, true, false);
  const humans = [['Gardener', gardener.group, 0.31], ['Cloak & field bag', gardener.group, 2.64]];
  const cast = new Map([['Gardener', gardener]]);
  for (const name of guides) {
    const id = name.toLowerCase();
    const guide = createGroveGuide(id, definitions.find(n => n.id === id).accent);
    cast.set(name, guide);
    guide.updateMotion(0.85, 0, true, false);
    humans.push([name, guide.group, -0.22]);
  }
  const creatures = [
    ['Fox', createWoodlandAnimal('fox').object, -0.94],
    ['Fallow deer', createWoodlandAnimal('deer').object, -0.95],
    ['Stag', createWoodlandAnimal('deer', 0.92, { antlers: true }).object, -0.87],
    ['Wolf', createWoodlandAnimal('wolf').object, -0.91],
  ];
  const crow = createPerchedCrow(0.42);
  crow.update(0.6);
  creatures.push(['Crow', crow.group, -1.05]);
  for (const [name, color] of [['Jewel hummingbird', 'rose'], ['Ridge hummingbird', 'gold']]) {
    const bird = createHummingbird(color, 0.22);
    bird.update(0.33);
    creatures.push([name, bird.group, -1.05]);
  }
  const moth = createLunaMoth();
  moth.update(0.23, 0.3);
  creatures.push(['Luna moth', moth.group, 0.1]);

  // Await any authored SVG textures before freezing each pose.
  DefaultLoadingManager.itemEnd('character-study');
  await ready;
  gardener.updateMotion(0.45, 0, true, false);
  for (const [title, records, columns, height] of [
    ['People', humans, 5, 435], ['Wildlife', creatures, 4, 300],
  ]) {
    const width = 322, labelHeight = 43;
    renderer.setSize(width, height);
    const sheet = document.createElement('canvas');
    sheet.width = width * columns;
    sheet.height = (height + labelHeight) * Math.ceil(records.length / columns);
    const ink = sheet.getContext('2d');
    ink.fillStyle = '#f2ecdb';
    ink.fillRect(0, 0, sheet.width, sheet.height);
    for (const [index, [name, object, angle]] of records.entries()) {
      scene.add(object);
      object.updateWorldMatrix(true, true);
      camera.position.set(Math.sin(angle) * 4, 0.54, Math.cos(angle) * 4);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const bounds = new Box3();
      const vertex = new Vector3();
      object.traverseVisible(mesh => {
        if (!mesh.isMesh || mesh.userData.isGroundingShadow) return;
        const positions = mesh.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
          mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
          bounds.expandByPoint(vertex);
        }
      });
      const size = bounds.getSize(new Vector3());
      const center = bounds.getCenter(new Vector3());
      const span = Math.max(size.y, size.x * height / width) * 1.12;
      camera.top = center.y + span / 2;
      camera.bottom = center.y - span / 2;
      camera.left = center.x - span * width / height / 2;
      camera.right = center.x + span * width / height / 2;
      camera.near = 0.01;
      camera.far = 16;
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
      const x = index % columns * width, y = Math.floor(index / columns) * (height + labelHeight);
      ink.drawImage(renderer.domElement, x, y);
      ink.textAlign = 'center';
      ink.font = '22px Georgia, serif';
      ink.fillStyle = '#32453b';
      ink.fillText(name, x + width / 2, y + height + 18);
      scene.remove(object);
    }
    sheets[`character-study-${title.toLowerCase()}`] = sheet.toDataURL('image/png');
  }
  sheets['gardener-reference-comparison'] = await renderGardenerComparison(renderer, gardener);
  sheets['character-study-portraits'] = renderKeeperPortraits(renderer, cast);
  renderer.dispose();
  return sheets;
}
