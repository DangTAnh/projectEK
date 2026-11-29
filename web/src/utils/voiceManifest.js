// voiceManifest.js: manifest for pre-generated Gemini TTS narrator voice-over WAV cues (8 variants for your_turn, 3 for others)

export const VOICE_ASSET_VERSION = '4'

export const VOICE_FILES = {
  // Flow
  your_turn: [
    '/voice/your_turn_0.wav',
    '/voice/your_turn_1.wav',
    '/voice/your_turn_2.wav',
    '/voice/your_turn_3.wav',
    '/voice/your_turn_4.wav',
    '/voice/your_turn_5.wav',
    '/voice/your_turn_6.wav',
    '/voice/your_turn_7.wav',
  ],
  victory: ['/voice/victory_0.wav', '/voice/victory_1.wav', '/voice/victory_2.wav'],
  eliminated: ['/voice/eliminated_0.wav', '/voice/eliminated_1.wav', '/voice/eliminated_2.wav'],

  // Bombs & Rescue (explodingkitten intentionally omitted)
  implodingkitten: ['/voice/implodingkitten_0.wav', '/voice/implodingkitten_1.wav', '/voice/implodingkitten_2.wav'],
  defuse: ['/voice/defuse_0.wav', '/voice/defuse_1.wav', '/voice/defuse_2.wav'],
  streakingkitten: ['/voice/streakingkitten_0.wav', '/voice/streakingkitten_1.wav', '/voice/streakingkitten_2.wav'],
  zombiekitten: ['/voice/zombiekitten_0.wav', '/voice/zombiekitten_1.wav', '/voice/zombiekitten_2.wav'],
  godcat: ['/voice/godcat_0.wav', '/voice/godcat_1.wav', '/voice/godcat_2.wav'],
  devilcat: ['/voice/devilcat_0.wav', '/voice/devilcat_1.wav', '/voice/devilcat_2.wav'],
  barkingkitten: ['/voice/barkingkitten_0.wav', '/voice/barkingkitten_1.wav', '/voice/barkingkitten_2.wav'],

  // Core Actions & Attacks
  skip: ['/voice/skip_0.wav', '/voice/skip_1.wav', '/voice/skip_2.wav'],
  superskip: ['/voice/superskip_0.wav', '/voice/superskip_1.wav', '/voice/superskip_2.wav'],
  shuffle: ['/voice/shuffle_0.wav', '/voice/shuffle_1.wav', '/voice/shuffle_2.wav'],
  attack: ['/voice/attack_0.wav', '/voice/attack_1.wav', '/voice/attack_2.wav'],
  targetattack: ['/voice/targetattack_0.wav', '/voice/targetattack_1.wav', '/voice/targetattack_2.wav'],
  personalattack: ['/voice/personalattack_0.wav', '/voice/personalattack_1.wav', '/voice/personalattack_2.wav'],
  attackofthedead: ['/voice/attackofthedead_0.wav', '/voice/attackofthedead_1.wav', '/voice/attackofthedead_2.wav'],
  reverse: ['/voice/reverse_0.wav', '/voice/reverse_1.wav', '/voice/reverse_2.wav'],
  drawfromthebottom: ['/voice/drawfromthebottom_0.wav', '/voice/drawfromthebottom_1.wav', '/voice/drawfromthebottom_2.wav'],
  digdeeper: ['/voice/digdeeper_0.wav', '/voice/digdeeper_1.wav', '/voice/digdeeper_2.wav'],
  raisingheck: ['/voice/raisingheck_0.wav', '/voice/raisingheck_1.wav', '/voice/raisingheck_2.wav'],
  bury: ['/voice/bury_0.wav', '/voice/bury_1.wav', '/voice/bury_2.wav'],
  towerofpower: ['/voice/towerofpower_0.wav', '/voice/towerofpower_1.wav', '/voice/towerofpower_2.wav'],
  catomicbomb: ['/voice/catomicbomb_0.wav', '/voice/catomicbomb_1.wav', '/voice/catomicbomb_2.wav'],
  armageddon: ['/voice/armageddon_0.wav', '/voice/armageddon_1.wav', '/voice/armageddon_2.wav'],
  nope: ['/voice/nope_0.wav', '/voice/nope_1.wav', '/voice/nope_2.wav'],
  yup: ['/voice/yup_0.wav', '/voice/yup_1.wav', '/voice/yup_2.wav'],

  // Future & Deck
  seethefuture: ['/voice/seethefuture_0.wav', '/voice/seethefuture_1.wav', '/voice/seethefuture_2.wav'],
  revealthefuture: ['/voice/revealthefuture_0.wav', '/voice/revealthefuture_1.wav', '/voice/revealthefuture_2.wav'],
  sharethefuture: ['/voice/sharethefuture_0.wav', '/voice/sharethefuture_1.wav', '/voice/sharethefuture_2.wav'],
  alterthefuture: ['/voice/alterthefuture_0.wav', '/voice/alterthefuture_1.wav', '/voice/alterthefuture_2.wav'],
  clairvoyance: ['/voice/clairvoyance_0.wav', '/voice/clairvoyance_1.wav', '/voice/clairvoyance_2.wav'],
  swaptopandbottom: ['/voice/swaptopandbottom_0.wav', '/voice/swaptopandbottom_1.wav', '/voice/swaptopandbottom_2.wav'],

  // Steal, Curse & Chaos
  favor: ['/voice/favor_0.wav', '/voice/favor_1.wav', '/voice/favor_2.wav'],
  potluck: ['/voice/potluck_0.wav', '/voice/potluck_1.wav', '/voice/potluck_2.wav'],
  illtakethat: ['/voice/illtakethat_0.wav', '/voice/illtakethat_1.wav', '/voice/illtakethat_2.wav'],
  mark: ['/voice/mark_0.wav', '/voice/mark_1.wav', '/voice/mark_2.wav'],
  curseofthecatbutt: ['/voice/curseofthecatbutt_0.wav', '/voice/curseofthecatbutt_1.wav', '/voice/curseofthecatbutt_2.wav'],
  blindasabat: ['/voice/blindasabat_0.wav', '/voice/blindasabat_1.wav', '/voice/blindasabat_2.wav'],
  garbagecollection: ['/voice/garbagecollection_0.wav', '/voice/garbagecollection_1.wav', '/voice/garbagecollection_2.wav'],
  graverobber: ['/voice/graverobber_0.wav', '/voice/graverobber_1.wav', '/voice/graverobber_2.wav'],
  clone: ['/voice/clone_0.wav', '/voice/clone_1.wav', '/voice/clone_2.wav'],
  feedthedead: ['/voice/feedthedead_0.wav', '/voice/feedthedead_1.wav', '/voice/feedthedead_2.wav'],
}

