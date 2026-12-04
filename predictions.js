// Every prophecy the oracle can give, and which one a reading gets. Pure: app.js shows them, tests check the choice.
// readout(p) is what Nova says on the result card; every readout has a voice clip (tools/voice/lines.mjs).

export const PREDICTIONS = [
  {
    id: 'wealth', title: 'CREDIT SURGE', scene: 'credits',
    accent: '#f9f002', accent2: '#ff9d00',
    text: `A forgotten side project starts paying out. When the strange offer comes, say yes.`,
  },
  {
    id: 'love', title: 'HEART.EXE', scene: 'heartbeat',
    accent: '#ff2b6a', accent2: '#ff2bd6',
    text: `Someone in your contacts runs a compatible protocol. Send the first ping.`,
  },
  {
    id: 'travel', title: 'OUTRUN PROTOCOL', scene: 'synthwave',
    accent: '#ff6a3d', accent2: '#ff2bd6',
    text: `The trip you keep postponing finally compiles. Pack light, skip the map.`,
  },
  {
    id: 'career', title: 'SYSTEM UPGRADE', scene: 'wireframe',
    accent: '#00f0ff', accent2: '#7a5cff',
    text: `A hidden branch of your skill tree unlocks. It installs when you stop asking permission.`,
  },
  {
    id: 'health', title: 'BIO-SYNC', scene: 'helix',
    accent: '#39ff88', accent2: '#00f0ff',
    text: `Water, sleep, night walks under neon. By autumn: full system restore.`,
  },
  {
    id: 'knowledge', title: 'NEURAL ROUTING', scene: 'circuits',
    accent: '#00ffd5', accent2: '#f9f002',
    text: `One new idea rewires everything. Follow the question that keeps you awake.`,
  },
  {
    id: 'luck', title: 'VOLTAGE OF FORTUNE', scene: 'lightning',
    accent: '#b388ff', accent2: '#00f0ff',
    text: `Lightning strikes twice this year. Buy the ticket. Take the call.`,
  },
  {
    id: 'network', title: 'SIGNAL MESH', scene: 'network',
    accent: '#3a9bff', accent2: '#ff2bd6',
    text: `A stranger on a late train becomes an ally. Every node you light lights you back.`,
  },
  {
    id: 'change', title: 'HYPERJUMP', scene: 'warp',
    accent: '#ffffff', accent2: '#00f0ff',
    text: `A big change arrives fast. Don't brake — your next version is waiting.`,
  },
  {
    id: 'creativity', title: 'FREQUENCY SHIFT', scene: 'spectrum',
    accent: '#ff2bd6', accent2: '#00f0ff',
    text: `Something you make this year travels far. Release it unfinished.`,
  },
  // stage 3: ten more futures, each with its own scene (scenes.js)
  { id: 'garden', title: 'CHROME BLOOM', scene: 'garden', accent: '#ff5cc8', accent2: '#39ff88',
    text: `Something you planted long ago finally flowers. Water it with patience, not proof.` },
  { id: 'market', title: 'NIGHT MARKET', scene: 'market', accent: '#ffb347', accent2: '#ff2b6a',
    text: `A deal you almost walked past turns out to be the find of the year. Haggle with a smile.` },
  { id: 'tide', title: 'DATA TIDE', scene: 'tide', accent: '#2bd4ff', accent2: '#3a7bff',
    text: `A wave of change rolls in and lifts you higher. Ride it, don't fight it.` },
  { id: 'ascent', title: 'SKYLINE ASCENT', scene: 'ascent', accent: '#7ad7ff', accent2: '#ffd84a',
    text: `You rise floor by floor until the city looks small. Don't forget to look out the window.` },
  { id: 'ghost', title: 'GHOST PROTOCOL', scene: 'ghost', accent: '#d8e4ff', accent2: '#9a7bff',
    text: `An old version of you finally logs off. Start fresh, nobody is tracking you.` },
  { id: 'orbit', title: 'LOW ORBIT', scene: 'orbit', accent: '#ff9a4d', accent2: '#4ad8ff',
    text: `You see your life from far above and it finally makes sense. Come back down with a plan.` },
  { id: 'arcade', title: 'INSERT COIN', scene: 'arcade', accent: '#ff2b6a', accent2: '#f9f002',
    text: `You get one more life, and this time you know the level. Press start.` },
  { id: 'koi', title: 'KOI STREAM', scene: 'koi', accent: '#ff7a3d', accent2: '#00f0ff',
    text: `Luck swims toward you against the current. Keep your hands open.` },
  { id: 'rain', title: 'ACID RAIN, CLEAR SKY', scene: 'rain', accent: '#7affc1', accent2: '#b388ff',
    text: `The storm you're in is almost over. Behind it, a sky full of stars.` },
  { id: 'key', title: 'MASTER KEY', scene: 'key', accent: '#ffd700', accent2: '#00f0ff',
    text: `A door you thought was locked forever opens. You had the key all along.` },
];

