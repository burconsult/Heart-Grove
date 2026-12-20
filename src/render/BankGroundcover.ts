import { CanvasTexture, RepeatWrapping } from 'three';
import { gardenRandom } from './ValleySky';
import type { GameSceneId } from './regions/types';

/** Patchy, wind-combed groundcover continues beyond the range of individual grass meshes. */
export function paintBankCover(id: GameSceneId) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const brush = tile.getContext('2d')!,
    random = gardenRandom(18497 + id.charCodeAt(2) * 31);
  brush.fillStyle = '#929292';
  brush.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1420; i++) {
    const x = random() * 256,
      y = random() * 256;
    const coarse = i < 420,
      width = coarse ? 3 + random() ** 2 * 18 : 1 + random() * 2.4;
    const h = width * (0.19 + 0.47 * random()),
      a = (random() - 0.65) * 0.7;
    const value = (coarse ? 77 : 86) + Math.floor(random() * 133);
    brush.fillStyle = `rgb(${value} ${value} ${value} / ${coarse ? 0.37 : 0.62})`;
    for (const xx of [x, x + (x < 128 ? 256 : -256)])
      for (const yy of [y, y + (y < 128 ? 256 : -256)]) {
        brush.beginPath();
        brush.ellipse(xx, yy, width, h, a, 0, Math.PI * 2);
        brush.fill();
      }
  }
  const texture = new CanvasTexture(tile);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 4;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 512, 512);
  const shade = new CanvasTexture(canvas),
    pixels = 512 / 180;
  function shadeRoots(x: number, z: number, rx: number, rz: number, opacity: number) {
    ctx.save();
    ctx.translate(256 + x * pixels, 256 - z * pixels);
    ctx.scale(rx * pixels, rz * pixels);
    const contact = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    contact.addColorStop(0, `rgba(35,35,35,${opacity})`);
    contact.addColorStop(0.44, `rgba(75,75,75,${opacity * 0.78})`);
    contact.addColorStop(1, 'rgba(130,130,130,0)');
    ctx.fillStyle = contact;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    shade.needsUpdate = true;
  }
  return { texture, shade, shadeRoots };
}
