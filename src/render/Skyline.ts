import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import type { GameSceneId } from './regions/types';

// A continuous band between the 3D foothills and the distant painting.
// One pixel is about ten arc minutes. Never mirror a landmark or a tree.
const width = 2048, height = 128;
const washes = {
  hub: ['#94798a','#47616c'], sunken_garden: ['#69a29e','#366969'],
  cinder_meadow: ['#cf8566','#855262'], mosslight_hollow: ['#497788','#19455a'],
  cloudmill_ridge: ['#958bb7','#546890'],
};

export function skylineProfile(id: GameSceneId, layer: number, x: number) {
  const t = x * Math.PI * 2 / width;
  const swell = Math.sin(7*t + layer*9) + .53*Math.cos(13*t+layer) + .27*Math.sin(27*t);
  const ridge = id === 'cinder_meadow' ? Math.tanh(swell*2.2)
    : id === 'cloudmill_ridge' ? 1.35*swell + .32*Math.abs(Math.sin(39*t)) : swell;
  return 82 + layer*19 - 11*ridge + 1.3*Math.sin(76*t) + .64*Math.sin(151*t);
}

export function paintSkyline(id: GameSceneId, random: () => number) {
  const sheet = document.createElement('canvas');
  sheet.width = width;
  sheet.height = height;
  const ink = sheet.getContext('2d')!;
  for (let layer = 0; layer < 2; layer++) {
    const slope = (x: number) => skylineProfile(id, layer, x);
    ink.fillStyle = washes[id][layer];
    ink.beginPath();
    ink.moveTo(0,height);
    for (let x=0; x<=width; x++) ink.lineTo(x,slope(x));
    ink.lineTo(width,height);
    ink.fill();
    if (layer === 0 && (id === 'hub' || id === 'sunken_garden')) {
      // Ruined aqueducts, with real openings onto the far painting.
      for (const start of [165, 741, 1075, 1590]) {
        const y = slope(start) - 12;
        for (let i=0; i<(id === 'hub' ? 3 : 7); i++) {
          const x = start + i*12;
          ink.beginPath();
          ink.moveTo(x,y); ink.lineTo(x+12,y); ink.lineTo(x+12,y+41);
          ink.lineTo(x+10,y+41); ink.arc(x+6,y+8,4,0,Math.PI,true);
          ink.lineTo(x+2,y+41); ink.lineTo(x,y+41); ink.fill();
        }
      }
    }
    if (id === 'cloudmill_ridge' && !layer) continue;
    const spruce = id === 'mosslight_hollow' || id === 'cloudmill_ridge';
    for (let x=7; x<width-7; x+=1+random()*4) {
      if (Math.sin(x*.048 + layer) < random()-.78 || (id === 'cinder_meadow' && random()<.78)) continue;
      const y=slope(x)+3, h=6+random()**2*(id === 'mosslight_hollow' ? 33 : 15);
      ink.beginPath();
      ink.moveTo(x,y-h);
      for (const s of [-1,1]) {
        if (spruce) {
          for (let j=1;j<=4;j++) {
            ink.lineTo(x+s*h*.033*j,y-h+j*h*.226);
            ink.lineTo(x+s*h*.014*j,y-h+j*h*.202);
          }
        } else ink.quadraticCurveTo(x+s*h*.21,y-h*.62,x+s*h*.089,y);
        ink.lineTo(x,y); ink.lineTo(x,y-h);
      }
      ink.fill();
    }
  }
  const texture = new CanvasTexture(sheet);
  texture.wrapS = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
