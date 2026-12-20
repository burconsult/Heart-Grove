import type { GameSceneId } from './regions/types';

/** Small in-world windows share one atlas. Source
 * rectangles use the top left of the atlas, with a small inset at the seams. */
export const gatePaintings = {
  sunken_garden:    { u: .01, v: .01, size: .48, tint: '#91f5db', petal: '#ffdbde' },
  cinder_meadow:    { u: .51, v: .01, size: .48, tint: '#ffb075', petal: '#ff8868' },
  mosslight_hollow: { u: .01, v: .51, size: .48, tint: '#b0da97', petal: '#dfbdff' },
  cloudmill_ridge:  { u: .51, v: .51, size: .48, tint: '#b6cdff', petal: '#ded0ff' },
  hub:               { u: 0, v: 0, size: 1, tint: '#ffdf99', petal: '#ffbcba' },
} satisfies Record<GameSceneId, { u: number; v: number; size: number; tint: string; petal: string }>;

export function gatePaintingURL(id: GameSceneId) {
  return id === 'hub' ? '/ui/heart-grove.webp' : '/art/pocket-gardens.webp';
}

/** Load just the visited destination. Before the festival, the way home
 * shows a budding tree at dawn, without the guests' lights and bunting. */
export function crossingURL(id: GameSceneId, healing: number, portrait: boolean) {
  const name = id === 'hub' && healing < 1 ? 'grove' : id;
  return '/crossings/' + name + (portrait ? '-tall' : '') + '.webp';
}
