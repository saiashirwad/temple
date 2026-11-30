<script lang="ts">
  import { z } from 'zod';
  import type { KnobValues } from './surface.ts';
  import Knob from './ui/Knob.svelte';
  import Select from './ui/Select.svelte';
  import Toggle from './ui/Toggle.svelte';

  type Field = z.ZodNumber | z.ZodEnum<Record<string, string>> | z.ZodBoolean;

  type Value = KnobValues[string];

  let { schema, values, staged = [], input, commit }: {
    schema: z.ZodObject<Record<string, Field>>;
    values: KnobValues;
    /** Knobs that only reach the game after a restart. */
    staged?: string[];
    input: (key: string, value: Value) => void;
    commit?: (key: string) => void;
  } = $props();

  // z.int() reports the safe-integer range. Only a range a hand can sweep makes a slider.
  const sweep = (bound: number | null) => bound !== null && Math.abs(bound) < 1e9 ? bound : undefined;

  function step(field: z.ZodNumber) {
    if (field.isInt) return 1;
    const span = (sweep(field.maxValue) ?? 1) - (sweep(field.minValue) ?? 0);

    return span >= 20 ? 1 : span > 2 ? 0.1 : 0.01;
  }
</script>

{#each Object.entries(schema.shape) as [key, field] (key)}
  {#if field instanceof z.ZodBoolean}
    <Toggle label={field.description ?? key} checked={String(values[key]) === 'true'} onchange={checked => { input(key, checked); commit?.(key); }} />
  {:else if field instanceof z.ZodEnum}
    <Select label={field.description ?? key} value={String(values[key])} staged={staged.includes(key)} onchange={value => { input(key, value); commit?.(key); }}>
      {#each field.options as choice}<option value={choice}>{choice}</option>{/each}
    </Select>
  {:else}
    <Knob label={field.description ?? key} value={Number(values[key])} min={sweep(field.minValue)} max={sweep(field.maxValue)} step={step(field)}
      staged={staged.includes(key)} oninput={value => input(key, value)} onchange={() => commit?.(key)} />
  {/if}
{/each}
