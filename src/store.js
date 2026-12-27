// Keeps the data in one file, with a copy per day. `files` = { read(name) → text | null, write(name, text), list(folder) → names, remove(name) }.
import { normalize } from './model.js';

export const DATA = 'boards.json';
export const BACKUPS = 'backups';
export const KEEP = 14;

const parse = (text) => { try { return JSON.parse(text.replace(/^\ufeff/, '')); } catch { return null; } };
/** Text of a data file. Settings travel with it, and are ignored when the file is added to another copy. */
export const serialize = (data, settings) => JSON.stringify({ app: 'BoardWeave', ...data, settings }, null, 1);
/** → { data, settings } or null when the text is not a BoardWeave file. */
export function deserialize(text) {
  const raw = parse(text), data = normalize(raw);
  return data && { data, settings: raw.settings && typeof raw.settings === 'object' ? raw.settings : {} };
}

export function createStore(files, { delay = 300, today = localDay, onError = () => {} } = {}) {
  let pending = null, timer = 0, writing = Promise.resolve(), saved = null, backedUp = null;
  const newestFirst = async () => (await files.list(BACKUPS)).filter((n) => /^boards-\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse();

  /** Before the first save of a day, keep the file as it was. */
  async function backup() {
    const day = today();
    if (backedUp === day) return;
    const names = await newestFirst();
    if (saved && !names.includes(`boards-${day}.json`)) {
      await files.write(`${BACKUPS}/boards-${day}.json`, saved);
      for (const n of names.slice(KEEP - 1)) await files.remove(`${BACKUPS}/${n}`);
    }
    backedUp = day;
  }

  async function write() {
    clearTimeout(timer);
    if (pending === null) return true;
    const text = pending;
    pending = null;
    if (text === saved) return true;
    try {
      await backup();
      await files.write(DATA, text);
      saved = text;
      return true;
    } catch (e) {
      pending ??= text; // tried again with the next change, and before closing
      onError(e);
      return false;
    }
  }
  const flush = () => (writing = writing.then(write));

  return {
    /** → { data, settings, problem }. data is null the first time; problem is 'restored' or 'damaged' when the file was bad. */
    async load() {
      const text = await files.read(DATA);
      if (text === null) return { data: null, settings: {}, problem: null };
      const good = deserialize(text);
      if (good) { saved = text; return { ...good, problem: null }; }
      await files.write(`boards-damaged-${Date.now()}.json`, text);
      for (const n of await newestFirst()) {
        const old = deserialize(await files.read(`${BACKUPS}/${n}`) ?? '');
        if (old) return { ...old, problem: 'restored' };
      }
      return { data: null, settings: {}, problem: 'damaged' };
    },
    save(data, settings) { pending = serialize(data, settings); clearTimeout(timer); timer = setTimeout(flush, delay); },
    flush,
  };
}

export function localDay(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
