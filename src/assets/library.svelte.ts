import { assetManifest, type ManifestEntry } from '../content/asset-manifest.ts';

const entries = new Map(assetManifest.flatMap(asset =>
  [asset.file ?? asset.id, ...asset.companions ?? []].map(path => [path, asset] as const),
));

const supported = [...entries.keys()].sort();
const clips = supported.filter(path => entries.get(path)?.kind === 'animation');

const kind = (path: string) =>
  entries.get(path)?.build ? 'specimen' : /\.(gltf|glb)$/i.test(path) ? 'model' : /\.(mp3|wav|ogg)$/i.test(path) ? 'audio' : 'image';

const urlOf = (path: string) => `${import.meta.env.BASE_URL}${path.split('/').map(encodeURIComponent).join('/')}`;
const people = (path: string) => path.startsWith('people/') && !path.startsWith('people/clips/');

/** What the asset library shows and does. The view reads it, and the scenario runner watches `root.dataset`. */
export class Library {
  search = $state('');
  type = $state('');
  selected = $state('');
  meta = $state('');
  night = $state(false);
  seed = $state<number>();
  clip = $state('');
  asset = $state.raw<ManifestEntry>();
  sheet = $state('');
  preview: HTMLElement | undefined;
  readonly clips = clips.map(path => ({ path, name: path.slice('people/clips/'.length, -4) }));
  readonly paths = $derived(supported.filter(path => path.toLowerCase().includes(this.search.toLowerCase()) && (!this.type || kind(path) === this.type)));
  readonly shows3d = $derived(!!this.asset && (kind(this.selected) === 'model' || !!this.asset.build));
  readonly picksClip = $derived(this.shows3d && people(this.selected));
  readonly seeded = $derived(this.shows3d && this.asset?.seed !== undefined);
  readonly turntable = $derived(this.shows3d && (this.asset?.kind === 'mesh' || this.asset?.kind === 'skinned'));
  readonly link = $derived(this.asset && !this.asset.build ? urlOf(this.selected) : '');
  private cleanup = () => {};
  private generation = 0;
  private disposed = false;

  constructor(private root: HTMLElement, params: URLSearchParams) {
    this.seed = params.has('seed') ? Number(params.get('seed')) : undefined;
    this.night = params.get('light') === 'night';
    this.clip = params.get('clip') ?? '';
    this.selected = params.get('asset') ?? '';
    addEventListener('pagehide', () => this.destroy(), { once: true });
  }

  /** Select the asset named in the address, if any. Resolves once its preview has settled. */
  async start() {
    if (!this.selected) return;

    if (!supported.includes(this.selected)) throw new Error(`Unknown asset: ${this.selected}`);
    await this.select(this.selected);
  }

  load = (path: string) => {
    const pending = this.select(path);
    const token = this.generation;

    return pending.catch(error => {
      if (!this.disposed && token === this.generation) {
        this.root.dataset.error = String(error);
        this.meta = String(error);
      }
    });
  };

  setSeed(value: number) {
    this.seed = Number.isNaN(value) ? undefined : value;
    void this.load(this.selected);
  }

  private destroy() {
    this.disposed = true;
    this.generation++;
    this.cleanup();
    this.root.replaceChildren();
  }

  private async select(path: string) {
    const { root } = this;
    delete root.dataset.ready;
    delete root.dataset.error;
    this.selected = path;
    const address = new URL(location.href);
    address.searchParams.set('asset', path);

    if (this.seed === undefined) address.searchParams.delete('seed');
    else address.searchParams.set('seed', String(this.seed));

    if (this.clip) address.searchParams.set('clip', this.clip);
    else address.searchParams.delete('clip');

    if (this.night) address.searchParams.set('light', 'night');
    else address.searchParams.delete('light');
    history.replaceState(null, '', address);
    address.searchParams.set('sheet', '1');
    this.sheet = address.href;
    this.cleanup();
    this.cleanup = () => {};

    const token = ++this.generation;
    const asset = entries.get(path)!;
    this.asset = asset;
    this.meta = 'Loading…';
    const preview = this.preview!;
    preview.replaceChildren();
    const url = urlOf(path);

    if (kind(path) === 'model' || asset.build) {
      const canvas = document.createElement('canvas');
      preview.append(canvas);

      try {
        const { inspectModel } = await import('./model.ts');

        if (this.disposed || this.generation !== token) return;

        const stop = await inspectModel(
          canvas,
          url,
          text => {
            if (token === this.generation && !this.disposed) {
              this.meta = text;

              if (text.startsWith('Preview error:')) {
                delete root.dataset.ready;
                root.dataset.error = text;
              }
            }
          },
          {
            night: this.night,
            specimen: asset.build?.(this.seed),
            framing: asset.framing,
            clipUrl: people(path) && this.clip ? urlOf(this.clip) : undefined,
          },
        );

        if (token !== this.generation || this.disposed) stop();
        else this.cleanup = stop;
      } catch (error) {
        if (token === this.generation && !this.disposed) {
          this.meta = `Could not inspect model: ${String(error)}`;
          root.dataset.error = this.meta;
          throw error;
        }
      }
    } else if (kind(path) === 'image') {
      const img = document.createElement('img');
      img.alt = path;
      preview.append(img);
      await new Promise<void>((resolve, reject) => {
        img.onload = () => {
          if (token === this.generation) this.meta = `${img.naturalWidth} × ${img.naturalHeight} pixels`;
          resolve();
        };

        img.onerror = () => reject(new Error(`Could not load image: ${path}`));
        img.src = url;
      });
    } else {
      const audio = document.createElement('audio');
      audio.controls = true;
      preview.append(audio);
      this.cleanup = () => {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
      };

      await new Promise<void>((resolve, reject) => {
        audio.onloadedmetadata = () => {
          if (token === this.generation) this.meta = `${audio.duration.toFixed(1)} seconds`;
          resolve();
        };

        audio.onerror = () => reject(new Error(`Could not load audio: ${path}`));
        audio.src = url;
      });
    }

    if (token === this.generation && !this.disposed) root.dataset.ready = 'true';
  }
}
