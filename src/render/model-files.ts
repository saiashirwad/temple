// Every .glb the game draws loads through here. A release build gzips the files that shrink
// (tools/build/gzip-models.ts), because static hosts rarely compress model/gltf-binary and the
// people and beasts lose about 40% of their bytes. The dev server serves them as they are.
import { gltf } from '@typegpu/kit';

/** Fetches a model file and unzips it when the build gzipped it. */
async function fetchModel(url: string) {
  // Maps shared between props carry their content hash in the filename, so a cached copy is current.
  const response = await fetch(url, url.includes('/models/shared/') ? { cache: 'force-cache' } : undefined);

  if (!response.ok) return response;
  const bytes = await response.arrayBuffer();
  const head = new Uint8Array(bytes, 0, 2);

  if (head[0] !== 0x1f || head[1] !== 0x8b) return { ok: true, status: response.status, arrayBuffer: async () => bytes };
  const unzipped = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

  return { ok: true, status: response.status, arrayBuffer: async () => unzipped };
}

/** `gltf.load` for files from public/, which may be gzipped in a release build. */
export function loadModel<const Name extends string = never>(url: string, options: Omit<gltf.LoadOptions<Name, false>, 'fetch'> = {}) {
  return gltf.load<Name>(url, { ...options, fetch: fetchModel });
}
