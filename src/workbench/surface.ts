import { z } from 'zod';

type Knob = z.ZodNumber | z.ZodBoolean | z.ZodEnum<Record<string, string>>;

type Schema = z.ZodObject<Record<string, Knob>>;

export type KnobValues = Record<string, number | boolean | string>;

/** Labels and constraints live on the schema. The URL and form share this decoder. */
export function readKnobs<S extends Schema>(schema: S, defaults: z.output<S>, params: URLSearchParams): z.output<S> {
  const json = params.get('knobs');
  const base = json === null ? defaults : schema.parse(JSON.parse(json));
  const input = new Map<string, string | number | boolean>(Object.entries(base));

  for (const [key, field] of Object.entries(schema.shape)) {
    const raw = params.get(key);

    if (raw === null) continue;

    if (field instanceof z.ZodBoolean) input.set(key, ['1', 'true'].includes(raw) ? true : ['0', 'false'].includes(raw) ? false : raw);
    else if (field instanceof z.ZodNumber) input.set(key, raw.trim() ? Number(raw) : NaN);
    else input.set(key, raw);
  }

  return schema.parse(Object.fromEntries(input));
}

/** A Control surface maps validated knobs to World values and judges the installed result. */
export interface ControlSurface<S extends Schema, Values, World> {
  title: string;
  schema: S;
  defaults: z.output<S>;
  resolve(knobs: z.output<S>): Values;
  scenario(world: World, values: Values): { verdict: 'pass' | 'fail'; reason: string };
}
