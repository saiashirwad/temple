export function writePack<T>(version: number, directory: T, arrays: ArrayBufferView[]) {
  const json = Buffer.from(JSON.stringify(directory));
  const length = 8 + Math.ceil(json.length / 4) * 4;
  const header = Buffer.alloc(length);
  header.writeUInt32LE(version);
  header.writeUInt32LE(json.length, 4);
  json.copy(header, 8);
  const parts: Buffer[] = [header];

  for (const a of arrays) {
    parts.push(Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    const pad = (4 - a.byteLength % 4) % 4;

    if (pad) parts.push(Buffer.alloc(pad));
  }

  return Buffer.concat(parts);
}
