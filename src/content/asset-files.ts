import { surfaceScans, scanFile } from './surface-scans.ts';
import { dholeClips } from './dholes.ts';
import { wildlifeSites } from './ambient-wildlife.ts';
import { ambientSkins, skinFile } from './ambient-skins.ts';
import { TUNING } from './tuning.ts';
import { HERD_CLIPS } from './herd-clips.ts';
import { TEX_LAYERS } from '../generated/textures.gen.ts';
import { textureRecipes } from './texture-layers.ts';
import { propAssets } from './props.ts';

/** The texture array's layers: the baked tiles, then the poster atlas painted on its own. */
export const materialLayers = [
  ...textureRecipes.map(({ name }, index) => {
    const baked = TEX_LAYERS[index];

    if (baked?.name !== name) throw new Error(`Stale baked texture index for ${name}. Run npm run gen:tex.`);

    return baked;
  }),
  { name: 'posters', metres: 1, metal: false, mean: [0.3, 0.12, 0.08] },
  { name: 'signs', metres: 1, metal: false, mean: [0.4, 0.38, 0.3] },
] as const;

type Sex = 'm' | 'f';

export const CLIP_NAMES = ['walk_neutral_01', 'walk_slow_01', 'idle_neutral_01', 'idle_neutral_02', 'gestic_talk_neutral_01', 'sit_chair_idle_neutral_01', 'crouch_idle', 'idle_look_around_01'] as const;

export const localClips = { m: ['drink_drinking', 'drink_idle', 'sit_table_idle_neutral_01', 'close_shutter'], f: ['sweep'] } as const;

export type ClipName = (typeof CLIP_NAMES)[number] | (typeof localClips)[Sex][number];

export const AVATARS = {
  dev_m11: { file: 'dev_m11', base: 'Male_Adult_11', sex: 'm' },
  lamp_m08: { file: 'lamp_m08', base: 'Male_Adult_08', sex: 'm' },
  tea_m15: { file: 'tea_m15', base: 'Male_Adult_15', sex: 'm' },
  home_m12: { file: 'home_m12', base: 'Male_Adult_12', sex: 'm' },
  tea_m09: { file: 'tea_m09', base: 'Male_Adult_12', sex: 'm' },
  tea_m01: { file: 'tea_m01', base: 'Male_Adult_01', sex: 'm' },
  tea_m17: { file: 'tea_m17', base: 'Male_Adult_06', sex: 'm' },
  lane_m01: { file: 'lane_m01', base: 'Male_Adult_01', sex: 'm' },
  road_m08: { file: 'road_m08', base: 'Male_Adult_08', sex: 'm' },
  mosque_m15: { file: 'mosque_m15', base: 'Male_Adult_15', sex: 'm' },
  mosque_m11: { file: 'mosque_m11', base: 'Male_Adult_11', sex: 'm' },
  home_m09: { file: 'home_m09', base: 'Male_Adult_08', sex: 'm' },
  dev_f15: { file: 'dev_f15', base: 'Female_Adult_15', sex: 'f' },
  dev_f06: { file: 'dev_f06', base: 'Female_Adult_04', sex: 'f' },
  gate_f02: { file: 'gate_f02', base: 'Female_Adult_02', sex: 'f' },
  road_f11: { file: 'road_f11', base: 'Female_Adult_11', sex: 'f' },
  sweep_f06: { file: 'sweep_f06', base: 'Female_Adult_06', sex: 'f' },
  home_f06: { file: 'home_f06', base: 'Female_Adult_06', sex: 'f' },
  home_f11: { file: 'home_f11', base: 'Female_Adult_11', sex: 'f' },
} as const satisfies Record<string, { file: string; base: string; sex: Sex }>;

export const SOUND_FILES = ['bed', 'forest', 'river', 'town', 'fire', 'calls', 'steps', 'temple', 'dogs', 'window', 'frogs', 'drops', 'bamboo', 'jackal'] as const;
export const BEAST_FILES = { herd: { cow: 'beasts/elephant-cow.glb', sister: 'beasts/elephant-sister.glb', calf: 'beasts/elephant-calf.glb' }, pack: 'beasts/dhole.glb', grizzled: 'beasts/dhole-grizzled.glb', young: 'beasts/dhole-young.glb' } as const;