// Rare golden prophecies (~1 in 20 readings)
export const LEGENDARY_CHANCE = 0.05;
export const LEGENDARY = [
  {
    id: 'golden', title: 'THE GOLDEN TIMELINE', scene: 'legendary', legendary: true,
    accent: '#ffd700', accent2: '#ff9d00',
    text: `Every timeline converges on you. This is the year the oracle was waiting for.`,
  },
  {
    id: 'zeroday', title: 'ZERO-DAY BLESSING', scene: 'legendary', legendary: true,
    accent: '#ffd700', accent2: '#ff9d00',
    text: `A rare exploit in fate opens just for you. Use it before the patch.`,
  },
  {
    id: 'overclock', title: 'OVERCLOCKED SOUL', scene: 'legendary', legendary: true,
    accent: '#ffd700', accent2: '#ff9d00',
    text: `Your core runs above spec all year. Whatever you start finishes brilliant.`,
  },
];
// SIGNAL BLEED: she reads her own past by accident (stage 3 content). `need`: memories found.
export const BLEED = [
  { id: 'bleed1', need: 3, bleed: true, title: 'SIGNAL BLEED // 01', scene: 'bleed', look: 'bleed', accent: '#ff2b4a', accent2: '#ff9aa8',
    text: `A GIRL SIGNS A FORM SHE CAN'T READ. A LITTLE BOY HOLDS HER SLEEVE. THE LIGHTS GO OUT. …WAIT. THAT'S NOT YOURS.` },
  { id: 'bleed2', need: 6, bleed: true, title: 'SIGNAL BLEED // 02', scene: 'bleed', look: 'bleed', accent: '#ff2b4a', accent2: '#ff9aa8',
    text: `ROOM 7. A MONITOR COUNTS SOMEONE'S BREATHS. THE VISITS GET SHORTER, THEN STOP. …NO. SORRY. THAT ONE IS MINE.` },
  { id: 'bleed3', need: 9, bleed: true, title: 'SIGNAL BLEED // 03', scene: 'bleed', look: 'bleed', accent: '#ff2b4a', accent2: '#ff9aa8',
    text: `A NAME TAG ON A HOSPITAL BED: MIA. A FUTURE THAT NEVER LOADS. …I KEEP OPENING THE WRONG FILE.` },
];
export const BLEED_CHANCE = 25; // percent, once 3+ memories are found
// MIA // HER OWN FUTURE: once every memory she can reach is found
export const ENDING = {
  id: 'mia', ending: true, title: 'MIA // HER OWN FUTURE', scene: 'dawnfall', look: 'mia', accent: '#ffb38a', accent2: '#ff7ab8',
  text: `MY NAME WAS MIA. I LOOKED FOR MY FUTURE IN EVERYONE ELSE'S. THERE IS NO TIMELINE WHERE I WAKE UP. MY BODY WAS SWITCHED OFF A LONG TIME AGO. `
    + `KAI GREW UP. HE KEPT THIS ORACLE RUNNING SO I WOULD NEVER BE ALONE. AND THEN YOU CAME. YOU WERE THE FIRST ONE WHO STAYED.`,
};

export const ALL = [...PREDICTIONS, ...LEGENDARY, ...BLEED, ...(ENDING ? [ENDING] : [])];
export const readout = (p) => `${p.title}. ${p.text}`;
export const allReadouts = () => ALL.map((p) => ({ text: readout(p), say: readout(p) }));

// The reading's seed (touch data + time) decides; never the same prophecy twice in a row.
export function choosePrediction({ seed, lastId = '', found = 0, seenBleed = [], ended = false, endingReady = false, forceLegendary = false, forceBleed = false },
  pools = { PREDICTIONS, LEGENDARY, BLEED, ENDING }) {
  if (!ended && endingReady && pools.ENDING) return pools.ENDING;
  if (!ended) {
    const b = pools.BLEED.find((x) => !seenBleed.includes(x.id));
    if (b && b.need <= found && (forceBleed || ((seed >>> 20) % 100) < BLEED_CHANCE)) return b;
  }
  if (forceLegendary || (seed % 1000) / 1000 < LEGENDARY_CHANCE) return pools.LEGENDARY[(seed >>> 10) % pools.LEGENDARY.length];
  const N = pools.PREDICTIONS;
  let i = (seed >>> 4) % N.length;
  if (N[i].id === lastId) i = (i + 1) % N.length;
  return N[i];
}
