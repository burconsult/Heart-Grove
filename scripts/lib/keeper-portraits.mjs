import { DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, Vector3 } from 'three';

// Compare the actual faces, hair and pins at the same scale. The study
// command has already loaded the fonts, SVG textures and posed garments.
export function renderKeeperPortraits(renderer, cast) {
  const sheet = document.createElement('canvas');
  const width = 472, height = 422, band = 48, gap = 10, margin = 24;
  sheet.width = 3 * width + 2 * (gap + margin);
  sheet.height = 3 * (height + band) + 2 * (gap + margin);
  const ink = sheet.getContext('2d');
  ink.fillStyle = '#fcf2d9';
  ink.fillRect(0, 0, sheet.width, sheet.height);
  ink.textAlign = 'center';
  ink.font = '36px "Study Display"';
  ink.imageSmoothingQuality = 'high';
  const scene = new Scene();
  const camera = new PerspectiveCamera(29, width / height, .03, 12);
  const key = new DirectionalLight('#ffebd3', 2.25);
  key.position.set(-3, 5, 4);
  const rim = new DirectionalLight('#ffdfa7', 2.4);
  rim.position.set(2, 3, -4);
  scene.add(new HemisphereLight('#fff6e8', '#e7d8bc', 1.48), key, rim);
  renderer.setSize(width * 2, height * 2);
  const poses = [
    ['Rowan', -.35, '#465f4c'], ['Juniper', .12, '#854c42'], ['Ferrin', .43, '#376167'],
    ['Mira', -.39, '#634763'], ['Gardener', .04, '#99522c'], ['Ember', .31, '#8e463a'],
    ['Lumen', -.27, '#51476f'], ['Sable', -.14, '#3e5c64'], ['Tavi', .4, '#425d70'],
  ];
  for (const [i, [name, angle, shade]] of poses.entries()) {
    const actor = cast.get(name);
    const hero = name === 'Gardener';
    const group = actor.group;
    scene.add(group);
    actor.applyStage('thriving');
    actor.setAttention?.(angle, .93, false, { mood: 'listening' });
    for (let frame = 0; frame <= 60; frame++) {
      actor.updateMotion(7 + frame / 30, 0, true, false, { yaw: 0, pitch: 0 });
    }
    const eyes = group.getObjectByName(hero ? 'Gardener eyes and mouth' : name.toLowerCase() + '-expression');
    const focus = eyes.getWorldPosition(new Vector3());
    focus.y -= .071;
    const range = hero ? 1.81 : 1.87;
    camera.position.set(Math.sin(angle) * range, focus.y + .12, Math.cos(angle) * range);
    camera.lookAt(0, focus.y, 0);
    renderer.render(scene, camera);

    const x = margin + i % 3 * (width + gap), y = margin + Math.floor(i / 3) * (height + band + gap);
    ink.save();
    ink.translate(x,y);
    const light = ink.createRadialGradient(width * .42, height * .53, 5, width * .42, height * .53, width * .77);
    light.addColorStop(0, '#ffe5aa');
    light.addColorStop(.64, shade);
    light.addColorStop(1, '#17313c');
    ink.fillStyle = light;
    ink.fillRect(0, 0, width, height + band);
    ink.drawImage(renderer.domElement, 0, 0, width, height);
    ink.fillStyle = shade;
    ink.fillRect(0, height, width, band);
    ink.fillStyle = '#fff4d8';
    ink.fillText(hero ? 'The gardener' : name, width / 2, height + 34);
    ink.restore();
    scene.remove(group);
  }
  return sheet.toDataURL('image/png');
}