// The Pack cycles through these coats in slot order. Scale also sets the gait rate.
export const dholeCoats = [
  { file: BEAST_FILES.pack, id: 'dhole', clips: dholeClips, minScale: 0.94, sizeVariation: 0.14 },
  { file: BEAST_FILES.grizzled, id: 'dhole-grizzled', clips: ['idle'], minScale: 0.94, sizeVariation: 0.14 },
  { file: BEAST_FILES.young, id: 'dhole-young', clips: ['idle'], minScale: 0.88, sizeVariation: 0 },
] as const;

export interface InspectionFrame {
  target: [number, number, number];
  span: number;
}

export interface Asset {
  framing?: InspectionFrame;
  closeup?: InspectionFrame;
  id: string;
  kind: 'mesh' | 'skinned' | 'animation' | 'texture layer' | 'poster' | 'sound';
  /** Path relative to public/. Procedural meshes are addressed by specimen id. */
  file?: string;
  companions?: readonly string[];
  source: string;
  licence: string;
  /** Null where the authoring pipeline specifies no limit. */
  budgets: { textureSize?: number; triangles?: number } | null;
  reference?: string;
  /** Optional external clip to pose the mesh for a sheet. */
  inspectionClip?: string;
  /** Named animation clips embedded in this file. */
  clips?: readonly string[];
}

const rocketbox = { licence: 'MIT (Microsoft Rocketbox)', budgets: null };

const soundSource: Partial<Record<(typeof SOUND_FILES)[number], string>> = {
  bamboo: 'Yoyodaman234 / Bamboo Creaking in the Wind',
  jackal: 'Shajiarikkad / Jackal.ogg (golden jackal, Kerala), tools/sound/jackal.ts',
  temple: 'Vis M / Thakil & Nadaswaram during temple Deeparadhana', dogs: 'Nicholas Gemini / Barking dog in Rome',
  window: 'Asdofindia / Preamble to the Constitution of India Read in Malayalam',
  frogs: 'Vis M / Frog croaking after rain, Kerala', drops: 'ZooFari / Water drops dripping',
};

const soundLicence = {
  bamboo: 'CC0', jackal: 'CC BY-SA 3.0', temple: 'CC BY 4.0', dogs: 'CC BY-SA 3.0', window: 'CC0', frogs: 'CC BY-SA 4.0', drops: 'CC BY-SA 3.0',
  bed: 'CC BY-SA 4.0', forest: 'CC BY 4.0', river: 'CC0', town: 'CC0', fire: 'CC0',
  calls: 'Per recording, see sound/CREDITS.txt', steps: 'CC0',
};

const scannedTrees = [
  { species: 'banyan', parts: ['base', 'scaffold', 'crown'], source: 'BANYAN TREE by Jimmy Gunawan, Chinese Banyan by Valery.Li, Island Tree 01 by Rob Tuytel and Rico Cilliers', licence: 'CC BY 4.0 (scan and scaffold), CC0 (crown)' },
  { species: 'mango', parts: ['mango'], source: 'Mango Tree by stealth86', licence: 'CC BY 4.0' },
  { species: 'coconut', parts: ['coconut'], source: 'Coconut Palm by evolveduk', licence: 'CC BY 4.0' },
];

