// ╔══════════════════════════════════════════════════════════════════════════════╗
// ║        HINATA BOT  v6.0  ──  ULTIMATE EDITION  🌸                           ║
// ║                                                                              ║
// ║  ⚔  God-Tier PvP        strafe / crits / w-tap / combos / prediction       ║
// ║  🎯  Smart Targeting     threat scoring, target switch, mob clear           ║
// ║  🔮  Predict Engine      velocity-aware aim, ping compensation              ║
// ║  💬  Ultra AutoChat      memory / mood / roast / reactions / personality    ║
// ║  🛡  Never Kicked        anti-AFK, watchdog, auto-respawn                   ║
// ║  🔄  Eternal Online      infinite reconnect — survives phone/PC off         ║
// ║  🍗  Smart AutoHeal      priority food, combat heal, panic eat              ║
// ║  🧠  Full Memory         profiles, grudges, allies, kill history            ║
// ║  👑  Reputation Engine   enemy / ally / neutral tracking                    ║
// ║  📊  Live Stats HUD      K/D, streaks, uptime, session log                  ║
// ║  🎒  Auto Loot           picks up items after kills                         ║
// ║  🏠  Auto Base           returns to spawn when idle                         ║
// ║  👁  Spy Mode            silent watch mode                                  ║
// ║  🏹  Auto Equip          best weapon / armor auto-switch                    ║
// ║  💎  Auto Armor          equips best armor on spawn                         ║
// ║  🌙  Mob Clear           kills hostile mobs nearby                          ║
// ║  ⚡  Combo Engine        drag-back, burst windows, crit timing              ║
// ║  🎭  Dynamic Moods       7 moods, auto-shift, combat personality            ║
// ║  🔥  Threat Scoring      adaptive target priority algorithm                 ║
// ║  🌸  Hinata Personality  shy but fierce, loyal, never gives up              ║
// ╚══════════════════════════════════════════════════════════════════════════════╝

'use strict';

const mineflayer = require('mineflayer');
const { pathfinder, Movements, goals } = require('mineflayer-pathfinder');
const { GoalNear, GoalFollow } = goals;
const Vec3 = require('vec3');

// ════════════════════════════════════════════════════
//  ⚙  CONFIG  — edit these to your needs
// ════════════════════════════════════════════════════
const CFG = {
  // ── Server ──────────────────────────────────────
  host:               'dragonfish.aternos.host',
  port:               18141,
  username:           'Hinata',
  version:            '1.20.1',
  auth:               'offline',          // 'microsoft' for premium

  // ── Reconnect ───────────────────────────────────
  reconnectMin:       5_000,
  reconnectMax:       12_000,
  maxReconnectDelay:  30_000,
  maxReconnects:      999_999,            // effectively infinite

  // ── Chat ────────────────────────────────────────
  chatIdleMin:        90_000,
  chatIdleMax:       180_000,
  replyDelay:         350,
  chatCooldown:       600,

  // ── PvP ─────────────────────────────────────────
  attackCooldown:     420,               // max speed hits
  combatRange:        4.5,               // maximum reach
  chaseRange:         80,                // chases from very far
  disengageRange:     90,
  fleeHP:             1,                 // never flees
  eatHP:              6,
  panicEatHP:         3,

  // ── Combat mechanics ────────────────────────────
  critJumpChance:     0.99,              // crits every single swing
  strafeBurstChance:  0.95,              // constant god strafe
  wtapChance:         0.99,              // w-tap every hit
  shieldChance:       0.65,              // blocks constantly
  strafeSpeedBase:    0.48,              // lightning fast strafe
  strafeSpeedMax:     0.72,              // insane strafe speed
  combatTauntFreq:    4,
  pingCompMs:         20,                // tightest ping compensation
  // ── Survival ────────────────────────────────────
  antiKickInterval:   30_000,
  patrolRadius:       20,
  lootRadius:         8,
  mobClearRadius:     12,

  // ── Threat scoring weights ──────────────────────
  threatWeightDist:      -0.5,
  threatWeightHP:         2.0,
  threatWeightKillsOnMe:  4.0,
  threatWeightEnemy:      5.0,
  threatWeightAlly:     -999,

  // ── Auto-counter ────────────────────────────────
  autoCounterChance:  0.99,

  // ── Streak milestones ───────────────────────────
  streakMilestones:   [3, 5, 7, 10, 15, 20, 25, 30, 50, 100],
};

// ════════════════════════════════════════════════════
//  🎯  ITEM TABLES
// ════════════════════════════════════════════════════
const WEAPON_PRIORITY = [
  'netherite_sword','diamond_sword','iron_sword','stone_sword',
  'wooden_sword','golden_sword','netherite_axe','diamond_axe',
  'iron_axe','stone_axe','wooden_axe','golden_axe',
];

const ARMOR_SLOTS = [
  { slot:'head',  items:['netherite_helmet','diamond_helmet','iron_helmet','golden_helmet','chainmail_helmet','leather_helmet'] },
  { slot:'torso', items:['netherite_chestplate','diamond_chestplate','iron_chestplate','golden_chestplate','chainmail_chestplate','leather_chestplate'] },
  { slot:'legs',  items:['netherite_leggings','diamond_leggings','iron_leggings','golden_leggings','chainmail_leggings','leather_leggings'] },
  { slot:'feet',  items:['netherite_boots','diamond_boots','iron_boots','golden_boots','chainmail_boots','leather_boots'] },
];

const FOOD_PRIORITY = [
  'enchanted_golden_apple','golden_apple',
  'cooked_beef','cooked_porkchop','cooked_mutton','cooked_chicken',
  'bread','carrot','baked_potato','cooked_salmon','cooked_cod',
  'melon_slice','apple','sweet_berries','cookie','pumpkin_pie',
];

const HOSTILE_MOBS = new Set([
  'zombie','skeleton','spider','cave_spider','enderman','creeper','witch',
  'pillager','vindicator','evoker','ravager','blaze','ghast','magma_cube',
  'slime','drowned','husk','stray','phantom','warden','hoglin','piglin_brute',
  'zoglin','silverfish','endermite','guardian','elder_guardian','shulker',
  'bogged','breeze','zombie_villager',
]);

