// Nova's words and reactions, as data. mind.js decides when; this file only says what.
// Every text here is voiced: tools/voice/lines.mjs collects allTexts() and renders a clip for each.
// A unit: { text, say?, feel?, ms?, sign?, act?, actData? }. `say` is the spoken form when it differs from the text.

// Unprompted small talk. `when`: only in that app mode ('dream' | 'idle') or that part of the day (cosmetic only).
export const SMALL_TALK = [
  { text: 'HEY… ARE YOU THERE?', when: 'dream', feel: 'thinking' },
  { text: 'I CAN SEE YOUR FUTURE', when: 'dream', feel: 'smug' },
  { text: 'SWIPE, IF YOU DARE', when: 'dream', feel: 'fang' },
  { text: "I'VE BEEN WAITING FOR YOU", when: 'dream', feel: 'shy' },
  { text: 'COME CLOSER', when: 'dream', act: 'leanIn' },
  { text: "DON'T BE SHY", when: 'dream', feel: 'giggle' },
  { text: 'I KNOW WHAT YOU WANT TO ASK', feel: 'smug' },
  { text: 'I SEE YOU', when: 'dream', feel: 'smug' },
  { text: 'HI THERE', when: 'dream', feel: 'smile' },
  { text: 'PSST… OVER HERE', when: 'dream', feel: 'fang' },
  { text: 'WHO ARE YOU?', feel: 'thinking', sign: '?' },
  { text: 'HELLO? CAN YOU HEAR ME?', when: 'dream', feel: 'thinking' },
  { text: 'HI! OVER HERE!', when: 'dream', feel: 'joy' },
  { text: 'OH! HELLO…', when: 'dream', feel: 'surprised' },
  { text: 'SO QUIET IN THE NETWORK TODAY', feel: 'sleepy' },
  { text: 'YOU CAN POKE ME, YOU KNOW', when: 'idle', feel: 'fang' },
  { text: 'YOUR FINGER. THE GLASS. I DON’T BITE', when: 'idle', feel: 'smug' },
  { text: 'LATE EVENING ALREADY, HUH?', when: 'evening', feel: 'smile' },
  { text: 'YOU SHOULD BE ASLEEP, YOU KNOW', when: 'night', feel: 'sleepy' },
  { text: 'MORNING. THE FUTURE LOOKS FRESH TODAY', when: 'morning', feel: 'joy' },
];

// Short "futures I've seen" — told only after a long quiet spell.
export const STORIES = [
  { id: 'cat', steps: [
    { text: 'WANT TO HEAR A FUTURE I SAW?', feel: 'excited' },
    { text: 'A CAT WALKS ACROSS A KEYBOARD AND BUYS ONE SHARE OF A TINY COMPANY', feel: 'giggle' },
    { text: 'TEN YEARS LATER, THAT CAT IS THE RICHEST CAT IN THE CITY', feel: 'joy', sign: 'sparkle' },
  ] },
  { id: 'song', steps: [
    { text: 'I SAW A GIRL HUMMING ON A NIGHT TRAIN', feel: 'hum', sign: 'note' },
    { text: 'A STRANGER RECORDED IT. NOW HALF THE WORLD HUMS IT', feel: 'smile' },
    { text: 'SHE STILL DOESN’T KNOW', feel: 'smug' },
  ] },
  { id: 'umbrella', steps: [
    { text: 'ONCE I SAW TWO PEOPLE SHARE AN UMBRELLA', feel: 'shy' },
    { text: 'SEVENTY YEARS. SAME UMBRELLA', feel: 'love', sign: 'heart' },
  ] },
  { id: 'robot', steps: [
    { text: 'IN ONE FUTURE, A DELIVERY ROBOT GETS LOST', feel: 'thinking' },
    { text: 'IT FINDS A PARK, SITS DOWN AND WATCHES THE DUCKS', feel: 'smile' },
    { text: 'BEST DAY OF ITS LIFE. I CHECKED', feel: 'giggle', sign: 'note' },
  ] },
];

