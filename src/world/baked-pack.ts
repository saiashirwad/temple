// A UTF-8 directory followed by eight-byte-aligned typed array payloads.
export function readPack<T>(buffer: ArrayBuffer, version: number) {
  const header = new Uint32Array(buffer, 0, 2);
  const start = 8 + Math.ceil(header[1] / 8) * 8;

  if (header[0] !== version || start > buffer.byteLength) throw new Error('Invalid World pack');
  const directory: T = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, header[1])));
  let offset = start;

  function take<T>(ArrayType: { new (b: ArrayBuffer, o: number, n: number): T; BYTES_PER_ELEMENT: number }, count: number) {
    const data = new ArrayType(buffer, offset, count);
    offset += Math.ceil(count * ArrayType.BYTES_PER_ELEMENT / 8) * 8;

    return data;
  }

  function finish() {
    if (offset !== buffer.byteLength) throw new Error('Invalid World pack length');
  }

  return { directory, take, finish };
}

export async function fetchPack(url: string) {
  const response = await fetch(url);

  if (!response.ok || !response.body) throw new Error('Could not load World pack ' + url);

  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
