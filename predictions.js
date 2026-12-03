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
export const BLEED = [];
export const BLEED_CHANCE = 25; // percent, once 3+ memories are found
// MIA // HER OWN FUTURE: once every memory she can reach is found
export const ENDING = null;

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
