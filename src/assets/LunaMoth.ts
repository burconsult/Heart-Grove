import { CatmullRomCurve3, Group, MeshStandardMaterial, Vector3 } from 'three';
import { createLunaWings } from './LunaWingPlates';
import { moonVelvet } from './MoonSilk';
import { FaunaSculpt } from './FaunaSculpt';

/** A perched or airborne moon moth. Its owner places the thorax and supplies the flight weight. */
export function createLunaMoth() {
  const group = new Group();
  group.name = 'Luna moth';
  const body = new FaunaSculpt();
  body.oval([0, 0.009, 0], [0.049, 0.087, 0.051], '#f1e8c5');
  body.oval([0, -0.079, -0.007], [0.039, 0.087, 0.039], '#c3be9d');
  body.oval([0, 0.096, 0.019], [0.037, 0.041, 0.037], '#e6dcb1');
  // Short overlapping guard hairs break up the silhouette in the
  // arrival close-up. They share the body material and its draw.
  const down = ['#fff1c3','#eac991','#fff6c8','#e1bb80'];
  for (let i=0; i<19; i++) {
    const a = i * 2*Math.PI/19, x = Math.sin(a), z = Math.cos(a);
    body.furLock([.021*x,.073,.021*z],[.042*x,.055,.046*z],
      [.054*x,.024+.007*Math.sin(5*a),.056*z],.009,[x,0,z],down[i%4]);
  }
  const eyes = '#51445a';
  for (const side of [-1, 1]) {
    body.oval([side * 0.027, 0.101, 0.036], [0.014, 0.016, 0.014], eyes);
    body.oval([side * 0.032, 0.109, 0.043], [0.005, 0.005, 0.004], '#e0e3c5');
    const shaft = new CatmullRomCurve3([
      new Vector3(side*.023,.125,.016), new Vector3(side*.047,.216,.014),
      new Vector3(side*.113,.267,-.006),
    ]);
    body.taper(shaft.points.map(p => p.toArray()),[.005,.004,.001],'#967351');
    // Seat every barb on the bent antenna instead of interpolating
    // its root along a line between the endpoints.
    for (let i=0;i<11;i++) {
      const t = (i+.53)/11;
      const {x,y,z} = shaft.getPoint(.19+.786*t);
      const extent = (.009+.023*Math.sin(t*Math.PI))*side;
      body.taper([[x,y,z], [x-extent*.66,y+.016,z+.003], [x-extent,y+.023,z+.005]],
        [.0019,.0032,.0004],i%2===0 ? '#d4ac66' : '#b98e59');
    }
    for (let i = 0; i < 3; i++) {
      const y = 0.043 - i * 0.03;
      body.taper(
        [
          [side * 0.026, y, 0.019],
          [side * (0.07 + i * 0.003), y - 0.015, 0.031],
          [side * 0.081, y - 0.052, 0.035],
        ],
        [0.004, 0.003, 0.001],
        '#c4b895',
      );
    }
  }
  const velvet = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    emissive: '#e5c895',
    emissiveIntensity: 0.09,
  });
  velvet.onBeforeCompile = moonVelvet;
  group.add(body.finish('Velvet thorax, legs and feathered antennae', velvet));
  const wings = createLunaWings();
  for (const pair of wings) group.add(...pair);
  return {
    group,
    update(t: number, flight: number, reducedMotion = false) {
      const amp = (0.16 + 0.26 * flight) * (reducedMotion ? 0.3 : 1);
      for (const [i, pair] of wings.entries()) {
        const side = i === 0 ? 1 : -1;
        for (const [lobe, wing] of pair.entries()) {
          const beat = t * (2.7 + 3.6 * flight);
          const flutter = Math.sin(beat - lobe * 0.46);
          // Share the main hinge so overlapping wing roots remain in their natural order.
          wing.rotation.y = side * (0.43 + amp * Math.sin(beat));
          wing.rotation.z = side * flutter * amp * (lobe ? 0.14 : 0.055);
          wing.rotation.x = lobe * amp * flutter * 0.12;
        }
      }
    },
  };
}
