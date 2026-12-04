// Every line Nova can say, in the order the clips load (spec §12): a starter pack first, then reactions and hints,
// chapter openers and hints, memories, small talk and stories, and last the app's own lines and the prediction readouts.
// Pure: it takes the story module and the readout texts, so the app (with its ?v= imports) and node share one copy.

const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
const texts = (units) => units.map((u) => u.text).filter(Boolean);

export const TRANCE_LINES = (year) => ['LOOK INTO MY EYES', 'LET YOUR TIMELINE UNFOLD', `I SEE ${year}`];
export const APP_LINES = (year) => [...TRANCE_LINES(year), 'Voice online.'];

// ~16 clips worth waiting for: how she greets you, the prologue asks, her first memory, the chapter 1 opener, a few
// taps on her, and the trance lines of a first scan (its prophecy is fetched when the scan starts)
export function STARTER(story, year) {
  const firstTap = (k) => texts((story.REACTIONS[k] || [])[0] || [])[0];
  return [
    ...texts(Object.values(story.GREETINGS)),
    ...texts([story.CHAPTERS[0].ask.afterGreet, story.CHAPTERS[0].ask.afterReading]),
    ...texts(story.MEMORIES.find((m) => m.id === 'window').lines),
    ...texts([story.CHAPTERS[1].opener]),
    ...['tap:hair', 'tap:forehead', 'tap:cheek'].map(firstTap),
    ...(year ? APP_LINES(year) : []),
  ].filter(Boolean);
}

export function voiceOrder({ story, readouts, year }) {
  const seen = new Set(), out = [];
  const add = (t) => { if (t && !seen.has(norm(t))) { seen.add(norm(t)); out.push(t); } };
  STARTER(story, year).forEach(add);
  Object.values(story.REACTIONS).forEach((lv) => texts(lv.flat()).forEach(add));
  story.CHAPTERS.forEach((c) => texts([c.opener, c.ask && c.ask.afterReading, c.ask && c.ask.afterGreet, ...c.hints, ...(c.hintsNoCam || [])].filter(Boolean)).forEach(add));
  story.MEMORIES.forEach((m) => texts(m.lines).forEach(add));
  texts(story.BONUS_FRAMES || []).forEach(add);
  texts(story.SMALL_TALK).forEach(add);
  story.STORIES.forEach((s) => texts(s.steps).forEach(add));
  // anything else in the story (greetings…) the groups above didn't name
  story.allTexts().forEach((u) => add(u.text));
  [...APP_LINES(year), ...APP_LINES(year + 1)].forEach(add);
  readouts.forEach(add);
  return out;
}

// for the voice tools and the coverage test: { text, say } for every line, the trance year and the next
export function allVoiced(year, story, readouts) {
  const say = new Map(story.allTexts().map((u) => [u.text, u.say]));
  return voiceOrder({ story, readouts, year }).map((text) => ({ text, say: say.get(text) || text }));
}