// Maps every CARD_META card type in server/engine/cards.py to its voice cue id
// (or null for cards without a voice cue, including explodingkitten and combo cats).
export const CARD_VOICE_MAP = {
  // Bombs & Rescue
  explodingkitten: null,
  implodingkitten: 'implodingkitten',
  defuse: 'defuse',
  streakingkitten: 'streakingkitten',
  zombiekitten: 'zombiekitten',
  godcat: 'godcat',
  devilcat: 'devilcat',
  barkingkitten: 'barkingkitten',

  // Core Actions & Attacks
  skip: 'skip',
  superskip: 'superskip',
  shuffle: 'shuffle',
  shufflenow: 'shuffle',
  attack2x: 'attack',
  targetattack2x: 'targetattack',
  personalattack3x: 'personalattack',
  attackofthedead: 'attackofthedead',
  reverse: 'reverse',
  drawfromthebottom: 'drawfromthebottom',
  digdeeper: 'digdeeper',
  raisingheck: 'raisingheck',
  bury: 'bury',
  towerofpower: 'towerofpower',
  catomicbomb: 'catomicbomb',
  armageddon: 'armageddon',
  feralcat: null,

  // Future & Deck
  seethefuture3x: 'seethefuture',
  seethefuture5x: 'seethefuture',
  revealthefuture3x: 'revealthefuture',
  sharethefuture3x: 'sharethefuture',
  alter3x: 'alterthefuture',
  alter5x: 'alterthefuture',
  alter3xnow: 'alterthefuture',
  clairvoyance: 'clairvoyance',

  // Combo / Steal / Curse / Chaos / Revive
  cat: null,
  favor: 'favor',
  potluck: 'potluck',
  illtakethat: 'illtakethat',
  mark: 'mark',
  curseofthecatbutt: 'curseofthecatbutt',
  garbagecollection: 'garbagecollection',
  graverobber: 'graverobber',
  clone: 'clone',
  swaptopandbottom: 'swaptopandbottom',
  nope: 'nope',
  feedthedead: 'feedthedead',
}

export function voiceCueForCard(cardTypeOrCard, variant = null) {
  const isCardObj = cardTypeOrCard && typeof cardTypeOrCard === 'object'
  const cardType = isCardObj ? cardTypeOrCard.type : cardTypeOrCard
  if (!cardType || typeof cardType !== 'string') return null
  const resolvedVariant = variant ?? (isCardObj ? cardTypeOrCard.variant : null)
  if (
    cardType === 'curseofthecatbutt'
    && resolvedVariant !== null
    && resolvedVariant !== undefined
    && String(resolvedVariant) === '1'
  ) {
    return 'blindasabat'
  }
  const cue = CARD_VOICE_MAP[cardType] ?? null
  return cue && VOICE_FILES[cue] ? cue : null
}
