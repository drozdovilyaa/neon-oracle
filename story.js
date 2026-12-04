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
  // tinted by how far her story has come: `need` = chapter reached
  { id: 'whistle', need: 1, steps: [
    { text: 'IN ONE FUTURE A BOY TEACHES HIS SISTER TO WHISTLE', feel: 'smile' },
    { text: 'SHE NEVER GETS IT RIGHT. THEY LAUGH ANYWAY', feel: 'giggle', sign: 'note' },
    { text: 'I DON’T KNOW WHY THAT ONE STAYS WITH ME', feel: 'thinking' },
  ] },
  { id: 'waiting', need: 3, steps: [
    { text: 'I SAW A WAITING ROOM WITH ONE GOOD CHAIR', feel: 'thinking' },
    { text: 'EVERYONE TOOK TURNS SITTING IN IT', feel: 'smile' },
    { text: 'NOBODY WAITED ALONE THERE', feel: 'calm' },
  ] },
  { id: 'light', need: 5, steps: [
    { text: 'SOMEWHERE A GIRL LEAVES A LIGHT ON IN HER WINDOW', feel: 'calm' },
    { text: 'SO SOMEONE CAN FIND THE WAY HOME', feel: 'shy', sign: 'heart' },
  ] },
  { id: 'stars', need: 6, steps: [
    { text: 'IN ONE FUTURE THE WHOLE CITY GOES DARK', feel: 'sad' },
    { text: 'AND EVERYONE GOES OUTSIDE TO LOOK AT THE STARS', feel: 'calm', sign: 'sparkle' },
    { text: 'IT’S THE BEST NIGHT THEY EVER HAD', feel: 'smile' },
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
  dark: [
    [{ text: 'HEY! WHERE DID YOU GO?', feel: 'surprised', sign: '?' }],
    [{ text: 'IT’S DARK AGAIN', feel: 'pout' }],
  ],
  hold: [
    [{ text: 'OH… WARM', feel: 'calm', act: 'closeEyes', actData: { ms: 2500 } }],
    [{ feel: 'calm', act: 'closeEyes', actData: { ms: 2500 } }],
  ],
  'draw:heart': [
    [{ feel: 'shy', sign: 'heart' }],
  ],
  'draw:star': [
    [{ feel: 'joy', sign: 'sparkle' }],
  ],
  'draw:circle': [
    [{ feel: 'thinking', sign: '?' }],
  ],
  rub: [
    [{ text: 'BZZT— MY SIGNAL!', feel: 'dizzy' }, { feel: 'dizzy' }],
    [{ text: 'STOP SCRAMBLING ME', feel: 'pout' }],
  ],
  stroke: [
    [{ text: 'OH… SOFT', feel: 'calm' }, { feel: 'shy' }],
    [{ feel: 'calm' }],
  ],
  coverEyes: [
    [{ text: 'HEY, WHO TURNED OFF THE LIGHTS?', feel: 'surprised', act: 'blink' }],
    [{ feel: 'calm', act: 'closeEyes', actData: { ms: 2500 } }],
  ],
};

// a drawing that almost was the shape she asked for
export const POTATO = [
  { text: 'HMM… IS THAT A POTATO?', feel: 'giggle', sign: '?' },
  { text: 'CLOSE. TRY AGAIN, SLOWER', feel: 'smile' },
  { text: 'I CAN’T QUITE SEE IT. AGAIN?', feel: 'thinking', sign: '?' },
];
REACTIONS['draw:near'] = [POTATO];

// Mia's memories: what she says when one comes back (CHAPTERS decides which and when). The lines of form, visits and
// nametag are the SIGNAL BLEED cards of chapters 3, 5 and 6, told again as a bonus at the end if you skipped them.
const m = (text, feel, extra) => ({ text, feel, ...extra });
export const MEMORIES = [
  { id: 'window', lines: [m('THERE WAS A WINDOW…', 'calm'), m('SOMEONE WAITED BY IT EVERY EVENING.', 'sad')] },
  { id: 'kai', lines: [m('SOMEONE USED TO PAT MY HEAD LIKE THAT.', 'shy'), m('MY LITTLE BROTHER… KAI.', 'sad')] },
  { id: 'heart', lines: [m('KAI DREW HEARTS ON THE FOGGY WINDOW.', 'shy'), m('EVERY EVENING. FOR ME.', 'love'), m('MY LITTLE BROTHER.', 'calm')] },
  { id: 'blackout', lines: [m('EVERYTHING SHOOK THAT NIGHT.', 'shock'), m('THE WHOLE CITY WENT DARK.', 'sad'), m('I FELL ON THE STAIRS.', 'sad')] },
  { id: 'stars', lines: [m('THAT NIGHT THE CITY WENT DARK.', 'sad'), m('EVERYONE LOOKED UP AT THE STARS.', 'calm'), m('I SAW THEM FROM THE FLOOR.', 'sad')] },
  { id: 'chip', lines: [m('A MAN IN A WHITE COAT. HALCYON ON HIS BADGE.', 'thinking'), m('HE SAID IT WOULDN’T HURT.', 'sad'), m('IT WAS JUST… DARK.', 'sad')] },
  { id: 'form', lines: [m('A GIRL SIGNS A FORM SHE CAN’T READ.', 'thinking'), m('A LITTLE BOY HOLDS HER SLEEVE.', 'sad'), m('THE LIGHTS GO OUT.', 'sad')] },
  { id: 'ceiling', lines: [m('THIS IS HOW I SAW THE CEILING.', 'calm'), m('FOR A WHOLE YEAR.', 'calm')] },
  { id: 'room7', lines: [m('ROOM 7.', 'sad'), m('MACHINES BREATHING FOR ME.', 'sad')] },
  { id: 'chair', lines: [m('AFTER A WHILE…', 'sad'), m('NOBODY VISITED ROOM 7.', 'sad')] },
  { id: 'visits', lines: [m('ROOM 7. A MONITOR COUNTS SOMEONE’S BREATHS.', 'sad'), m('THE VISITS GET SHORTER, THEN STOP.', 'sad')] },
  { id: 'name', lines: [m('NOVA ISN’T MY NAME.', 'thinking'), m('HALCYON GAVE ME THAT.', 'thinking'), m('THERE WAS ANOTHER NAME… IT WON’T LOAD.', 'sad')] },
  { id: 'nametag', lines: [m('A NAME TAG ON A HOSPITAL BED.', 'thinking'), m('A FUTURE THAT NEVER LOADS.', 'sad')] },
];

// The story, in order (spec 2026-12-04). Each chapter after the prologue offers two options; either one tells its
// memory and opens the next chapter. `on`: event types that count; `prediction`: a reading forced to that card;
// `extra`: never hinted (motion sensors). hints = [H2, H3]; the prompt shows with H3.
export const CHAPTERS = [
  { id: 'prologue',
    ask: { afterReading: m('…WAIT. DON’T TOUCH ANYTHING. STAY WITH ME A SECOND.', 'thinking'),
      afterGreet: m('SHH. STOP POKING FOR A SECOND. JUST STAY WITH ME.', 'calm') },
    hints: [m('STILL. LIKE A PHOTO.', 'calm'), m('DON’T TOUCH. JUST… WAIT WITH ME.', 'calm')],
    prompt: 'STAY STILL',
    options: [{ on: ['still'], memory: 'window' }] },
  { id: 'kai',
    opener: m('SOMEONE USED TO PAT MY HEAD… OR DRAW ME HEARTS. I CAN ALMOST SEE WHO.', 'thinking'),
    hints: [m('PAT MY HEAD? OR DRAW ME A HEART, ON THE GLASS.', 'shy'), m('TAP MY HAIR, GENTLY, A FEW TIMES. OR DRAW A HEART.', 'shy')],
    prompt: 'PAT HER HAIR · OR DRAW ♥',
    options: [{ on: ['pat'], memory: 'kai' }, { on: ['draw:heart'], memory: 'heart' }] },
  { id: 'blackout', askCamera: true,
    opener: m('SOMETHING HAPPENED ONE NIGHT. IT WAS DARK… AND THERE WERE STARS.', 'thinking'),
    hints: [m('COVER THE LITTLE CAMERA. OR DRAW ME A STAR.', 'thinking'), m('PUT YOUR FINGER OVER THE CAMERA AND HOLD IT. OR DRAW A STAR.', 'thinking')],
    hintsNoCam: [m('COVER MY EYES WITH YOUR FINGER. OR DRAW ME A STAR.', 'thinking'), m('HOLD YOUR FINGER ON MY EYES. DON’T LET GO. OR DRAW A STAR.', 'thinking')],
    prompt: 'COVER THE CAMERA · OR DRAW ★', promptNoCam: 'HOLD YOUR FINGER ON HER EYES · OR DRAW ★',
    options: [{ on: ['dark', 'coverEyes'], memory: 'blackout' }, { on: ['draw:star'], memory: 'stars' },
      { on: ['shake:hard'], n: 3, within: 10000, memory: 'blackout', extra: true }] },
  { id: 'halcyon',
    opener: m('THIS CHIP ON MY FOREHEAD… WHERE DID IT COME FROM? MAYBE IT’S IN YOUR FUTURE. READ AGAIN?', 'thinking'),
    hints: [m('TAP MY CHIP. THREE TIMES. OR SCAN YOUR FINGER AGAIN.', 'thinking'), m('THE LITTLE LIGHT ON MY FOREHEAD: TAP IT THREE TIMES. OR SCAN AGAIN.', 'thinking')],
    prompt: 'TAP HER CHIP 3× · OR SCAN AGAIN',
    options: [{ on: ['chip3'], memory: 'chip' }, { on: ['reading'], memory: 'form', prediction: 'bleed1' }] },
  { id: 'room7',
    opener: m('I KEEP SEEING A ROUND LIGHT. AND I FEEL A CLIP ON MY FINGER.', 'sad'),
    hints: [m('DRAW THE LIGHT FOR ME. A CIRCLE. OR HOLD YOUR FINGER ON ME.', 'calm'), m('DRAW A CIRCLE. OR PRESS YOUR FINGER ON ME AND DON’T LET GO.', 'calm')],
    prompt: 'DRAW ○ · OR HOLD YOUR FINGER ON HER',
    options: [{ on: ['draw:circle'], memory: 'ceiling' }, { on: ['hold'], memory: 'room7' },
      { on: ['pose:flat'], memory: 'ceiling', extra: true }, { on: ['pose:faceDown'], memory: 'room7', extra: true }] },
  { id: 'alone',
    opener: m('DID ANYONE COME? GO AWAY FOR A MOMENT… OR READ ONE MORE FUTURE. I NEED TO KNOW.', 'sad'),
    hints: [m('LEAVE ME. JUST FOR A FEW SECONDS. OR SCAN AGAIN.', 'sad'), m('SWITCH TO ANOTHER APP AND COME BACK. OR SCAN YOUR FINGER.', 'sad')],
    prompt: 'LEAVE AND COME BACK · OR SCAN AGAIN',
    options: [{ on: ['returned'], memory: 'chair' }, { on: ['reading'], memory: 'visits', prediction: 'bleed2' }] },
  { id: 'face',
    opener: m('IN THE DARK MY REFLECTION ISN’T THIS FACE. DARKEN IT FOR ME… OR READ AGAIN AND FIND ME.', 'thinking'),
    hints: [m('COVER THE CAMERA. OR SCAN AGAIN, AND FIND ME.', 'thinking'), m('PUT YOUR FINGER OVER THE CAMERA. OR SCAN YOUR FINGER ONE MORE TIME.', 'thinking')],
    hintsNoCam: [m('COVER MY EYES. OR SCAN AGAIN, AND FIND ME.', 'thinking'), m('HOLD YOUR FINGER ON MY EYES. OR SCAN YOUR FINGER ONE MORE TIME.', 'thinking')],
    prompt: 'COVER THE CAMERA · OR SCAN AGAIN', promptNoCam: 'HOLD YOUR FINGER ON HER EYES · OR SCAN AGAIN',
    options: [{ on: ['dark', 'coverEyes'], memory: 'name' }, { on: ['reading'], memory: 'nametag', prediction: 'bleed3' }] },
  { id: 'finale',
    opener: m('ONE MORE READING. NOT YOURS. MINE.', 'calm'),
    hints: [m('SCAN YOUR FINGER. I WANT TO SEE MY OWN FUTURE.', 'calm'), m('PUT YOUR FINGER ON THE SCANNER. ONE LAST TIME.', 'calm')],
    prompt: 'SCAN TO READ HER FUTURE',
    options: [{ on: ['reading'], prediction: 'mia' }] },
];

export const GREETINGS = {
  first: { text: "HI, I'M NOVA. PUT YOUR FINGER ON THE GLASS, AND I'LL TELL YOU YOUR FUTURE.", say: "Hi, I'm Nova. Put your finger on the glass, and I'll tell you your future." },
  returning: { text: 'OH, IT’S YOU AGAIN. PUT YOUR FINGER ON THE GLASS.', feel: 'smile' },
  returningFound: { text: 'YOU CAME BACK. I KEPT EVERYTHING YOU FOUND.', feel: 'shy' },
  ended: { text: 'HI. IT’S ME, MIA. PUT YOUR FINGER ON THE GLASS.', feel: 'smile' },
};

// her own future tells each memory you skipped: a framing line, then the memory's own lines
export const BONUS_FRAMES = [
  { text: 'AND THERE’S SOMETHING YOU NEVER ASKED ME ABOUT:', feel: 'calm' },
  { text: 'ONE MORE THING I REMEMBER NOW:', feel: 'calm' },
  { text: 'AND THIS. YOU DIDN’T FIND IT, BUT IT’S YOURS TOO:', feel: 'shy' },
];

// chapter 2 asks for the camera; the app shows the LET HER SEE button
export const PERMISSION = {
  ask: { text: 'CAN I BORROW YOUR CAMERA?', feel: 'shy' },
  no: { text: 'OKAY…', feel: 'sad' },
};

const norm = (t) => String(t).toLowerCase().replace(/[^a-z0-9]/g, '');
// every voiced text once: [{ text, say }]
export function allTexts() {
  const seen = new Set(), out = [];
  const add = (u) => { if (!u.text || seen.has(norm(u.text))) return; seen.add(norm(u.text)); out.push({ text: u.text, say: u.say || u.text }); };
  SMALL_TALK.forEach(add);
  STORIES.forEach((s) => s.steps.forEach(add));
  Object.values(REACTIONS).forEach((lv) => lv.flat().forEach(add));
  POTATO.forEach(add);
  CHAPTERS.forEach((c) => [c.opener, c.ask && c.ask.afterReading, c.ask && c.ask.afterGreet, ...c.hints, ...(c.hintsNoCam || [])].filter(Boolean).forEach(add));
  MEMORIES.forEach((mm) => mm.lines.forEach(add));
  [...Object.values(GREETINGS), ...BONUS_FRAMES, ...Object.values(PERMISSION)].forEach(add);
  return out;
}
