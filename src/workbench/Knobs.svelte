<script lang="ts">
  import { z } from 'zod';

  type Field = z.ZodNumber | z.ZodEnum<Record<string, string>> | z.ZodBoolean;

  let { schema, values, change }: {
    schema: z.ZodObject<Record<string, Field>>;
    values: Record<string, number | boolean | string>;
    change: (key: string, value: string) => void;
  } = $props();
</script>

{#each Object.entries(schema.shape) as [key, field] (key)}
  <label class="knob">
    <span>{field.description ?? key}</span>
    {#if field instanceof z.ZodBoolean}
      <input name={key} type="checkbox" checked={String(values[key]) === 'true'} onchange={e => change(key, String(e.currentTarget.checked))} />
    {:else if field instanceof z.ZodEnum}
      <select name={key} value={values[key]} onchange={e => change(key, e.currentTarget.value)}>
        {#each field.options as choice}<option value={choice}>{choice}</option>{/each}
      </select>
    {:else}
      <input name={key} type="number" value={Number(values[key])} min={field.minValue ?? undefined} max={field.maxValue ?? undefined}
        step={field.isInt ? 1 : 'any'} required oninput={e => change(key, e.currentTarget.value)} />
    {/if}
  </label>
{/each}
