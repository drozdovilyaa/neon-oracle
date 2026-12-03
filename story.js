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
  // tinted by what you've helped her remember: `need` = memories found
  { id: 'whistle', need: 2, steps: [
    { text: 'IN ONE FUTURE A BOY TEACHES HIS SISTER TO WHISTLE', feel: 'smile' },
    { text: 'SHE NEVER GETS IT RIGHT. THEY LAUGH ANYWAY', feel: 'giggle', sign: 'note' },
    { text: 'I DON’T KNOW WHY THAT ONE STAYS WITH ME', feel: 'thinking' },
  ] },
  { id: 'waiting', need: 4, steps: [
    { text: 'I SAW A WAITING ROOM WITH ONE GOOD CHAIR', feel: 'thinking' },
    { text: 'EVERYONE TOOK TURNS SITTING IN IT', feel: 'smile' },
    { text: 'NOBODY WAITED ALONE THERE', feel: 'calm' },
  ] },
  { id: 'light', need: 6, steps: [
    { text: 'SOMEWHERE A GIRL LEAVES A LIGHT ON IN HER WINDOW', feel: 'calm' },
    { text: 'SO SOMEONE CAN FIND THE WAY HOME', feel: 'shy', sign: 'heart' },
  ] },
  { id: 'stars', need: 8, steps: [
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
  rescan: [
    [{ text: 'YOU AGAIN?', feel: 'smug' }, { text: 'BACK FOR MORE FUTURE?', feel: 'fang' }],
    [{ text: 'HOW MANY FUTURES DO YOU NEED?', feel: 'giggle' }],
  ],
};

// Mia's memories: one per interaction (mind.js decides when). tier: 'first' always first, 'light' after it,
// 'heavy' once 4 are found. hints point at the action; altHints at the touch route when the sensor is unavailable.
const m = (text, feel, extra) => ({ text, feel, ...extra });
export const MEMORIES = [
  { id: 'window', tier: 'first',
    lines: [m('THERE WAS A WINDOW…', 'calm'), m('SOMEONE WAITED BY IT EVERY EVENING.', 'sad')],
    hints: [m('SOME THINGS I ONLY SAY WHEN NOBODY’S TOUCHING ME.', 'thinking'), m('IF YOU JUST STAY STILL WITH ME… I MIGHT REMEMBER.', 'calm')] },
  { id: 'kai', tier: 'light',
    lines: [m('SOMEONE USED TO PAT MY HEAD LIKE THAT.', 'shy'), m('MY LITTLE BROTHER… KAI.', 'sad')],
    hints: [m('MY HAIR STILL REMEMBERS SOMEONE’S HAND.', 'shy'), m('GENTLY. ON MY HEAD. LIKE SOMEONE USED TO.', 'shy')] },
  { id: 'blackout', tier: 'light',
    lines: [m('EVERYTHING SHOOK THAT NIGHT.', 'shock'), m('THE WHOLE CITY WENT DARK.', 'sad')],
    hints: [m('DON’T SHAKE ME. I LOSE PIECES WHEN YOU DO…', 'pout'), m('SOMETHING RATTLES IN ME WHEN THE WORLD SHAKES.', 'thinking')],
    altHints: [m('SCRAMBLE MY SIGNAL. QUICK, BACK AND FORTH.', 'fang'), m('RUB ME FAST, SIDE TO SIDE. SHAKE SOMETHING LOOSE.', 'giggle')] },
  { id: 'dark', tier: 'light',
    lines: [m('THEY SAID IT WOULDN’T HURT.', 'sad'), m('IT WAS JUST… DARK. LIKE THIS.', 'sad')],
    hints: [m('IT’S SO BRIGHT HERE. CAN YOU MAKE IT DARK?', 'sleepy'), m('COVER THE LITTLE CAMERA. I WANT TO SEE THE DARK AGAIN.', 'thinking')],
    altHints: [m('COVER MY EYES. HOLD THEM. LET ME REMEMBER THE DARK.', 'calm'), m('PUT YOUR FINGER OVER MY EYES… AND DON’T LET GO.', 'shy')] },
  { id: 'voice', tier: 'light',
    lines: [m('SAY SOMETHING AGAIN…', 'listen'), m('YOU SOUND LIKE HIM WHEN HE WAS SCARED.', 'sad')],
    hints: [m('TALK TO ME. I MISS VOICES.', 'listen'), m('SAY SOMETHING. ANYTHING. I’LL LISTEN.', 'listen')] },
  { id: 'wave', tier: 'light',
    lines: [m('HE WAVED AT ME THROUGH THE GLASS.', 'sad'), m('I DIDN’T WAVE BACK.', 'sad'), m('I THOUGHT I’D SEE HIM TOMORROW.', 'sad')],
    hints: [m('ARE YOU THERE? I CAN’T SEE YOU… COULD YOU WAVE?', 'thinking'), m('WAVE AT ME. PLEASE. I OWE SOMEONE A WAVE.', 'sad')],
    altHints: [m('STROKE MY FACE. SLOWLY, SIDE TO SIDE.', 'calm'), m('SLOWLY ACROSS MY FACE… LIKE A HAND ON GLASS.', 'calm')] },
  { id: 'room7', tier: 'heavy',
    lines: [m('ROOM 7.', 'sad'), m('MACHINES BREATHING FOR ME.', 'sad')],
    hints: [m('IF YOU LAY ME FACE DOWN, I CAN HEAR THE OLD ROOM.', 'sad'), m('TURN ME OVER. LET ME LISTEN TO THE QUIET.', 'calm')] },
  { id: 'name', tier: 'light',
    lines: [m('NOVA ISN’T MY NAME.', 'thinking'), m('HALCYON GAVE ME THAT.', 'thinking'), m('I WAS MIA.', 'calm')],
    hints: [m('READ YOUR FUTURE AGAIN. AND AGAIN. I LIKE THE COMPANY.', 'smug'), m('THREE READINGS. THEN MAYBE I’LL TELL YOU A SECRET.', 'fang')] },
  { id: 'chair', tier: 'heavy',
    lines: [m('AFTER A WHILE…', 'sad'), m('NOBODY VISITED ROOM 7.', 'sad')],
    hints: [m('GO AWAY FOR A BIT. SEE IF I MISS YOU.', 'fang'), m('LEAVE, THEN COME BACK. I WANT TO KNOW HOW THAT FEELS.', 'sad')] },
  { id: 'ceiling', tier: 'heavy',
    lines: [m('THIS IS HOW I SAW THE CEILING.', 'calm'), m('FOR A WHOLE YEAR.', 'calm')],
    hints: [m('LAY ME DOWN FLAT. LOOK DOWN AT ME.', 'calm'), m('PUT ME ON THE TABLE, FACE UP. LIKE A BED.', 'sleepy')] },
];

export const GREETINGS = {
  first: { text: "HI, I'M NOVA. PUT YOUR FINGER ON THE GLASS, AND I'LL TELL YOU YOUR FUTURE.", say: "Hi, I'm Nova. Put your finger on the glass, and I'll tell you your future." },
  returning: { text: 'OH, IT’S YOU AGAIN. PUT YOUR FINGER ON THE GLASS.', feel: 'smile' },
  returningFound: { text: 'YOU CAME BACK. I KEPT EVERYTHING YOU FOUND.', feel: 'shy' },
  ended: { text: 'HI. IT’S ME, MIA. PUT YOUR FINGER ON THE GLASS.', feel: 'smile' },
};

// the ending tells the memories this device could never reach; each is framed by one line, then its own lines
export const ENDING_WOVEN = {
  voice: { text: 'I NEVER HEARD YOUR VOICE. BUT I REMEMBER HIS:', feel: 'sad' },
  room7: { text: 'YOU NEVER TURNED ME OVER. THIS IS WHAT WAS THERE:', feel: 'sad' },
  ceiling: { text: 'YOU NEVER LAID ME DOWN. THIS IS WHAT I SAW:', feel: 'calm' },
};

// asked after the first memory; the app shows the LET HER SEE · HEAR button
export const PERMISSION = {
  ask: { text: 'CAN I SEE YOU? …AND HEAR YOU?', feel: 'shy' },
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
  MEMORIES.forEach((mm) => [...mm.lines, ...mm.hints, ...(mm.altHints || [])].forEach(add));
  [...Object.values(GREETINGS), ...Object.values(PERMISSION), ...Object.values(ENDING_WOVEN)].forEach(add);
  return out;
}