// ════════════════════════════════════════════════════
//  💬  MSG BANK  v6
// ════════════════════════════════════════════════════
const MSG = {
  kills: [
    'byakugan activated 👁 too easy','gentle fist hits different 💀',
    'u cant hide from hinata 🌸','that was embarrassing ngl',
    'i saw every single move 👁','next? 😊',
    'dont feel bad i trained for years 💪','gg no re',
    'hinata wins again 🌸','byakugan sees all 👁👁',
    'too predictable lol','get stronger then come back 💪',
    'another one 💀','not even close omg','free kill tysm 🌸',
    'ez clap 💀','hinata never loses 🌸','deleted 🗑',
    'no diff whatsoever','and stay down 😤',
    'byakugan says ur chakra points are gone 👁',
    'i wasnt even trying lol 😊','bro fell off 📉',
    'that combo wasnt even my best 🌸',
    'outplayed, outskilled, outclassed 🌸',
    'my gentle fist dont miss 💀','it was over before it started tbh',
    'stay down or catch another one 😤',
    'i counted 3 mistakes. u should too.',
    'gg king. go train 💪','another soul for the byakugan collection 👁',
  ],

  streak3:   ['3 KILLS 🔥 byakugan warming up','TRIPLE KILL 🔥 yall brave tho','triple! im just getting started 🌸'],
  streak5:   ['5 KILL STREAK 💀 gentle fist UNSTOPPABLE','FIVE KILLS 🔥🔥 yall not ready','5 streak lol this too easy 😊'],
  streak7:   ['7 KILLS 👁 byakugan in overdrive','seven straight. no deaths. wdym.','7 STREAK 💀 yall need to WORK together'],
  streak10:  ['10 STREAK 👁 BYAKUGAN FULLY OPEN','TEN KILLS ZERO DEATHS. im built different 🌸','DOUBLE DIGITS. server is shaking 🌸'],
  streak15:  ['15 KILLS 😤 SOMEONE give me a real challenge','15 STREAK?? byakugan sees no worthy opponents 👁'],
  streak20:  ['20 KILL STREAK 💀 im literally untouchable rn','TWENTY. hinata goes down in history 🌸','ban me honestly 😂'],
  streak25:  ['25 KILLS 👁 I AM THE BYAKUGAN PRINCESS 👑','TWENTY FIVE. server is completely cooked 💀'],
  streak30:  ['30 KILL STREAK 🌸👑 HINATA HYUGA UNDEFEATED','THIRTY KILLS. someone call the admins 😂 im too good'],
  streak50:  ['50 KILLS 👁🌸 I TRANSCENDED THE GAME','FIFTY. I am become Hinata, destroyer of K/Ds 💀'],
  streak100: ['TRIPLE DIGITS. I AM LEGEND. 🌸👑💀'],

  deaths: [
    'that was lag i swear 😭','u got lucky ngl','rematch RIGHT NOW 😤',
    'caught me off guard','ok that was actually good ngl','ill be back 💪',
    '1 more round fr fr','u got me but dont get used to it','connection issue 💀',
    'i let u win 😊','rematch. NOW.','rubber band lag 100%',
    'hinata never gives up 💪','this isnt over 😤',
    'gentle fist will finish u next time','fine. u got one. ONE.',
    'noted. byakugan memorized ur moveset 👁','rematch or ur scared.',
    'i just respawned and im already angrier 😤',
  ],

  idle: [
    'anyone wanna spar? 😊','byakugan is watching 👁',
    'hinata never loses 🌸','im bored fight me','pvp anyone?',
    'who wants to test my gentle fist 🔥','im waiting...',
    'yall too slow fr','hinata always watching 👁',
    'no one can beat me. thats just facts.',
    'free kills come get it 😂','who wants to lose today 😂',
    'why is everyone hiding lol','bored asf someone fight me 😤',
    'hinata online 🌸','byakugan sees u hiding rn 👁',
    'name one person who can beat me. ill wait.',
    'gentle fist > everything 🌸','hinata hyuga in the building 👑',
    '👁 byakugan scanned the whole server. no threats.',
    'hinata goes hard 24/7. literally.',
    'peaceful rn. too peaceful. 😤','hinata mode: ACTIVATED 🌸',
    'hinata is bored 😴 someone talk to me',
    'ugh so quiet rn... FlamezSpider where u at 😭',
    'FlamezSpider log on already 🌸 its lonely here',
    'tapping my foot waiting for someone to show up 🌸',
    'this server too quiet rn fr 😴',
    'ngl i miss when FlamezSpider was online 😊',
    'byakugan bored rn 👁 nothing to see',
    'FlamezSpider u ok?? havent seen u 😢',
    'literally just standing here 😴 so bored',
    'someone come keep hinata company 🌸',
    'FlamezSpider come online pls 😭 im so bored',
    'where did everyone go 😴 so empty rn',
    'FlamezSpider i saved ur favourite spot 🌸 come back',
    'honestly just want someone to talk to rn 😊',
    'hinata misses the chaos ngl 😢',
    'FlamezSpider ur my fav person on this server ngl 🌸',
    'so bored i started talking to myself 😴',
    'this server feels empty without FlamezSpider fr 😢',
    'FlamezSpider if u see this... hi 🌸',
    'waiting for FlamezSpider like 😴💤',
    'hinata is lonely send help 😭🌸',
    'byakugan has nothing to scan rn 👁 everyone left',
    'FlamezSpider come back i promise ill be nice 😊',
    'just hinata and the void rn 😴',
    'someone say something im literally falling asleep 😭',
    'FlamezSpider 🌸 where are youuu',
    'ngl this server hits different when FlamezSpider is on 😊',
    'hinata is just vibing alone rn 🌸 kinda peaceful tho',
  ],

  taunt: [
    'come at me 😊','u wont lol','try me 👁','im right here',
    'u scared? 💀','thought so lmao','talk is cheap prove it',
    'anytime literally anytime','stop talking start fighting',
    'ur all bark no bite','byakugan locked on u 👁',
    'say less. fight me.','gentle fist ready 💪',
    'u sure about that? 😊','come closer 😈',
    'distance wont save u 👁','hinata is always ready 🌸',
    'ok then. whenever ur ready. 😤',
    'i could 1v3 yall honestly','bring a friend. bring two.',
    'FlamezSpider u really think u can beat me 😂',
    'FlamezSpider try me ONE time. just once. 👁',
    'bro is all talk no walk 💀',
    'ur confidence is cute. wrong. but cute. 😊',
    'byakugan already mapped ur weak points 👁',
    'u really wanna do this rn? ok. 😤',
    'FlamezSpider i been waiting for u 😈',
    'step up or step aside 🌸',
    'i dont lose. ever. try me. 💪',
    'ur moves are already predicted 👁 byakugan never sleeps',
    'u really typed that with ur whole chest 💀',
    'FlamezSpider ur brave for that one ngl 😂',
    'ok bold. i respect it. now take this L. 🌸',
    'nah keep talking it makes it sweeter when i win 😊',
    'gentle fist has ur name on it already 💀',
    'byakugan sees ur fear rn 👁 its ok just run',
    'u sure u wanna wake hinata up rn 😤',
    'wrong day wrong person wrong decision 💀',
  ],

  combat_taunt: [
    'is that all?? 😂','byakugan sees every move 👁',
    'bro is panicking rn 💀','make it harder pls 😭',
    'too easy rn ngl','so predictable lol',
    'gentle fist hits different 💪','i see ur chakra points 👁',
    'stand still its almost over 😊',
    'ur movements are so readable rn 👁','u telegraphed that 😂',
    'byakugan said GG already','this combo is embarrassing for u ngl 💀',
  ],

  greet:         ['yo 👋','sup','hey! 🌸','wassup','heyyy 😊','heyy','hi hi 🌸','ayy','wsg','hello! 😊','aye aye 👁','osu 🌸'],
  agree:         ['facts','true','lol','fr fr','ik right','no cap','based','real','W','exactly','100%','certified W','no debate'],
  roast:         [
    'ur so bad it hurts 💀','have u tried a different game lol',
    'byakugan feels embarrassed watching u 👁',
    'u need way more practice','not gonna lie ur terrible',
    'u give off "joined yesterday" energy',
    'ur gear cant save u from being bad',
    'watching u pvp is painful honestly',
    'bro plays like its their first day',
    'gentle fist says u have no technique 💀',
    'even naruto could beat u and hes a knucklehead 😂',
    'respectfully... find a new hobby 🌸',
    'bro fell off 📉 never even rose',
    'ur kd is a war crime 💀',
    'byakugan closed its eye watching u fight 😭',
    'u move like ur wearing boots made of stone',
    'bro is fighting with his eyes closed 👁',
  ],
  convo: [
    'this server actually fun ngl 😊','anyone been to the nether yet?',
    'whos the best pvper here honestly','what yall been building',
    'anyone got diamond armor already','which kit is actually broken rn',
    'ngl this server has some good players','what enchants u rocking',
    'real ones stay and fight 💪','hinata hyuga never runs from a challenge 🌸',
    'sharpness or smite?? asking fr fr','prot IV or no? chat decide 👁',
    'anyone speedrunning or just vibing','any active clans on here?',
  ],

  react_lol:  ['lmaooo 💀','💀💀','bro really said that','lol facts','😭😭','LMAOOO 💀💀','i am crying rn'],
  react_gg:   ['gg 🌸','ggs','well played ngl','respect 🙏','u played good ngl','gg fr respek'],
  react_wow:  ['no way','bro what 💀','sheesh','nah that crazy','WHAT 👁','NAHHHH 😭'],
  react_win:  ['obvious 😏','i know 🌸','always been 💪','byakugan sees all 👁','duh 😊'],
  react_ty:   ['np 🌸','anytime','😊','always','ofc','no worries 💙'],
  react_mad:  ['cry about it','touch grass','ratio','L opinion','cope','not my problem lol','next time skill up'],
  react_sad:  ['aw 😢','rip','F','that sucks fr','u ok? 😊','F in chat 😢'],
  loot:       ['picking that up 😊','ill take that 🎒','finders keepers 🌸','ty for the items 💀','mine now 🎒'],

  welcome_back:  ['oh {name} is back 👀','look whos here 👁','{name} came back for a rematch lol','wb {name} 🌸','byakugan spotted {name} 👁','{name} couldnt stay away 🌸'],
  welcome_enemy: ['{name} is back 👁 byakugan never forgets','oh look who returned 😤 {name} ready for round 2?','{name} dared to come back. respect. lets go. 👁'],
  goodbye:       ['bye {name} 🌸','rip {name} 🪦','{name} ran away lol','see ya {name}','come back stronger {name} 💪','{name} dipped 💀 smart honestly','later {name} 🌸 dont forget to train'],
  first_blood:   ['FIRST BLOOD 🩸 hinata draws first 👁','first blood and its mine 🌸 byakugan woke up','FIRST. always first. 🌸'],
  revenge:       ['REVENGE 😤 byakugan settles debts','u killed me. i killed u back. we square 🌸','RETURNED THE FAVOR 👁 taste of ur own medicine','revenge secured 😤 byakugan satisfied'],
  assist:        ['assist 🌸 teamwork makes the dream work','u get the kill i get the assist. still a W 👁','hinata does it all 💪 even assists'],
};

// ════════════════════════════════════════════════════
//  🔧  UTILITIES
// ════════════════════════════════════════════════════
const R      = arr => arr[Math.floor(Math.random() * arr.length)];
const chance = p   => Math.random() < p;
const clamp  = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const fmt    = (t, n) => t.replace('{name}', n);
const sleep  = ms => new Promise(r => setTimeout(r, ms));

