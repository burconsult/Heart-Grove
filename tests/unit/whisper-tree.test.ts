import { Mesh, PlaneGeometry } from 'three';
import { expect, it, vi } from 'vitest';
import { createListeningTree } from '../../src/render/MosslightLandmarks';

// Avoid the browser canvas textures. Keep the actual shelf fungi, tendrils and pods.
vi.mock('../../src/render/MosslightWood', async () => {
  const { Group, MeshBasicMaterial } = await import('three');
  return { createWhisperAlder: () => new Group(), createLitterShadow: () => new MeshBasicMaterial() };
});

it('keeps the Whisper Tree decorations on their shared sightline when mounted away from the origin', () => {
  const { group } = createListeningTree();
  group.position.set(-24.25, 0, 17.8);
  const attachments = group.children.filter(child => child instanceof Mesh && !(child.geometry instanceof PlaneGeometry));
  expect(attachments.length).toBeGreaterThan(12);
  for (const mesh of attachments) {
    const material = (mesh as Mesh).material;
    if (Array.isArray(material)) throw new Error('Expected one material per decoration');
    expect(material.userData.treeSightline).toBe(true);
    const shader = { uniforms: {} as Record<string, {value: unknown}>, vertexShader: '', fragmentShader: '' };
    material.onBeforeCompile(shader as Parameters<typeof material.onBeforeCompile>[0], {} as Parameters<typeof material.onBeforeCompile>[1]);
    expect(shader.uniforms.treeAnchor.value).toBe(group.position);
  }
});
