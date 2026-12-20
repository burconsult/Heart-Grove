import { Vector4, type Camera, type Scene, type WebGLRenderer } from 'three';

const viewport = new Vector4(), scissor = new Vector4();

/** Borrow a small rectangle of the single game canvas before drawing the world.
 * Both the dressing room and the guide portraits use ordinary 2D UI canvases. */
export function drawPortraitFrame(renderer: WebGLRenderer, scene: Scene, camera: Camera,
  canvas: HTMLCanvasElement, aspect: number, height: number) {
  const source = renderer.domElement, ratio = renderer.getPixelRatio();
  const h = Math.floor(Math.min(source.height, source.width / aspect, height) / ratio);
  const w = Math.floor(h * aspect);
  if (w < 1 || renderer.getContext().isContextLost()) return;
  renderer.getViewport(viewport);
  renderer.getScissor(scissor);
  const clipped = renderer.getScissorTest(), target = renderer.getRenderTarget();
  const clear = renderer.autoClear, exposure = renderer.toneMappingExposure;
  try {
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.autoClear = true;
    renderer.toneMappingExposure = 1;
    renderer.render(scene, camera);
    canvas.getContext('2d')?.drawImage(source, 0, source.height - Math.round(h * ratio),
      Math.round(w * ratio), Math.round(h * ratio), 0, 0, canvas.width, canvas.height);
  } finally {
    renderer.toneMappingExposure = exposure;
    renderer.autoClear = clear;
    renderer.setViewport(viewport);
    renderer.setScissor(scissor);
    renderer.setScissorTest(clipped);
    renderer.setRenderTarget(target);
  }
}