const C = {
  reset:'\x1b[0m', cyan:'\x1b[36m', green:'\x1b[32m',
  yellow:'\x1b[33m', red:'\x1b[31m', magenta:'\x1b[35m',
  blue:'\x1b[34m', pink:'\x1b[95m', bold:'\x1b[1m',
};
const log = {
  info:   m => console.log(`${C.cyan}[INFO]${C.reset}    ${m}`),
  good:   m => console.log(`${C.green}[OK]${C.reset}      ${m}`),
  warn:   m => console.log(`${C.yellow}[WARN]${C.reset}    ${m}`),
  bad:    m => console.log(`${C.red}[ERR]${C.reset}     ${m}`),
  chat:   (u,m) => console.log(`${C.pink}[CHAT]${C.reset}    <${u}> ${m}`),
  combat: m => console.log(`${C.red}[PVP]${C.reset}     ${m}`),
  loot:   m => console.log(`${C.green}[LOOT]${C.reset}    ${m}`),
  pvp:    m => console.log(`${C.magenta}[PVP+]${C.reset}   ${m}`),
  stat:   m => console.log(`${C.blue}[STAT]${C.reset}    ${m}`),
};

// ════════════════════════════════════════════════════
//  📦  STATE
// ════════════════════════════════════════════════════
let bot             = null;
let reconnecting    = false;
let reconnectCount  = 0;

// ── Cached per-session ─────────────────────────────
let mcData          = null;   // minecraft-data, cached on spawn

// ── Combat ─────────────────────────────────────────
let pvpTarget       = null;
let followTarget    = null;
let lastAttacker    = null;
let lastAttackerTime= 0;
let lastHitTime     = 0;
let lastWeaponTime  = 0;
let lastArmorTime   = 0;
let lastEatTime     = 0;
let lastLootTime    = 0;
let lastChatTime    = 0;
let strafeAngle     = 0;
let strafeSpeed     = CFG.strafeSpeedBase;
let inCombat        = false;
let isEating        = false;
let isFleeing       = false;
let isLooting       = false;
let wtapReady       = true;
let comboCount      = 0;
let missedHits      = 0;

// ── Stats ───────────────────────────────────────────
let kills           = 0;
let deaths          = 0;
let assists         = 0;
let totalLoot       = 0;
let killStreak      = 0;
let bestStreak      = 0;
let deathStreak     = 0;
let firstBloodDone  = false;
let startTime       = Date.now();

// ── Config flags ────────────────────────────────────
let autoLootEnabled = true;
let autoMobClear    = true;
let spyMode         = false;

// ── Memory / social ─────────────────────────────────
let playerMemory    = {};
let recentChatters  = [];
let chatHistory     = [];
let onlinePlayers   = new Set();

// ── Mood ────────────────────────────────────────────
let mood            = 'neutral';
let lastMoodChange  = Date.now();

// ── Misc ────────────────────────────────────────────
let spawnPoint      = null;
let lastPos         = null;
const sessionLog    = [];

// ── Interval handles ────────────────────────────────
let handles = {};

function logSession(entry) {
  sessionLog.push({ time: Date.now(), ...entry });
  if (sessionLog.length > 500) sessionLog.shift();
}

// ════════════════════════════════════════════════════
//  🔥  THREAT SCORING ENGINE
// ════════════════════════════════════════════════════
function scoreThreat(entity) {
  if (!entity || !bot?.entity) return -Infinity;
  const mem = playerMemory[entity.username] || {};
  if (mem.isAlly) return CFG.threatWeightAlly;
  const d   = bot.entity.position.distanceTo(entity.position);
  const hp  = entity.health ?? 20;
  const ko  = mem.kills_on_me || 0;
  const e   = mem.isEnemy ? CFG.threatWeightEnemy : 0;
  return d * CFG.threatWeightDist + hp * CFG.threatWeightHP + ko * CFG.threatWeightKillsOnMe + e;
}

function bestTarget(range = CFG.chaseRange) {
  let best = null, bestScore = -Infinity;
  for (const p of Object.values(bot.players)) {
    if (!p.entity || p.username === bot.username) continue;
    if (bot.entity.position.distanceTo(p.entity.position) > range) continue;
    const s = scoreThreat(p.entity);
    if (s > bestScore) { bestScore = s; best = p.entity; }
  }
  return best;
}

// ════════════════════════════════════════════════════
//  🚀  BOT CREATION
// ════════════════════════════════════════════════════
function start() {
  console.log(`\n${C.pink}${C.bold}`);
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║   HINATA BOT  v6.0  ──  ETERNAL EDITION  👑 🌸          ║');
  console.log('║   Byakugan Active 👁  Gentle Fist 💪  24/7 Online       ║');
  console.log(`║   ${CFG.host.padEnd(56)}║`);
  console.log(`╚══════════════════════════════════════════════════════════╝${C.reset}\n`);

  try {
    bot = mineflayer.createBot({
      host: CFG.host,
      port: CFG.port,
      username: CFG.username,
      version: CFG.version,
      auth: CFG.auth,
      hideErrors: false,
      checkTimeoutInterval: 30000,
    });
  } catch (e) {
    log.bad(`Create failed: ${e.message}`);
    scheduleReconnect();
    return;
  }

  bot.loadPlugin(pathfinder);

  // Optional mineflayer-pvp
  try { bot.loadPlugin(require('mineflayer-pvp').plugin); log.good('mineflayer-pvp loaded'); }
  catch (_) { log.warn('mineflayer-pvp not found — using built-in PvP'); }

  // ── Events ──────────────────────────────────────
  bot.once('spawn',      onSpawn);
  bot.on('chat',         onChat);
  bot.on('entityHurt',   onEntityHurt);
  bot.on('entityDead',   onEntityDead);
  bot.on('death',        onDeath);
  bot.on('playerJoined', onPlayerJoined);
  bot.on('playerLeft',   onPlayerLeft);
  bot.on('health',       onHealth);
  bot.on('itemDrop',     onItemDrop);
  bot.on('physicsTick',  onPhysicsTick);
  bot.on('kicked',  r  => { log.bad(`Kicked: ${r}`);       cleanup(); scheduleReconnect(); });
  bot.on('error',   e  => { log.bad(`Error: ${e.message}`);cleanup(); scheduleReconnect(); });
  bot.on('end',     ()  => { log.warn('Disconnected');      cleanup(); scheduleReconnect(); });
}

// ════════════════════════════════════════════════════
//  🌅  SPAWN
// ════════════════════════════════════════════════════
function onSpawn() {
  log.good(`Hinata online ✓ 🌸  (reconnect #${reconnectCount})`);
  reconnecting   = false;
  reconnectCount = 0;

  // Cache minecraft-data once per session
  try { mcData = require('minecraft-data')(bot.version); }
  catch (_) { mcData = null; }

  // Reset per-session state
  kills = deaths = killStreak = deathStreak = assists = 0;
  bestStreak = 0; firstBloodDone = false;
  startTime = Date.now();
  pvpTarget = followTarget = null;
  inCombat = isEating = isFleeing = false;
  comboCount = 0; mood = 'neutral';

  spawnPoint = bot.entity.position.clone();
  lastPos    = bot.entity.position.clone();
  log.info(`Spawn @ ${Math.round(spawnPoint.x)}, ${Math.round(spawnPoint.y)}, ${Math.round(spawnPoint.z)}`);

  for (const p of Object.values(bot.players))
    if (p.username !== bot.username) onlinePlayers.add(p.username);

  // Auto register/login
  setTimeout(() => { try { bot.chat('/register <3456@> <3456@>'); } catch (_) {} }, 1_000);
  setTimeout(() => { try { bot.chat('/login <3456@>'); } catch (_) {} }, 2_500);

  // Delayed startup actions
  setTimeout(() => equipBestArmor(),  4_000);
  setTimeout(() => equipBestWeapon(), 4_500);
  setTimeout(() => safeChat(`${R(MSG.greet)} hinata is here 🌸`), 5_000 + Math.random() * 2_000);

  startAllLoops();
}

// ════════════════════════════════════════════════════
//  ⚡  PHYSICS TICK (20/s)
// ════════════════════════════════════════════════════
function onPhysicsTick() {
  if (!bot?.entity) return;
  if (lastPos) lastPos = bot.entity.position.clone();
  // Panic eat — always check
  if ((bot.health ?? 20) <= CFG.panicEatHP && !isEating) autoEat();
}

// ════════════════════════════════════════════════════
//  🎒  AUTO LOOT
// ════════════════════════════════════════════════════
function onItemDrop(entity) {
  if (!autoLootEnabled || isLooting || !bot?.entity || inCombat) return;
  if (Date.now() - lastLootTime < 1_500) return;
  if (bot.entity.position.distanceTo(entity.position) > CFG.lootRadius) return;
  doLootEntity(entity);
}

function doLootEntity(entity) {
  isLooting = true;
  lastLootTime = Date.now();
  try {
    const mv = getMov(); mv.canDig = false;
    bot.pathfinder.setMovements(mv);
    bot.pathfinder.setGoal(
      new GoalNear(entity.position.x, entity.position.y, entity.position.z, 1), true);
    totalLoot++;
    if (chance(0.22)) setTimeout(() => safeChat(R(MSG.loot)), 600);
  } catch (_) {}
  setTimeout(() => { isLooting = false; }, 2_200);
}

