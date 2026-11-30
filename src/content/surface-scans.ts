/** Detritus, exposed rock, cut earth and ageing lime render at their measured sizes. */
export const surfaceScans = [
  { id: 'leaf-bed', source: 'dry_decay_leaves', metres: 2 },
  { id: 'rock-lichen', source: 'lichen_rock', metres: 2 },
  { id: 'cut-laterite', source: 'red_laterite_soil_stones', metres: 2 },
  { id: 'wall-moss', source: 'worn_mossy_plasterwall', metres: 1.8 },
] as const;

export const SCAN = { litter: 0, rock: 1, laterite: 2, wall: 3 } as const;

export const scanFile = (id: string, size: number, data: boolean) =>
  'tex/dressing/' + id + '-' + size + (data ? '-surface.jpg' : '-colour.webp');
