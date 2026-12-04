// What a visitor has found, kept across visits (localStorage 'neon-oracle-mind'): where they are in Mia's story
// (`chapter`), which memory they picked in each chapter, the shapes they drew, and whether they saw the ending.
// Storage may be missing, full, blocked or corrupt: then a visit simply stands on its own.
// Saves from before the chapter story (no v: 2) start the story fresh; only the visit count is kept.

const V = 2;
const fresh = () => ({ v: V, chapter: 0, picked: {}, found: [], shapes: {}, visits: 0, ended: false, lastVisit: 0, media: null });
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export function createProgress({ chapters, storage, now = Date.now, key = 'neon-oracle-mind' }) {
  // even reading window.localStorage throws when site data is blocked
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch (e) { storage = null; } }
  const known = new Set(chapters.flatMap((c) => c.options.map((o) => o.memory)).filter(Boolean));
  let d = load();

  function load() {
    let raw = null;
    try { raw = JSON.parse(storage.getItem(key)); } catch (e) { /* missing, blocked or corrupt */ }
    const out = fresh();
    if (!isObj(raw)) return out;
    if (Number.isFinite(raw.visits)) out.visits = raw.visits;
    if (Number.isFinite(raw.lastVisit)) out.lastVisit = raw.lastVisit;
    if (raw.v !== V) return out; // an old free-order save: the story starts over
    if (Number.isInteger(raw.chapter) && raw.chapter >= 0 && raw.chapter <= chapters.length) out.chapter = raw.chapter;
    if (Array.isArray(raw.found)) out.found = [...new Set(raw.found.filter((id) => known.has(id)))];
    if (isObj(raw.picked)) for (const [k, id] of Object.entries(raw.picked)) if (known.has(id)) out.picked[k] = id;
    if (isObj(raw.shapes)) for (const [id, pts] of Object.entries(raw.shapes)) if (known.has(id) && Array.isArray(pts)) out.shapes[id] = pts;
    out.ended = raw.ended === true;
    if (raw.media === 'granted' || raw.media === 'declined') out.media = raw.media;
    return out;
  }
  function save() { try { storage.setItem(key, JSON.stringify(d)); } catch (e) { /* in memory only */ } }

  const has = (id) => d.found.includes(id);
  return {
    get chapter() { return d.chapter; },
    get picked() { return { ...d.picked }; },
    get found() { return [...d.found]; },
    get shapes() { return { ...d.shapes }; },
    get visits() { return d.visits; },
    get ended() { return d.ended; },
    get media() { return d.media; },
    has,
    // the chapter's memory came back: the story moves on to the next chapter
    pick(chapterIndex, id, shape) {
      if (!known.has(id) || has(id)) return false;
      d.found.push(id); d.picked[chapterIndex] = id;
      if (shape) d.shapes[id] = shape;
      d.chapter = chapterIndex + 1;
      save(); return true;
    },
    advance() { d.chapter++; save(); },
    setChapter(i) { d.chapter = i; save(); }, // debug only
    setEnded() { d.ended = true; save(); },
    setMedia(v) { d.media = v; save(); },
    startVisit() { d.visits++; d.lastVisit = now(); save(); return d.visits; },
    reset() { d = fresh(); try { storage.removeItem(key); } catch (e) { /* nothing to clear */ } },
  };
}