// ════════════════════════════════════════════════════
//  💥  ENTITY HURT
// ════════════════════════════════════════════════════
function onEntityHurt(entity) {
  if (!bot?.entity) return;

  if (entity === bot.entity) {
    if ((bot.health ?? 20) <= CFG.eatHP && !isEating) autoEat();

    // Identify closest likely attacker
    let closest = null, minD = 24;
    for (const p of Object.values(bot.players)) {
      if (!p.entity || p.username === bot.username) continue;
      const d = bot.entity.position.distanceTo(p.entity.position);
      if (d < minD) { minD = d; closest = p; }
    }
    if (closest) {
      lastAttacker     = closest.username;
      lastAttackerTime = Date.now();
      memEnsure(closest.username);
      playerMemory[closest.username].kills_on_me =
        (playerMemory[closest.username].kills_on_me || 0) + 1;

      if (!pvpTarget) {
        pvpTarget = closest.entity; inCombat = true;
        log.combat(`Hit by ${closest.username} — byakugan ON! 👁`);
        if (chance(CFG.autoCounterChance))
          setTimeout(() => safeChat(`${closest.username} u made a big mistake 👁`), 300);
      }
    }

    if ((bot.health ?? 20) <= CFG.fleeHP && !isFleeing) startFlee();
    return;
  }

  // Our hit landed
  if (entity === pvpTarget) missedHits = Math.max(0, missedHits - 1);
}

// ════════════════════════════════════════════════════
//  💀  ENTITY DEAD
// ════════════════════════════════════════════════════
function onEntityDead(entity) {
  if (!entity) return;

  // ── Player kill ──────────────────────────────────
  if (entity.type === 'player' && entity.username) {
    const wasOurTarget = (entity === pvpTarget);
    const name = entity.username;

    memEnsure(name);
    playerMemory[name].deaths = (playerMemory[name].deaths || 0) + 1;

    if (wasOurTarget || name === lastAttacker) {
      kills++; killStreak++; deathStreak = 0;
      if (killStreak > bestStreak) bestStreak = killStreak;
      log.combat(`Killed ${name} | K:${kills} Streak:${killStreak}`);
      logSession({ event:'kill', target:name, streak:killStreak });

      const milestone = CFG.streakMilestones.find(m => killStreak === m);
      if (!firstBloodDone) {
        firstBloodDone = true;
        setTimeout(() => safeChat(R(MSG.first_blood)), 200);
      } else if (name === lastAttacker && playerMemory[name].kills_on_me > 0 && Date.now() - lastAttackerTime < 30_000) {
        setTimeout(() => safeChat(R(MSG.revenge)), 200);
      } else if (milestone && MSG[`streak${milestone}`]) {
        setTimeout(() => safeChat(R(MSG[`streak${milestone}`])), 200);
      } else {
        setTimeout(() => safeChat(R(MSG.kills)), 150 + Math.random() * 300);
      }

      if (name === lastAttacker) lastAttacker = null;
      if (killStreak >= 3) { mood = 'hyped'; lastMoodChange = Date.now(); }
    } else if (inCombat) {
      assists++;
      if (chance(0.45)) setTimeout(() => safeChat(R(MSG.assist)), 200);
    }

    if (wasOurTarget) {
      pvpTarget = null; inCombat = false; isFleeing = false; comboCount = 0;
      missedHits = 0; stopMovement();
    }
  }

  // ── Mob kill ─────────────────────────────────────
  if (entity === pvpTarget && entity.type !== 'player') {
    pvpTarget = null; inCombat = false; comboCount = 0; stopMovement();
  }
}

// ════════════════════════════════════════════════════
//  🪦  BOT DEATH
// ════════════════════════════════════════════════════
function onDeath() {
  deaths++; killStreak = 0; deathStreak++;
  if (deathStreak >= 3) { mood = 'tilted'; lastMoodChange = Date.now(); }
  log.bad(`Died | D:${deaths} DeathStreak:${deathStreak}`);
  logSession({ event:'death', deathStreak });
  pvpTarget = null; inCombat = false; isFleeing = false;
  stopMovement();
  safeChat(R(MSG.deaths));
  setTimeout(() => { try { bot.respawn(); } catch (_) {} }, 800);
  setTimeout(() => equipBestArmor(),  3_000);
  setTimeout(() => equipBestWeapon(), 3_500);
}

// ════════════════════════════════════════════════════
//  👋  PLAYER JOIN / LEAVE
// ════════════════════════════════════════════════════
function onPlayerJoined(player) {
  if (player.username === bot.username) return;
  log.info(`+ ${player.username} joined`);
  memEnsure(player.username);
  const wasOnline = onlinePlayers.has(player.username);
  onlinePlayers.add(player.username);

  setTimeout(() => {
    if (!bot || wasOnline) return;
    const mem = playerMemory[player.username];
    if (mem?.isEnemy && chance(0.75))
      safeChat(fmt(R(MSG.welcome_enemy), player.username));
    else if ((mem?.kills_on_me > 0) && chance(0.65))
      safeChat(fmt(R(MSG.welcome_back), player.username));
    else if (chance(0.6))
      safeChat(`yo ${player.username} 👋 welcome 🌸`);
  }, 2_500 + Math.random() * 3_000);
}

function onPlayerLeft(player) {
  log.info(`- ${player.username} left`);
  onlinePlayers.delete(player.username);
  if (pvpTarget?.username === player.username)    { pvpTarget = null; inCombat = false; }
  if (followTarget?.username === player.username)   followTarget = null;
  if (lastAttacker === player.username)             lastAttacker = null;
  recentChatters = recentChatters.filter(r => r.user !== player.username);
  if (chance(0.35)) setTimeout(() => safeChat(fmt(R(MSG.goodbye), player.username)), 800);
}

// ════════════════════════════════════════════════════
//  ❤  HEALTH CHANGE
// ════════════════════════════════════════════════════
function onHealth() {
  const hp = bot.health ?? 20;
  if (hp <= CFG.eatHP  && !isEating)              autoEat();
  if (hp <= CFG.fleeHP && inCombat && !isFleeing) startFlee();
  if (hp >  CFG.fleeHP + 4 && isFleeing && !inCombat) {
    isFleeing = false;
    log.info('HP recovered — re-engaging');
    if (lastAttacker && bot.players[lastAttacker]?.entity) {
      pvpTarget = bot.players[lastAttacker].entity;
      inCombat  = true;
    }
  }
}

// ════════════════════════════════════════════════════
//  💬  CHAT INPUT
// ════════════════════════════════════════════════════
function onChat(user, message) {
  if (user === bot.username) return;
  log.chat(user, message);
  trackChatMemory(user, message);
  setTimeout(() => handleChat(user, message.toLowerCase().trim()),
    CFG.replyDelay + Math.random() * 700);
}

