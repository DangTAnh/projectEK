// voiceManifest.js: manifest for pre-generated Gemini TTS voice-over WAV cues

export const VOICE_ASSET_VERSION = '2'

export const VOICE_FILES = {
  // Flow
  your_turn: '/voice/your_turn.wav',
  victory: '/voice/victory.wav',
  eliminated: '/voice/eliminated.wav',

  // Bombs & Rescue
  explodingkitten: '/voice/explodingkitten.wav',
  implodingkitten: '/voice/implodingkitten.wav',
  defuse: '/voice/defuse.wav',
  streakingkitten: '/voice/streakingkitten.wav',
  zombiekitten: '/voice/zombiekitten.wav',
  godcat: '/voice/godcat.wav',
  devilcat: '/voice/devilcat.wav',
  barkingkitten: '/voice/barkingkitten.wav',

  // Core Actions & Attacks
  skip: '/voice/skip.wav',
  superskip: '/voice/superskip.wav',
  shuffle: '/voice/shuffle.wav',
  attack: '/voice/attack.wav',
  targetattack: '/voice/targetattack.wav',
  personalattack: '/voice/personalattack.wav',
  attackofthedead: '/voice/attackofthedead.wav',
  reverse: '/voice/reverse.wav',
  drawfromthebottom: '/voice/drawfromthebottom.wav',
  digdeeper: '/voice/digdeeper.wav',
  raisingheck: '/voice/raisingheck.wav',
  bury: '/voice/bury.wav',
  towerofpower: '/voice/towerofpower.wav',
  catomicbomb: '/voice/catomicbomb.wav',
  armageddon: '/voice/armageddon.wav',
  nope: '/voice/nope.wav',
  yup: '/voice/yup.wav',

  // Future & Deck
  seethefuture: '/voice/seethefuture.wav',
  revealthefuture: '/voice/revealthefuture.wav',
  sharethefuture: '/voice/sharethefuture.wav',
  alterthefuture: '/voice/alterthefuture.wav',
  clairvoyance: '/voice/clairvoyance.wav',
  swaptopandbottom: '/voice/swaptopandbottom.wav',

  // Steal, Curse & Chaos
  favor: '/voice/favor.wav',
  potluck: '/voice/potluck.wav',
  illtakethat: '/voice/illtakethat.wav',
  mark: '/voice/mark.wav',
  curseofthecatbutt: '/voice/curseofthecatbutt.wav',
  blindasabat: '/voice/blindasabat.wav',
  garbagecollection: '/voice/garbagecollection.wav',
  graverobber: '/voice/graverobber.wav',
  clone: '/voice/clone.wav',
  feedthedead: '/voice/feedthedead.wav',
}

// Maps every CARD_META card type in server/engine/cards.py to its voice cue id
// (or null for combo-only cat cards without a dedicated voice cue).
export const CARD_VOICE_MAP = {
  // Bombs & Rescue
  explodingkitten: 'explodingkitten',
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
