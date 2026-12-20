// Mirror the long-tailed moth that lights the first stretch of the path.
// The moving halves hinge at the thorax. The antennae and body stay still.
const wing = `<path d="M59 32C41 11 18 12 4 7Q7 24 21 30L16 32Q21 41 37 39C30 49 50 56 33 71C49 66 43 54 52 50Q59 44 59 32Z" fill="url(#moth-silk)" stroke-width="2"/>
  <g stroke="#47765b" opacity=".8" stroke-width="1">
    <path d="M7 11Q27 18 58 33Q35 20 29 18M58 35Q39 28 24 32M58 36L37 39M57 38L42 51M55 41Q47 45 44 60"/>
    <circle cx="31" cy="25" r="5" stroke-width="2" fill="#ffedaf"/><circle cx="32" cy="25" r="2.5" fill="#173e38"/>
    <path d="M42 40Q34 44 43 47Q49 43 42 40" fill="#218678"/>
  </g><path d="M14 16L20 19M24 34L30 35M39 27L48 31M49 45L45 51"/>`;

const branch = `<svg class="start-branch" viewBox="0 0 166 52" aria-hidden="true">
  <g fill="none" stroke="#f9d18b" stroke-linecap="round" stroke-width="1.7">
    <path d="M5 30C56 41 90 14 153 29Q96 6 79 18Q70 25 80 26Q86 25 83 20M33 32Q71 47 112 24"/>
  </g>
  <g fill="#e3c174">
    <path d="M56 31Q34 15 15 22Q32 34 56 31M54 30Q56 13 71 7Q70 24 54 30M60 37Q46 36 36 46Q50 49 60 37M96 31Q105 39 125 32Q116 25 96 31M135 23Q150 22 159 10Q144 10 135 23"/>
    <path d="M26 29Q13 42 2 39Q11 30 26 29M109 16Q99 3 85 5Q92 16 109 16"/>
  </g>
  <path fill="#ffefb8" d="M147 24Q149 33 158 34Q149 35 147 44Q145 35 136 34Q145 33 147 24"/>
  <g fill="#ffb2a2"><circle cx="43" cy="14" r="3.5"/><circle cx="36" cy="12" r="2"/><circle cx="83" cy="42" r="3"/><circle cx="90" cy="40" r="2"/></g>
</svg>`;

export const mothCrest = `<div class="start-crest" aria-hidden="true">
  ${branch}
  <svg class="start-moth" viewBox="0 0 120 78" fill="none" stroke="#ffdf95" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">
    <defs><linearGradient id="moth-silk" x1="0" y1="0" x2=".85" y2=".6">
      <stop stop-color="#fff7bf"/><stop offset=".36" stop-color="#a4edc6"/><stop offset="1" stop-color="#5fb89f"/>
    </linearGradient></defs>
    <g class="start-wing">${wing}</g><g transform="translate(120 0) scale(-1 1)"><g class="start-wing">${wing}</g></g>
    <path d="M59 28Q59 15 49 10M61 28Q61 15 71 10M60 18Q55 11 60 5Q65 11 60 18Z"/>
    <path d="M60 25C53 24 57 47 60 52C63 47 67 24 60 25Z" fill="#ffedb2"/>
    <path fill="#ff997a" stroke="#fff1bc" d="M60 48C56 43 45 38 50 31Q55 26 60 33Q65 26 70 31C75 38 64 43 60 48Z"/>
    <path fill="#fff5cb" stroke="none" d="M60 33Q61 39 66 39Q61 40 60 46Q59 40 54 39Q59 39 60 33"/>
    <circle cx="60" cy="24" r="3.4" fill="#fffbd6"/>
  </svg>
  ${branch}
</div>`;

export const meadowAir = Array.from({length: 45}, (_, i) => {
  const petal = i % 4 === 0;
  const scale = .55 + ((i * 17) % 10) / 10;
  return `<i class="${petal ? 'meadow-petal' : 'meadow-mote'}"
    style="left:${(i * 61 + 3) % 100}%;top:${petal ? -5 : (i * 43 + 14) % 94}%;--size:${scale};animation-duration:${(petal ? 13 : 5) + i % 7}s;animation-delay:-${i * 2.38}s"></i>`;
}).join('');
