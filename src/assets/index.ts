import { mount } from './inspector.ts';

const root = document.querySelector<HTMLElement>('#workspace')!;

try {
  await mount(root, new URLSearchParams(location.search));
  root.dataset.ready = 'true';
} catch (error) {
  root.dataset.error = root.textContent = String(error);
}