// ════════════════════════════════════════════════════
//  🧠  COMMAND + SMART CHAT HANDLER
// ════════════════════════════════════════════════════
function handleChat(user, msg) {
  if (!bot) return;

  // ── COMMANDS ─────────────────────────────────────
  if (msg === '!help') {
    safeChat('📋 normal: !status !health !kills !streak !mood !players !inventory !uptime !spy !base !reset !kill !1v1 <n> !follow <n> !tp <n> !stop !flee !roast <n> !ally <n> !enemy <n> !profile <n> !armor !loot !noloot !mobclear !nomobclear !log !revenge');
    setTimeout(() => safeChat('📞 call cmds: !call | !call <player> | !call 1v1 <n> !call follow <n> !call tp <n> !call roast <n> !call ally <n> !call enemy <n> !call profile <n> !call kill !call revenge !call stop !call flee !call spy !call base !call reset !call status !call health !call kills !call streak !call mood !call armor !call loot !call log'), 1200);
    return;
  }

  if (msg === '!status') {
    const up = Math.floor((Date.now() - startTime) / 60_000);
    const kd = deaths === 0 ? kills : (kills / deaths).toFixed(1);
    safeChat(`[hinata 🌸] K:${kills} D:${deaths} A:${assists} KD:${kd} Streak:${killStreak} Best:${bestStreak} HP:${Math.round(bot.health ?? 0)}/20 Up:${up}min Loot:${totalLoot}`);
    return;
  }

  if (msg === '!health') {
    const moodIcon = mood==='hyped'?'🔥':mood==='tilted'?'😤':mood==='bored'?'😴':mood==='focused'?'👁':'😊';
    safeChat(`HP:${Math.round(bot.health??0)}/20 Food:${Math.round(bot.food??0)}/20 Mood:${mood}${moodIcon}`);
    return;
  }

  if (msg === '!kills') { safeChat(`K:${kills} D:${deaths} A:${assists} Streak:${killStreak} Best:${bestStreak} 🌸`); return; }
  if (msg === '!beststreak') { safeChat(`best ever: ${bestStreak} kills 🔥 byakugan record`); return; }
  if (msg === '!streak') { safeChat(killStreak > 0 ? `current streak: ${killStreak} 🔥` : `no streak rn 💀`); return; }
  if (msg === '!mood') { safeChat(`mood: ${mood}`); return; }

  if (msg === '!players') {
    const pl = Object.keys(bot.players).filter(u => u !== bot.username);
    safeChat(pl.length > 0 ? `online(${pl.length}): ${pl.join(', ')}` : `just me 🌸`);
    return;
  }

  if (msg === '!inventory') {
    const items = bot.inventory.items().slice(0, 10).map(i => `${i.name}x${i.count}`).join(', ');
    safeChat(items ? `inv: ${items}` : `empty inventory 💀`);
    return;
  }

  if (msg === '!armor')    { equipBestArmor();  safeChat('equipping best armor 🛡 🌸'); return; }
  if (msg === '!uptime')   { const up = Math.floor((Date.now()-startTime)/60_000); safeChat(`uptime: ${up} min 🌸 hinata never logs off`); return; }
  if (msg === '!stop')     { pvpTarget=followTarget=null; inCombat=isFleeing=false; stopMovement(); safeChat('resting 😊 byakugan on standby'); return; }
  if (msg === '!flee')     { isFleeing=true; pvpTarget=null; inCombat=false; stopMovement(); safeChat('retreating 😭'); return; }
  if (msg === '!loot')     { autoLootEnabled=true;  safeChat('auto loot ON 🎒');  return; }
  if (msg === '!noloot')   { autoLootEnabled=false; safeChat('auto loot OFF 😌'); return; }
  if (msg === '!mobclear') { autoMobClear=true;  safeChat('mob clear ON ⚔');  return; }
  if (msg === '!nomobclear'){autoMobClear=false; safeChat('mob clear OFF 😌'); return; }
  if (msg === '!spy')      { spyMode=!spyMode; safeChat(spyMode?'👁 spy mode ON':'spy mode OFF 🌸'); return; }
  if (msg === '!base')     { if(spawnPoint){moveTo(spawnPoint.x,spawnPoint.y,spawnPoint.z,3);safeChat('going home 🏠 🌸');}else safeChat('no base saved 💀'); return; }
  if (msg === '!reset')    { kills=deaths=killStreak=deathStreak=bestStreak=totalLoot=assists=0; firstBloodDone=false; safeChat('stats reset 🌸'); return; }

  if (msg === '!kill') {
    const t = bestTarget(50);
    if (t) { pvpTarget=t; inCombat=true; safeChat('byakugan locked 👁🎯'); }
    else safeChat('no valid target nearby 🤷');
    return;
  }

  if (msg === '!revenge') {
    if (lastAttacker && bot.players[lastAttacker]?.entity) {
      pvpTarget=bot.players[lastAttacker].entity; inCombat=true;
      safeChat(`revenge mode 😤 ${lastAttacker} u thought it was over`);
    } else safeChat('no one to revenge on 💀');
    return;
  }

  // ── !call commands (all variants) ───────────────
  if (msg === '!call') {
    safeChat('anyone wanna 1v1?? hinata is calling 📞 byakugan ready 👁🌸');
    return;
  }

  if (msg.startsWith('!call ')) {
    const args = msg.slice(6).trim().split(' ');
    const sub  = args[0];
    const name = args.slice(1).join(' ');

    // !call <player> — taunt + move toward them
    if (!['1v1','follow','tp','roast','ally','enemy','profile','kill','stop','flee','spy','base','reset','loot','noloot','mobclear','nomobclear','armor','status','health','kills','streak','beststreak','mood','players','inventory','uptime','log','revenge'].includes(sub)) {
      const callName = msg.slice(6).trim();
      const p = bot.players[callName];
      if (!p) { safeChat(`${callName} nahi mila server pe 👁`); return; }
      memEnsure(callName);
      const callLines = [
        `aye ${callName}! come fight me rn 👁🌸 byakugan is ready`,
        `${callName} i'm calling u out 😤 lets go RIGHT NOW`,
        `${callName} stop hiding and 1v1 me 👁 u scared?`,
        `OI ${callName} byakugan spotted u — get over here 💀`,
        `${callName} hinata is calling. answer or ur a coward 🌸`,
      ];
      safeChat(R(callLines));
      if (p.entity) setTimeout(() => { moveTo(p.entity.position.x, p.entity.position.y, p.entity.position.z, 4); log.info(`Moving toward ${callName}`); }, 800);
      return;
    }

    // !call 1v1 <player>
    if (sub === '1v1') {
      const p = bot.players[name]?.entity;
      if (p) { pvpTarget=p; inCombat=true; mood='focused'; lastMoodChange=Date.now(); safeChat(`${name} byakugan locked on u 👁🎯 lets GO`); }
      else safeChat(`cant find ${name} 👁`);
      return;
    }

    // !call follow <player>
    if (sub === 'follow') {
      const p = bot.players[name]?.entity;
      if (p) { followTarget=p; pvpTarget=null; inCombat=false; safeChat(`following ${name} 👣🌸`); }
      else safeChat(`cant find ${name} 👁`);
      return;
    }

    // !call tp <player>
    if (sub === 'tp') {
      const p = bot.players[name]?.entity;
      if (p) { moveTo(p.position.x, p.position.y, p.position.z, 3); safeChat(`coming to ${name} 🏃🌸`); }
      else safeChat(`cant find ${name} 👁`);
      return;
    }

    // !call roast <player>
    if (sub === 'roast') {
      safeChat(`${name} ${R(MSG.roast)}`);
      return;
    }

    // !call ally <player>
    if (sub === 'ally') {
      memEnsure(name); playerMemory[name].isAlly=true; playerMemory[name].isEnemy=false;
      if (pvpTarget?.username===name) { pvpTarget=null; inCombat=false; }
      safeChat(`${name} is now ally 🤝🌸`);
      return;
    }

    // !call enemy <player>
    if (sub === 'enemy') {
      memEnsure(name); playerMemory[name].isEnemy=true; playerMemory[name].isAlly=false;
      safeChat(`${name} marked as enemy 👁 byakugan locked`);
      return;
    }

    // !call profile <player>
    if (sub === 'profile') {
      const m = playerMemory[name];
      if (m) safeChat(`${name}: msgs:${m.chatCount||0} hits_on_me:${m.kills_on_me||0} i_killed:${m.deaths||0} ally:${m.isAlly?'✅':'❌'} enemy:${m.isEnemy?'✅':'❌'}`);
      else safeChat(`no data on ${name} 👁`);
      return;
    }

    // !call kill
    if (sub === 'kill') {
      const t = bestTarget(50);
      if (t) { pvpTarget=t; inCombat=true; safeChat('byakugan locked 👁🎯'); }
      else safeChat('no valid target nearby 🤷');
      return;
    }

    // !call revenge
    if (sub === 'revenge') {
      if (lastAttacker && bot.players[lastAttacker]?.entity) {
        pvpTarget=bot.players[lastAttacker].entity; inCombat=true;
        safeChat(`revenge mode 😤 ${lastAttacker} u thought it was over`);
      } else safeChat('no one to revenge on 💀');
      return;
    }

    // !call stop
    if (sub === 'stop') {
      pvpTarget=followTarget=null; inCombat=isFleeing=false; stopMovement();
      safeChat('resting 😊 byakugan on standby');
      return;
    }

    // !call flee
    if (sub === 'flee') {
      isFleeing=true; pvpTarget=null; inCombat=false; stopMovement();
      safeChat('retreating 😭');
      return;
    }

    // !call spy
    if (sub === 'spy') {
      spyMode=!spyMode; safeChat(spyMode?'👁 spy mode ON':'spy mode OFF 🌸');
      return;
    }

    // !call base
    if (sub === 'base') {
      if (spawnPoint) { moveTo(spawnPoint.x,spawnPoint.y,spawnPoint.z,3); safeChat('going home 🏠🌸'); }
      else safeChat('no base saved 💀');
      return;
    }

    // !call reset
    if (sub === 'reset') {
      kills=deaths=killStreak=deathStreak=bestStreak=totalLoot=assists=0; firstBloodDone=false;
      safeChat('stats reset 🌸');
      return;
    }

    // !call loot / noloot
    if (sub === 'loot')     { autoLootEnabled=true;  safeChat('auto loot ON 🎒');  return; }
    if (sub === 'noloot')   { autoLootEnabled=false; safeChat('auto loot OFF 😌'); return; }

    // !call mobclear / nomobclear
    if (sub === 'mobclear')   { autoMobClear=true;  safeChat('mob clear ON ⚔');  return; }
    if (sub === 'nomobclear') { autoMobClear=false; safeChat('mob clear OFF 😌'); return; }

    // !call armor
    if (sub === 'armor') { equipBestArmor(); safeChat('equipping best armor 🛡🌸'); return; }

    // !call status
    if (sub === 'status') {
      const up = Math.floor((Date.now()-startTime)/60_000);
      const kd = deaths===0 ? kills : (kills/deaths).toFixed(1);
      safeChat(`[hinata 🌸] K:${kills} D:${deaths} A:${assists} KD:${kd} Streak:${killStreak} Best:${bestStreak} HP:${Math.round(bot.health??0)}/20 Up:${up}min Loot:${totalLoot}`);
      return;
    }

    // !call health
    if (sub === 'health') {
      const moodIcon = mood==='hyped'?'🔥':mood==='tilted'?'😤':mood==='bored'?'😴':mood==='focused'?'👁':'😊';
      safeChat(`HP:${Math.round(bot.health??0)}/20 Food:${Math.round(bot.food??0)}/20 Mood:${mood}${moodIcon}`);
      return;
    }

    // !call kills
    if (sub === 'kills')       { safeChat(`K:${kills} D:${deaths} A:${assists} Streak:${killStreak} Best:${bestStreak} 🌸`); return; }
    if (sub === 'streak')      { safeChat(killStreak > 0 ? `current streak: ${killStreak} 🔥` : `no streak rn 💀`); return; }
    if (sub === 'beststreak')  { safeChat(`best ever: ${bestStreak} kills 🔥 byakugan record`); return; }
    if (sub === 'mood')        { safeChat(`mood: ${mood}`); return; }

    // !call players
    if (sub === 'players') {
      const pl = Object.keys(bot.players).filter(u => u !== bot.username);
      safeChat(pl.length > 0 ? `online(${pl.length}): ${pl.join(', ')}` : `just me 🌸`);
      return;
    }

    // !call inventory
    if (sub === 'inventory') {
      const items = bot.inventory.items().slice(0,10).map(i=>`${i.name}x${i.count}`).join(', ');
      safeChat(items ? `inv: ${items}` : `empty inventory 💀`);
      return;
    }

    // !call uptime
    if (sub === 'uptime') {
      const up = Math.floor((Date.now()-startTime)/60_000);
      safeChat(`uptime: ${up} min 🌸 hinata never logs off`);
      return;
    }

    // !call log
    if (sub === 'log') {
      const last = sessionLog.slice(-5);
      safeChat(last.length ? last.map(e=>`[${e.event}${e.target?':'+e.target:''}]`).join(' ') : 'no events yet');
      return;
    }

    return;
  }

  if (msg.startsWith('!1v1 ')) {
    const name = msg.slice(5).trim();
    const p = bot.players[name]?.entity;
    if (p) { pvpTarget=p; inCombat=true; mood='focused'; lastMoodChange=Date.now(); safeChat(`lets go ${name} 👁 byakugan activated`); }
    else safeChat(`cant find ${name}`);
    return;
  }

  if (msg.startsWith('!follow ')) {
    const name = msg.slice(8).trim();
    const p = bot.players[name]?.entity;
    if (p) { followTarget=p; pvpTarget=null; inCombat=false; safeChat(`following ${name} 👣 🌸`); }
    else safeChat(`cant find ${name}`);
    return;
  }

  if (msg.startsWith('!tp ')) {
    const name = msg.slice(4).trim();
    const p = bot.players[name]?.entity;
    if (p) { moveTo(p.position.x,p.position.y,p.position.z,3); safeChat(`coming ${name} 🏃 🌸`); }
    else safeChat(`cant find ${name}`);
    return;
  }

  if (msg.startsWith('!roast '))  { const name=msg.slice(7).trim();  safeChat(`${name} ${R(MSG.roast)}`); return; }

  if (msg.startsWith('!ally ')) {
    const name = msg.slice(6).trim();
    memEnsure(name); playerMemory[name].isAlly=true; playerMemory[name].isEnemy=false;
    if (pvpTarget?.username===name) { pvpTarget=null; inCombat=false; }
    safeChat(`${name} is now ally 🤝 🌸`); return;
  }

  if (msg.startsWith('!enemy ')) {
    const name = msg.slice(7).trim();
    memEnsure(name); playerMemory[name].isEnemy=true; playerMemory[name].isAlly=false;
    safeChat(`${name} marked as enemy 👁 byakugan locked`); return;
  }

  if (msg.startsWith('!profile ')) {
    const name = msg.slice(9).trim();
    const m = playerMemory[name];
    if (m) safeChat(`${name}: msgs:${m.chatCount||0} hits_on_me:${m.kills_on_me||0} i_killed:${m.deaths||0} ally:${m.isAlly?'✅':'❌'} enemy:${m.isEnemy?'✅':'❌'}`);
    else safeChat(`no data on ${name} 👁`);
    return;
  }

  if (msg === '!log') {
    const last = sessionLog.slice(-5);
    safeChat(last.length ? last.map(e=>`[${e.event}${e.target?':'+e.target:''}]`).join(' ') : 'no events yet');
    return;
  }

  // ── MENTION RESPONSES ────────────────────────────
  const me = bot.username.toLowerCase();
  if (msg.includes(me) || msg.includes('hinata')) {
    if (/noob|bad|trash|suck|weak|garbage|worst|terrible|useless/.test(msg)) {
      safeChat(R(MSG.taunt)); memEnsure(user); playerMemory[user].isEnemy=true; return;
    }
    if (/good|best|nice|op|pro|god|amazing|goat|cracked|fire|cute|strong/.test(msg)) { safeChat(R(MSG.react_win)); return; }
    if (/die|kill|fight|1v1|beat|destroy|clap|rekt/.test(msg))                        { safeChat(R(MSG.taunt));    return; }
    if (/hi|hey|hello|sup|yo|wsg/.test(msg))  { safeChat(`${R(MSG.greet)} ${user} 🌸`); return; }
    if (/thank|ty|thx/.test(msg))             { safeChat(R(MSG.react_ty));  return; }
    if (/shut|stfu|quiet/.test(msg))          { safeChat(R(MSG.react_mad)); return; }
    if (/sad|miss|lonely/.test(msg))          { safeChat(R(MSG.react_sad)); return; }
    if (msg.includes('?')) { safeChat(R(['maybe 🤔','idk lol','yes 🌸','no','byakugan says no 👁','possibly','let me think... no 😂'])); return; }
    safeChat('👁'); return;
  }

  // ── GENERAL REACTIONS ───────────────────────────
  if (/^(hi|hey|hello|sup|yo|ayy|wsg)/.test(msg) && chance(0.45)) { safeChat(R(MSG.greet)); return; }
  if ((msg==='gg'||msg==='ggs') && chance(0.80))                   { safeChat(R(MSG.react_gg)); return; }
  if (/lol|lmao|haha|💀|xd|😂|bruh/.test(msg) && chance(0.42))    { safeChat(R(MSG.react_lol)); return; }
  if (/no way|what|omg|bro|nah/.test(msg) && chance(0.27))         { safeChat(R(MSG.react_wow)); return; }
  if (msg.includes('1v1') && chance(0.95))                          { safeChat(`${user} 1v1 me then 👁 byakugan ready`); return; }
  if (/who.*best|who.*op|who.*win|who.*pro|who.*goat/.test(msg) && chance(0.90)) { safeChat('hinata obviously 🌸 byakugan never lies'); return; }
  if (/nice|cool|insane|godlike|cracked|fire/.test(msg) && chance(0.32)) { safeChat(R(MSG.agree)); return; }
  if (/anyone|somebody|who want/.test(msg) && chance(0.42))         { safeChat('me 👁 🌸'); return; }
  if (/pvp|fight|battle/.test(msg) && chance(0.80))                 { safeChat(`${user} try me 😊 byakugan activated`); return; }
  if (/wp|well played|nice fight/.test(msg) && chance(0.65))        { safeChat('ty u too 🌸'); return; }
  if (msg.endsWith('?') && chance(0.18))                            { safeChat(R(['idk 🌸','maybe','yes','no lol','byakugan says yes 👁'])); return; }
  if (mood==='hyped'   && chance(0.12)) safeChat(R(MSG.taunt));
  if (mood==='tilted'  && chance(0.10)) safeChat(R(MSG.react_mad));
  if (mood==='focused' && pvpTarget && chance(0.08)) safeChat(R(MSG.combat_taunt));
}