export const fileAssets: readonly (Asset & { file: string })[] = [
  { id: 'tree-bark-detail', kind: 'texture layer', file: 'hero-trees/bark-detail-bc7.ktx2',
    companions: ['hero-trees/bark-detail-astc.ktx2'], source: 'Island Tree 01 by Rob Tuytel and Rico Cilliers', licence: 'CC0', budgets: { textureSize: 2048 } },
  ...scannedTrees.map(({ species, parts, source, licence }) => ({
    id: 'scanned-' + species, kind: 'texture layer' as const, file: 'hero-trees/' + species + '-near-color-bc7.ktx2',
    source, licence, budgets: { textureSize: 2048 },
    companions: [species + '.json', species + '-near-wind.bin', species + '-mid-wind.bin', ...parts.flatMap(p => ['near','mid'].map(t => p + '-' + t + '.bin')),
      ...['near-color','near-surface','mid-color','mid-surface','portrait','relief'].flatMap(map => ['bc7','astc'].map(f => species + '-' + map + '-' + f + '.ktx2'))].map(f => 'hero-trees/' + f),
  })),
  ...propAssets,
  ...wildlifeSites.flatMap(({ species }) => [false, true].map(second => ({
    id: species + (second ? '-b' : ''), kind: 'skinned' as const, file: skinFile(species, second),
    ...ambientSkins[species], source: 'tools/beasts/ambient/build.py', licence: 'Project-authored',
    budgets: { textureSize: 512, triangles: 6000 },
  }))),
  ...Object.values(AVATARS).map(({ file, base, sex }) => ({
    ...rocketbox, id: file, kind: 'skinned' as const, file: `people/${file}.glb`,
    inspectionClip: `people/clips/${sex}_idle_neutral_01.glb`,
    source: `Microsoft Rocketbox / ${base}`, budgets: { textureSize: 512 },
  })),
  ...(['m', 'f'] as const).flatMap(sex => [...CLIP_NAMES, ...localClips[sex]].map(clip => ({
    ...rocketbox, id: `${sex}_${clip}`, kind: 'animation' as const, file: `people/clips/${sex}_${clip}.glb`,
    source: clip === 'sweep' || clip === 'close_shutter' ? 'Temple / tools/people/activity.ts on the Rocketbox rig' : `Microsoft Rocketbox / ${clip}`,
  }))),
  ...Object.entries(BEAST_FILES.herd).map(([member, file], index): Asset & { file: string } => {
    const stature = TUNING.herd.sizes[index]! / TUNING.herd.sizes[0]!;

    return {
      id: `elephant-${member}`, kind: 'skinned', file,
      framing: { target: [0, 1.56 * stature, 0.65 * stature], span: 4.8 },
      closeup: { target: [0, 2.48 * stature, 1.95 * stature], span: 2.65 * stature },
      reference: member === 'sister' ? 'beasts/references/periyar.webp' : 'beasts/references/mudumalai.webp',
      source: 'AnimalAnimator / African Elephant Bull v3.0 · adapted in tools/beasts/elephant.ts · photo by ' +
        (member === 'sister' ? 'Sanchaykumarg' : 'Timothy A. Gonsalves') + ' (CC BY-SA 4.0)',
      licence: 'CC BY 4.0', budgets: { textureSize: 2048 }, clips: Object.values(HERD_CLIPS),
    };
  }),
  ...dholeCoats.map(({ id, file, clips }) => ({
    id, file, clips, kind: 'skinned' as const, closeup: { target: [0, 0.542, 0.368] satisfies [number, number, number], span: 0.37 },
    source: 'tools/beasts/dhole.ts', reference: 'beasts/dhole-reference.webp', licence: 'Project-authored mesh · CC BY-SA 4.0 fur atlas', budgets: null,
  })),
  ...surfaceScans.map(({ id, source }) => ({
    id: 'scan-' + id, kind: 'texture layer' as const, file: scanFile(id, 2048, false),
    companions: [scanFile(id, 512, false), scanFile(id, 1024, true), scanFile(id, 512, true)],
    source: 'Poly Haven / ' + source, licence: 'CC0', budgets: { textureSize: 2048 },
  })),
  ...materialLayers.map(layer => {
    const atlas = layer.name === 'posters' || layer.name === 'signs';
    const generator = layer.name === 'posters' ? 'tools/posters/make.ts' : 'tools/posters/signs.ts';
    const photo = 'photo' in layer ? layer.photo : undefined;

    return {
      id: layer.name, kind: atlas ? 'poster' as const : 'texture layer' as const,
      file: `tex/${layer.name}_1024_c.webp`,
      companions: [`tex/${layer.name}_512_c.webp`, `tex/${layer.name}_512_d.jpg`],
      source: photo ? `Poly Haven / ${photo}` : atlas ? generator : 'tools/tex/layers.ts',
      licence: photo ? 'CC0' : atlas ? 'Project artwork (see tools/posters/assets/CREDITS.txt)' : 'Project-authored',
      budgets: { textureSize: 1024 },
    };
  }),
  { id: 'trail', kind: 'texture layer', file: 'tex/trail.png', source: 'tools/trail/map.ts', licence: 'Project-authored', budgets: null },
  ...SOUND_FILES.map(id => ({
    id, kind: 'sound' as const, file: `sound/${id}.mp3`, source: soundSource[id] ?? 'tools/sound/cut.ts', licence: soundLicence[id], budgets: null,
  })),
];
