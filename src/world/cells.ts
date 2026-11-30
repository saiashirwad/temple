// Sorted triples of integer cell key, first member and end member.
export const cellKey = (x: number, z: number) => x * 65536 + z;

export function findCell(cells: Int32Array, key: number) {
  let lo = 0, hi = cells.length / 3;

  while (lo < hi) {
    const mid = (lo + hi) >>> 1;

    if (cells[mid * 3] < key) lo = mid + 1;
    else hi = mid;
  }

  return cells[lo * 3] === key ? lo * 3 : -1;
}

export function groupCells(groups: Map<number, number[]>) {
  const directory: number[] = [], members: number[] = [];

  for (const k of [...groups.keys()].sort((a, b) => a - b)) {
    const start = members.length;

    for (const id of groups.get(k)!) members.push(id);
    directory.push(k, start, members.length);
  }

  return { cells: Int32Array.from(directory), members: Uint32Array.from(members) };
}

export function addMember(groups: Map<number, number[]>, key: number, id: number) {
  const list = groups.get(key);

  if (list) list.push(id);
  else groups.set(key, [id]);
}