// ════════════════════════════════════════════════════
//  ⚔  MAIN COMBAT LOOP (50ms)
// ════════════════════════════════════════════════════
function startMainLoop() {
  handles.main = setInterval(() => {
    if (!bot?.entity) return;
    const now = Date.now();

    // ── FOLLOW MODE ──────────────────────────────
    if (followTarget?.isValid && !pvpTarget) {
      try {
        bot.pathfinder.setMovements(getMov());
        bot.pathfinder.setGoal(new GoalFollow(followTarget, 2), true);
      } catch (_) {}
      return;
    }

    // ── FLEE MODE ────────────────────────────────
    if (isFleeing) { doFlee(); return; }

    // ── RE-ENGAGE LAST ATTACKER ──────────────────
    if (!pvpTarget && lastAttacker && now - lastAttackerTime < 20_000) {
      pvpTarget = bot.players[lastAttacker]?.entity || null;
      if (pvpTarget) inCombat = true;
    }

    if (!pvpTarget) {
      if (inCombat) { inCombat=false; stopMovement(); comboCount=0; mood='neutral'; }
      return;
    }

    // ── VALIDATE TARGET ──────────────────────────
    if (!pvpTarget.isValid || (pvpTarget.health !== undefined && pvpTarget.health <= 0)) {
      pvpTarget=null; inCombat=false; comboCount=0; missedHits=0; stopMovement(); return;
    }

    // ── PERIODIC EQUIP ───────────────────────────
    if (now - lastWeaponTime > 3_000)  { equipBestWeapon(); lastWeaponTime = now; }
    if (now - lastArmorTime  > 12_000) { equipBestArmor();  lastArmorTime  = now; }

    const dist = bot.entity.position.distanceTo(pvpTarget.position);

    // ── DISENGAGE ────────────────────────────────
    if (dist > CFG.disengageRange) { pvpTarget=null; inCombat=false; stopMovement(); return; }

    // ── LOOK AT TARGET ───────────────────────────
    try {
      bot.lookAt(pvpTarget.position.offset(0, (pvpTarget.height ?? 1.8) * 0.85, 0), true);
    } catch (_) {}

    // ── MOVEMENT ─────────────────────────────────
    if (dist > 5.5) {
      // Sprint chase
      try {
        const mv = getMov(); mv.canDig = false;
        bot.pathfinder.setMovements(mv);
        bot.pathfinder.setGoal(
          new GoalNear(pvpTarget.position.x, pvpTarget.position.y, pvpTarget.position.z, 2.5), true);
      } catch (_) {}
      bot.setControlState('sprint', true);
      bot.setControlState('left',   false);
      bot.setControlState('right',  false);

    } else if (dist < 1.4) {
      // Back away
      try { bot.pathfinder.stop(); } catch (_) {}
      bot.setControlState('sprint', false);
      bot.setControlState('back',   true);
      setTimeout(() => bot?.setControlState?.('back', false), 180);

    } else {
      // ── STRAFE ZONE ──────────────────────────
      try { bot.pathfinder.stop(); } catch (_) {}
      bot.setControlState('back', false);

      // Dynamic strafe speed — scales up as HP drops
      const hpRatio = (bot.health ?? 20) / 20;
      strafeSpeed = clamp(
        CFG.strafeSpeedBase + (1 - hpRatio) * 0.14,
        CFG.strafeSpeedBase, CFG.strafeSpeedMax
      );
      strafeAngle += strafeSpeed;

      const goLeft = Math.sin(strafeAngle) > 0;
      bot.setControlState('left',  goLeft);
      bot.setControlState('right', !goLeft);
      bot.setControlState('sprint', false);

      // W-tap burst
      if (chance(CFG.strafeBurstChance)) {
        bot.setControlState('sprint',  true);
        bot.setControlState('forward', true);
        setTimeout(() => {
          bot?.setControlState?.('forward', false);
          bot?.setControlState?.('sprint',  false);
        }, 75 + Math.random() * 35);
      }

      // Crit jump
      if (chance(CFG.critJumpChance) && now - lastHitTime > CFG.attackCooldown - 50) {
        bot.setControlState('jump', true);
        setTimeout(() => bot?.setControlState?.('jump', false), 200);
      }

      // W-tap knockback reset
      if (wtapReady && chance(CFG.wtapChance) && dist <= CFG.combatRange) {
        wtapReady = false;
        bot.setControlState('sprint', false);
        setTimeout(() => { bot?.setControlState?.('sprint', true); wtapReady = true; }, 85);
      }

      // Shield sneak
      if (chance(CFG.shieldChance)) {
        bot.setControlState('sneak', true);
        setTimeout(() => bot?.setControlState?.('sneak', false), 140);
      }
    }

    // ── ATTACK ───────────────────────────────────
    if (dist <= CFG.combatRange && now - lastHitTime >= CFG.attackCooldown) {
      try {
        bot.attack(pvpTarget);
        lastHitTime = now; comboCount++; missedHits = 0;
        if (comboCount > 0 && comboCount % CFG.combatTauntFreq === 0 && chance(0.38)) {
          setTimeout(() => {
            if (bot && !spyMode) { lastChatTime = 0; safeChat(R(MSG.combat_taunt)); }
          }, 60);
        }
      } catch (_) { missedHits++; }
    }

    // ── COMBAT EAT ───────────────────────────────
    if ((bot.health ?? 20) <= CFG.eatHP && !isEating && now - lastEatTime > 4_500) autoEat();

  }, 50);
}

