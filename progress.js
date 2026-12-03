// What a visitor has found, kept across visits (localStorage 'neon-oracle-mind'), and the order memories unlock in:
// the 'first' memory before anything else, 'light' ones after it, 'heavy' ones once 4 are found.
// Storage may be missing, full, blocked or corrupt: then a visit simply stands on its own.

const HEAVY_AFTER = 4;
const fresh = () => ({ found: [], visits: 0, ended: false, lastVisit: 0, seenBleed: [], media: null });

export function createProgress({ memories, storage, now = Date.now, key = 'neon-oracle-mind' }) {
  // even reading window.localStorage throws when site data is blocked
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch (e) { storage = null; } }
  const tier = Object.fromEntries(memories.map((m) => [m.id, m.tier]));
  const first = memories.find((m) => m.tier === 'first')?.id;
  let d = load();

  function load() {
    let raw = null;
    try { raw = JSON.parse(storage.getItem(key)); } catch (e) { /* missing, blocked or corrupt */ }
    const out = fresh();
    if (!raw || typeof raw !== 'object') return out;
    if (Array.isArray(raw.found)) out.found = [...new Set(raw.found.filter((id) => id in tier))];
    if (Number.isFinite(raw.visits)) out.visits = raw.visits;
    if (Number.isFinite(raw.lastVisit)) out.lastVisit = raw.lastVisit;
    out.ended = raw.ended === true;
    if (Array.isArray(raw.seenBleed)) out.seenBleed = raw.seenBleed.filter((x) => typeof x === 'string');
    if (raw.media === 'granted' || raw.media === 'declined') out.media = raw.media;
    return out;
  }
  function save() { try { storage.setItem(key, JSON.stringify(d)); } catch (e) { /* in memory only */ } }

  const has = (id) => d.found.includes(id);
  function canUnlock(id) {
    if (!(id in tier) || has(id)) return false;
    if (tier[id] === 'first') return true;
    if (first && !has(first)) return false;
    return tier[id] !== 'heavy' || d.found.length >= HEAVY_AFTER;
  }

  return {
    get found() { return [...d.found]; },
    get visits() { return d.visits; },
    get ended() { return d.ended; },
    get media() { return d.media; },
    get seenBleed() { return [...d.seenBleed]; },
    markBleed(id) { if (!d.seenBleed.includes(id)) { d.seenBleed.push(id); save(); } },
    setEnded() { d.ended = true; save(); },
    has, canUnlock,
    // force: debug only, skips the unlock order
    add(id, force = false) {
      if (!(id in tier) || has(id) || (!force && !canUnlock(id))) return false;
      d.found.push(id); save(); return true;
    },
    setMedia(v) { d.media = v; save(); },
    startVisit() { d.visits++; d.lastVisit = now(); save(); return d.visits; },
    reset() { d = fresh(); try { storage.removeItem(key); } catch (e) { /* nothing to clear */ } },
  };
}