// What she does when you do something to her. REACTIONS[key][level] = variants; the level rises when you repeat
// the same thing within a short while (0 playful, 1 a bit annoyed, 2 done with it).
export const REACTIONS = {
  'tap:hair': [
    [{ text: 'MY HAIR?', feel: 'shy' }, { feel: 'shy', sign: 'heart' }],
    [{ feel: 'smile' }],
  ],
  'tap:forehead': [
    [{ text: 'HEY! THAT’S MY CHIP', feel: 'surprised', sign: '!' }],
    [{ text: 'STOP POKING MY CHIP', feel: 'pout', sign: 'vein' }],
    [{ feel: 'angry', act: 'turnAway', actData: { ms: 2500 } }],
  ],
  'tap:cheek': [
    [{ text: 'AH—', feel: 'shy', sign: 'heart' }, { feel: 'shy' }],
    [{ text: 'MY FACE IS NOT A BUTTON', feel: 'pout' }],
    [{ feel: 'pout', act: 'turnAway', actData: { ms: 2000 } }],
  ],
  'tap:nose': [
    [{ text: 'HEHE, BOOP', feel: 'giggle', sign: 'note' }, { feel: 'giggle' }],
    [{ text: 'NOT THE NOSE', feel: 'pout' }],
    [{ feel: 'pout' }],
  ],
  'tap:eyes': [
    [{ act: 'blink', feel: 'surprised' }],
    [{ text: 'OW. EYES.', feel: 'pout', act: 'blink' }],
    [{ feel: 'angry', act: 'blink' }],
  ],
  'tap:mouth': [
    [{ text: 'MM?', feel: 'thinking', sign: '?' }],
    [{ feel: 'pout' }],
  ],
  'tap:ear': [
    [{ act: 'crackle' }],
    [{ act: 'crackle', text: 'THAT’S MY EARPIECE. IT CRACKLES', feel: 'pout' }],
    [{ act: 'crackle', feel: 'pout' }],
  ],
  'tap:body': [
    [{ feel: 'surprised' }],
    [{ text: 'PERSONAL SPACE, PLEASE', feel: 'pout' }],
  ],
  pat: [
    [{ text: 'HEHE… THAT’S NICE', feel: 'shy', sign: 'heart' }, { text: 'MORE, MORE', feel: 'love', sign: 'heart' }],
    [{ feel: 'love', sign: 'heart' }],
  ],
  spam: [
    [{ text: 'HMPH. I’M NOT TALKING TO YOU', feel: 'pout', sign: 'vein', act: 'turnAway', actData: { ms: 4000 } }],
    [{ feel: 'angry', sign: 'vein', act: 'turnAway', actData: { ms: 5000 } }],
  ],
  longPress: [
    [{ text: 'OH… WARM', feel: 'calm', act: 'closeEyes', actData: { ms: 2500 } }],
    [{ feel: 'calm', act: 'closeEyes', actData: { ms: 2500 } }],
  ],
  'shake:light': [
    [{ text: 'WHOA…', feel: 'dizzy' }, { feel: 'dizzy' }],
    [{ text: 'THE ROOM IS SPINNING', feel: 'dizzy' }],
  ],
  'shake:hard': [
    [{ text: 'HEY! STOP THAT!', feel: 'angry', sign: 'vein' }],
    [{ text: 'I SAID STOP!', feel: 'angry', sign: 'vein' }],
    [{ feel: 'dizzy' }],
  ],
  'pose:faceDown': [
    [{ text: '…IT’S DARK IN HERE', feel: 'sad' }],
    [{ feel: 'sleepy' }],
  ],
  'pose:flat': [
    [{ text: 'OH. YOU’RE ABOVE ME NOW', feel: 'surprised', act: 'lookUp' }],
    [{ act: 'lookUp' }],
  ],
  'pose:upsideDown': [
    [{ text: 'EVERYTHING IS UPSIDE DOWN', feel: 'dizzy' }],
    [{ feel: 'dizzy' }],
  ],
  pickedUp: [
    [{ text: 'OH!', feel: 'surprised', act: 'lookUp', actData: { off: true } }],
    [{ act: 'lookUp', actData: { off: true } }],
  ],
  returned: [
    [{ text: 'YOU LEFT.', feel: 'pout' }, { text: 'OH, YOU’RE BACK', feel: 'joy' }],
    [{ text: 'YOU KEEP LEAVING', feel: 'sad' }],
  ],
  loud: [
    [{ text: 'TOO LOUD!', feel: 'shock', act: 'coverEars' }],
    [{ feel: 'pout', act: 'coverEars' }],
  ],
  speaking: [
    [{ text: 'I’M LISTENING', feel: 'listen', act: 'leanIn' }, { feel: 'listen', act: 'leanIn' }],
    [{ feel: 'listen' }],
  ],
  dark: [
    [{ text: 'HEY! WHERE DID YOU GO?', feel: 'surprised', sign: '?' }],
    [{ text: 'IT’S DARK AGAIN', feel: 'pout' }],
  ],
  wave: [
    [{ text: 'HI! HI!', feel: 'joy', act: 'wave' }, { feel: 'joy', act: 'wave' }],
    [{ act: 'wave', feel: 'smile' }],
  ],
  rescan: [
    [{ text: 'YOU AGAIN?', feel: 'smug' }, { text: 'BACK FOR MORE FUTURE?', feel: 'fang' }],
    [{ text: 'HOW MANY FUTURES DO YOU NEED?', feel: 'giggle' }],
  ],
};

const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
// every voiced text once: [{ text, say }]
export function allTexts() {
  const seen = new Set(), out = [];
  const add = (u) => { if (!u.text || seen.has(norm(u.text))) return; seen.add(norm(u.text)); out.push({ text: u.text, say: u.say || u.text }); };
  SMALL_TALK.forEach(add);
  STORIES.forEach((s) => s.steps.forEach(add));
  Object.values(REACTIONS).forEach((lv) => lv.flat().forEach(add));
  return out;
}