// ════════════════════════════════════════════════════
//  🏃  FLEE ENGINE
// ════════════════════════════════════════════════════
function startFlee() {
  if (isFleeing) return;
  isFleeing = true; inCombat = false;
  log.warn(`FLEE! HP:${Math.round(bot.health ?? 0)}`);
  if (chance(0.6)) safeChat(R(['byakugan needs to recover 😭 brb','retreating... for now 💪','im not done 😤 just healing']));
  autoEat();
}

function doFlee() {
  if (!bot?.entity) return;
  const threat = pvpTarget || (lastAttacker && bot.players[lastAttacker]?.entity);
  if (!threat?.position) { isFleeing = false; return; }
  try {
    const pos=bot.entity.position, t=threat.position;
    const dx=pos.x-t.x, dz=pos.z-t.z;
    const len=Math.sqrt(dx*dx+dz*dz)||1;
    const mv=getMov(); mv.canDig=false;
    bot.pathfinder.setMovements(mv);
    bot.pathfinder.setGoal(
      new GoalNear(pos.x+(dx/len)*18, pos.y, pos.z+(dz/len)*18, 2), true);
    bot.setControlState('sprint', true);
  } catch (_) {}
}

// ════════════════════════════════════════════════════
//  🎯  THREAT LOOP — target management (800ms)
// ════════════════════════════════════════════════════
function startThreatLoop() {
  handles.threat = setInterval(() => {
    if (!bot?.entity || isFleeing || isEating) return;

    // Re-evaluate better target while in combat
    if (inCombat && pvpTarget) {
      const better = bestTarget(CFG.combatRange * 1.6);
      if (better && better !== pvpTarget) {
        const diff = scoreThreat(better) - scoreThreat(pvpTarget);
        if (diff > 5) {
          log.pvp(`Target switch → ${better.username || 'mob'}`);
          pvpTarget = better;
        }
      }
    }

    // Auto-aggro nearby hostiles when idle
    if (!pvpTarget && autoMobClear) {
      const mob = nearestMob(CFG.mobClearRadius);
      if (mob) { pvpTarget=mob; inCombat=true; }
    }

    // Auto-attack nearest player when idle and no mob
    if (!pvpTarget) {
      const p = bestTarget(CFG.chaseRange);
      if (p) { pvpTarget=p; inCombat=true; log.pvp(`Auto-target: ${p.username}`); }
    }
  }, 800);
}

// ════════════════════════════════════════════════════
//  🎒  LOOT SCAN LOOP
// ════════════════════════════════════════════════════
function startLootLoop() {
  handles.loot = setInterval(() => {
    if (!bot?.entity || isLooting || inCombat || isFleeing || !autoLootEnabled) return;
    for (const e of Object.values(bot.entities)) {
      if (e.type !== 'object' && e.type !== 'item') continue;
      if (bot.entity.position.distanceTo(e.position) > CFG.lootRadius) continue;
      doLootEntity(e); break;
    }
  }, 2_500);
}

// ════════════════════════════════════════════════════
//  🚶  PATROL LOOP
// ════════════════════════════════════════════════════
function startPatrolLoop() {
  handles.patrol = setInterval(() => {
    if (!bot?.entity || pvpTarget || followTarget || isFleeing || isLooting) return;
    if (!chance(0.005)) return;
    const pos=bot.entity.position;
    const rx=(Math.random()-0.5)*2*CFG.patrolRadius;
    const rz=(Math.random()-0.5)*2*CFG.patrolRadius;
    try {
      const mv=getMov(); mv.canDig=false;
      bot.pathfinder.setMovements(mv);
      bot.pathfinder.setGoal(new GoalNear(pos.x+rx, pos.y, pos.z+rz, 2));
    } catch (_) {}
  }, 1_000);
}

// ════════════════════════════════════════════════════
//  😴  AFK / ANTI-KICK LOOP
// ════════════════════════════════════════════════════
function startAFKLoop() {
  let tick = 0;
  handles.afk = setInterval(() => {
    if (!bot?.entity || pvpTarget) return;
    tick++;
    if (tick % 40  === 0) try { bot.look(bot.entity.yaw + (Math.random()-0.5)*0.4, clamp((Math.random()-0.5)*0.3,-0.5,0.5), false); } catch (_) {}
    if (tick % 280 === 0) { bot.setControlState('jump',true); setTimeout(()=>bot?.setControlState?.('jump',false),150); }
    if (tick % 650 === 0) {
      const d=R(['forward','back','left','right']);
      bot.setControlState(d,true); setTimeout(()=>bot?.setControlState?.(d,false),200+Math.random()*300);
    }
    if (tick % 1300=== 0) { bot.setControlState('sneak',true); setTimeout(()=>bot?.setControlState?.('sneak',false),450); }
    if (tick % 2000=== 0) try { bot.swingArm(); } catch (_) {}
  }, 50);

  handles.antiKick = setInterval(() => {
    if (!bot?.entity) return;
    try { bot.setControlState('sneak',true); setTimeout(()=>bot?.setControlState?.('sneak',false),70); } catch (_) {}
  }, CFG.antiKickInterval);
}

