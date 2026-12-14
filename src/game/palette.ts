// Search the authored catalogue by name or stable ID, without exposing shortcut keys.
import { SPOTS } from '../content/viewpoints.ts';
import { TIMES } from '../content/time.ts';
import { RUNS } from './presets.ts';

const groups = ['All', 'Places', 'Encounters', 'Time', 'Actions'] as const;

type Group = typeof groups[number];

type Choice = { name: string; id: string } & (
  | { group: 'Places' | 'Encounters'; key: string }
  | { group: 'Time'; name: typeof TIMES[number] }
  | { group: 'Actions'; id: 'above' | 'torch' | 'crouch' | 'jump' | 'examine' | 'restart' }
);

const catalogue: Choice[] = [];
const places = new Set<string>();

// Some shots have both a descriptive key and a single-letter alias.
for (const [key, spot] of Object.entries(SPOTS)) {
  if (places.has(spot.shot)) continue;
  places.add(spot.shot);
  catalogue.push({ group: 'Places', name: spot.name, id: spot.shot, key });
}

for (const [key, run] of Object.entries(RUNS)) catalogue.push({ group: 'Encounters', name: run.name, id: run.id, key });

for (const name of TIMES) catalogue.push({ group: 'Time', name, id: name });

catalogue.push(
  { group: 'Actions', id: 'above', name: 'Switch between walking and a view from above' },
  { group: 'Actions', id: 'torch', name: 'Toggle torch' },
  { group: 'Actions', id: 'crouch', name: 'Crouch or stand' },
  { group: 'Actions', id: 'jump', name: 'Jump' },
  { group: 'Actions', id: 'examine', name: 'Look closer' },
  { group: 'Actions', id: 'restart', name: 'Restart the walk' },
);

const normalize = (text: string) => text.toLowerCase().replace(/[-\s]+/g, ' ').trim();

export function searchPalette(query: string, group: Group = 'All') {
  const phrase = normalize(query);
  const words = phrase.split(' ');

  const matches = catalogue.filter(item => {
    if (group !== 'All' && item.group !== group) return false;
    const key = 'key' in item && item.key.length > 1 ? item.key : '';
    const text = normalize(`${item.name} ${item.id} ${key} ${item.group}`);

    return words.every(word => text.includes(word));
  });

  const exact = (item: Choice) => normalize(item.name) === phrase || normalize(item.id) === phrase;

  return matches.sort((a, b) => Number(exact(b)) - Number(exact(a)));
}

export function installPalette(release: () => void, currentTime: () => string, choose: (choice: Choice) => void) {
  const launcher = document.querySelector<HTMLButtonElement>('#explore')!;
  const dialog = document.querySelector<HTMLDialogElement>('#palette')!;
  const input = dialog.querySelector('input')!;
  const filters = dialog.querySelector('[role=group]')!;
  const list = dialog.querySelector<HTMLElement>('#choices')!;
  const status = dialog.querySelector('[role=status]')!;
  let group: Group = 'All';
  let results: Choice[] = [];
  let active = 0;

  function highlight(index: number, scroll: boolean) {
    list.children[active]?.setAttribute('aria-selected', 'false');
    active = index;
    const option = list.children[index];
    option.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', option.id);

    if (scroll) option.scrollIntoView({ block: 'nearest' });
  }

  function select(choice: Choice) {
    dialog.close();
    launcher.blur();
    choose(choice);
  }

  function render() {
    results = searchPalette(input.value, group);
    list.replaceChildren();
    list.scrollTop = 0;
    status.textContent = `${results.length} ${results.length === 1 ? 'result' : 'results'}`;

    if (!results.length) {
      input.removeAttribute('aria-activedescendant');
      const empty = document.createElement('p');
      empty.textContent = 'No matches. Try another name or filter.';
      list.append(empty);

      return;
    }

    results.forEach((item, index) => {
      const row = document.createElement('div');
      row.id = `choice-${index}`;
      row.role = 'option';
      row.textContent = item.name.charAt(0).toUpperCase() + item.name.slice(1);
      const tag = document.createElement('small');
      tag.textContent = item.group === 'Time' && currentTime() === item.name ? 'Current' : item.group;
      row.append(tag);
      row.onmousedown = e => e.preventDefault();
      row.onpointermove = e => {
        if (e.pointerType === 'mouse' && index !== active) highlight(index, false);
      };

      row.onclick = () => select(item);
      list.append(row);
    });
    highlight(0, false);
  }

  function filter(next: Group) {
    group = next;

    for (const button of filters.children) button.setAttribute('aria-pressed', String(button.textContent === group));
    render();
    input.focus();
  }

  for (const label of groups) {
    const button = document.createElement('button');
    button.textContent = label;
    button.onclick = () => filter(label);
    filters.append(button);
  }

  function open() {
    if (document.pointerLockElement) document.exitPointerLock();
    release();
    input.value = '';
    dialog.showModal();
    filter('All');
  }

  launcher.onclick = open;
  dialog.querySelector('button')!.onclick = () => dialog.close();
  input.oninput = render;
  dialog.onkeyup = e => e.stopPropagation();
  dialog.onkeydown = e => {
    e.stopPropagation();

    if (e.target !== input || e.isComposing || !results.length) return;

    if (e.key === 'Enter') {
      e.preventDefault();

      if (!e.repeat) select(results[active]);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      highlight((active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length, true);
    }
  };

  addEventListener('keydown', e => {
    if (dialog.open || e.isComposing || e.altKey || e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable], #workspace')) return;

    if (e.ctrlKey || e.metaKey ? e.key.toLowerCase() !== 'k' : e.key !== '/') return;
    e.preventDefault();
    e.stopImmediatePropagation();

    if (!e.repeat) open();
  }, true);
}