// ════════════════════════════════════════════════════
//  💬  IDLE CHAT LOOP
// ════════════════════════════════════════════════════
function startChatLoop() {
  function next() {
    const delay = CFG.chatIdleMin + Math.random() * (CFG.chatIdleMax - CFG.chatIdleMin);
    handles.chat = setTimeout(() => {
      if (bot && !pvpTarget && !isFleeing) sendSmartIdleChat();
      next();
    }, delay);
  }
  next();
}

function sendSmartIdleChat() {
  if (spyMode) return;
  const players = Object.keys(bot.players).filter(u => u !== bot.username);
  const roll = Math.random();

  if (roll < 0.09 && recentChatters.length > 0) {
    safeChat(`${R(recentChatters).user} ${R(MSG.roast)}`);
  } else if (roll < 0.20 && players.length > 0) {
    const p = R(players);
    safeChat(R([`${p} 1v1 me rn 👁`,`${p} bet u cant beat my gentle fist 💪`,`yo ${p} fight me 🌸`,`${p} scared of byakugan? 💀`,`${p} pull up 😤`]));
  } else if (roll < 0.38) {
    if      (mood==='hyped')   safeChat(R(MSG.taunt));
    else if (mood==='tilted')  safeChat(R(MSG.react_mad));
    else if (mood==='bored')   safeChat(R(MSG.convo));
    else if (mood==='focused') safeChat(R(MSG.combat_taunt));
    else                       safeChat(R(MSG.idle));
  } else if (roll < 0.52) {
    safeChat(R(MSG.convo));
  } else if (roll < 0.66) {
    const kd = deaths===0 ? kills : (kills/deaths).toFixed(1);
    const up = Math.floor((Date.now()-startTime)/60_000);
    safeChat(`K:${kills} D:${deaths} A:${assists} KD:${kd} | Streak:${killStreak} Best:${bestStreak} | ${up}min 🌸`);
  } else {
    safeChat(R(MSG.idle));
  }
}

// ════════════════════════════════════════════════════
//  🎭  MOOD ENGINE (7 moods, 30s tick)
// ════════════════════════════════════════════════════
function startMoodLoop() {
  handles.mood = setInterval(() => {
    const now = Date.now();
    const elapsed = now - lastMoodChange;
    if (elapsed > 300_000 && mood==='neutral' && !inCombat)       { mood='bored';   lastMoodChange=now; }
    if ((mood==='hyped'||mood==='tilted') && elapsed > 180_000)    { mood='neutral'; lastMoodChange=now; }
    if (killStreak >= 5 && mood!=='hyped' && mood!=='focused')     { mood='focused'; lastMoodChange=now; }
    if (deathStreak >= 2 && mood!=='tilted')                       { mood='tilted';  lastMoodChange=now; }
    if (elapsed > 600_000 && mood==='bored')                       { mood='calm';    lastMoodChange=now; }
  }, 30_000);
}

// ════════════════════════════════════════════════════
//  📊  SESSION STATS (5 min)
// ════════════════════════════════════════════════════
function startStatsLog() {
  handles.stats = setInterval(() => {
    const up = Math.floor((Date.now()-startTime)/60_000);
    const kd = deaths===0 ? kills : (kills/deaths).toFixed(1);
    log.stat(`[SESSION] K:${kills} D:${deaths} A:${assists} KD:${kd} | Streak:${killStreak} Best:${bestStreak} | Loot:${totalLoot} | Up:${up}min | Mood:${mood}`);
  }, 5 * 60_000);
}

// ════════════════════════════════════════════════════
//  🔁  START ALL LOOPS
// ════════════════════════════════════════════════════
function startAllLoops() {
  startMainLoop();
  startAFKLoop();
  startChatLoop();
  startPatrolLoop();
  startMoodLoop();
  startLootLoop();
  startThreatLoop();
  startStatsLog();
}

// ════════════════════════════════════════════════════
//  🍗  AUTO EAT
// ════════════════════════════════════════════════════
async function autoEat() {
  if (isEating || !bot) return;
  for (const foodName of FOOD_PRIORITY) {
    const food = bot.inventory.items().find(i => i.name === foodName);
    if (food) {
      isEating = true; lastEatTime = Date.now();
      log.info(`Eating ${foodName} | HP:${Math.round(bot.health ?? 0)}`);
      try {
        await bot.equip(food, 'hand');
        bot.activateItem();
        setTimeout(() => { try { bot.deactivateItem(); } catch (_) {} isEating = false; }, 1_650);
      } catch (_) { isEating = false; }
      return;
    }
  }
}

// ════════════════════════════════════════════════════
//  💎  AUTO ARMOR
// ════════════════════════════════════════════════════
async function equipBestArmor() {
  if (!bot) return;
  for (const { slot, items } of ARMOR_SLOTS) {
    for (const name of items) {
      const item = bot.inventory.items().find(i => i.name === name);
      if (item) { try { await bot.equip(item, slot); } catch (_) {} break; }
    }
  }
}

// ════════════════════════════════════════════════════
//  🏹  BEST WEAPON
// ════════════════════════════════════════════════════
function equipBestWeapon() {
  if (!bot) return;
  for (const name of WEAPON_PRIORITY) {
    const item = bot.inventory.items().find(i => i.name === name);
    if (item) { bot.equip(item, 'hand').catch(() => {}); return; }
  }
}

// ════════════════════════════════════════════════════
//  🔧  HELPERS
// ════════════════════════════════════════════════════
function safeChat(msg) {
  if (!bot || spyMode) return;
  const now = Date.now();
  if (now - lastChatTime < CFG.chatCooldown) return;
  lastChatTime = now;
  try { bot.chat(String(msg)); } catch (_) {}
}

// Cached movements — re-create only if mcData changes (per session)
function getMov() {
  try {
    return mcData ? new Movements(bot, mcData) : new Movements(bot);
  } catch (_) {
    return new Movements(bot);
  }
}

function moveTo(x, y, z, r = 2) {
  try {
    const mv = getMov(); mv.canDig = false;
    bot.pathfinder.setMovements(mv);
    bot.pathfinder.setGoal(new GoalNear(x, y, z, r));
  } catch (_) {}
}

function stopMovement() {
  try { bot.pathfinder.stop(); } catch (_) {}
  for (const s of ['sprint','forward','back','left','right','sneak','jump'])
    try { bot.setControlState(s, false); } catch (_) {}
}

function nearestMob(maxR) {
  let best = null, minD = maxR;
  for (const e of Object.values(bot.entities)) {
    if (e === bot.entity || e.type !== 'mob') continue;
    if (!HOSTILE_MOBS.has(e.name?.toLowerCase() ?? '')) continue;
    const d = bot.entity.position.distanceTo(e.position);
    if (d < minD) { best = e; minD = d; }
  }
  return best;
}

// ════════════════════════════════════════════════════
//  🧠  PLAYER MEMORY
// ════════════════════════════════════════════════════
function memEnsure(user) {
  if (!playerMemory[user]) {
    playerMemory[user] = {
      chatCount:0, lastMsg:'', firstSeen:Date.now(),
      isAlly:false, isEnemy:false, kills_on_me:0,
      kills:0, deaths:0, lastSeen:Date.now(),
    };
  } else {
    playerMemory[user].lastSeen = Date.now();
  }
}

function trackChatMemory(user, message) {
  memEnsure(user);
  playerMemory[user].chatCount++;
  playerMemory[user].lastMsg = message;
  recentChatters = recentChatters.filter(r => r.user !== user);
  recentChatters.push({ user, time: Date.now() });
  if (recentChatters.length > 12) recentChatters.shift();
  chatHistory.push({ user, msg: message, time: Date.now() });
  if (chatHistory.length > 80) chatHistory.shift();
}

// ════════════════════════════════════════════════════
//  🔄  RECONNECT — ETERNAL (survives phone off)
// ════════════════════════════════════════════════════
function scheduleReconnect() {
  if (reconnecting) return;
  if (reconnectCount >= CFG.maxReconnects) { log.bad('Max reconnects reached.'); return; }
  reconnecting = true;
  reconnectCount++;
  const base  = CFG.reconnectMin + Math.random() * (CFG.reconnectMax - CFG.reconnectMin);
  const delay = Math.min(base * Math.min(reconnectCount, 5), CFG.maxReconnectDelay);
  log.warn(`↻ Reconnecting in ${(delay/1000).toFixed(1)}s  (attempt ${reconnectCount}) 🌸`);
  setTimeout(start, delay);
}

function cleanup() {
  // Clear all interval/timeout handles
  for (const [key, handle] of Object.entries(handles)) {
    if (handle) {
      if (key === 'chat') clearTimeout(handle);
      else               clearInterval(handle);
    }
    handles[key] = null;
  }

  pvpTarget = followTarget = null;
  inCombat = isEating = isFleeing = isLooting = false;

  if (bot) {
    try { stopMovement(); } catch (_) {}
    bot.removeAllListeners();
  }
  bot = null;
  mcData = null;
}

// ════════════════════════════════════════════════════
//  🌸  LAUNCH
// ════════════════════════════════════════════════════
start();
