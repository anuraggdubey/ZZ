export const statNames = ['Power', 'Defence', 'Speed', 'Battle IQ', 'Durability'] as const
type Stat = (typeof statNames)[number]
export type Stats = readonly [number, number, number, number, number]
type Trigger = readonly [Stat, number | Stat]

export type Fighter = {
  name: string
  fullName: string
  series: string
  form: string
  stats: Stats
  move: string
  trigger: Trigger
  bio: string
  source: string
}

// IDs match the portrait file names. Ratings and triggers are ZZ balance choices.
// A stat on the right of a trigger means "strictly exceed that rival stat".
export const fighters = [
  {
    name: 'Luffy',
    fullName: 'Monkey D. Luffy',
    series: 'One Piece',
    form: 'Wano · Gear Five',
    stats: [94, 84, 89, 81, 92],
    move: 'Bajrang Gun',
    trigger: ['Power', 94],
    bio: 'Luffy stretches his rubber body into a giant fist and brings it down with Haki. The blow drove Kaido underground. Luffy passed out afterward.',
    source: 'https://one-piece.com/anime/63849/index.html',
  },
  {
    name: 'Naruto',
    fullName: 'Naruto Uzumaki',
    series: 'Naruto Shippuden',
    form: 'Pain’s invasion · Sage Mode',
    stats: [91, 84, 88, 91, 85],
    move: 'Rasenshuriken',
    trigger: ['Battle IQ', 'Speed'],
    bio: 'Natural energy sharpens Naruto’s senses and strengthens his throws. Shadow clones help him replenish Sage chakra, but that reserve runs out.',
    source: 'https://naruto-official.com/en/news/01_1321',
  },
  {
    name: 'Zoro',
    fullName: 'Roronoa Zoro',
    series: 'One Piece',
    form: 'Wano · Three Sword Style',
    stats: [94, 86, 87, 82, 89],
    move: 'Asura',
    trigger: ['Power', 'Durability'],
    bio: 'Zoro briefly held back Kaido and Big Mom’s joint attack. Even injured, he cut Kaido with Asura. Against King he had to wait for an opening.',
    source: 'https://one-piece.com/anime/o6211/index.html',
  },
  {
    name: 'Goku',
    fullName: 'Son Goku',
    series: 'Dragon Ball Super',
    form: 'Silver-haired Ultra Instinct',
    stats: [95, 87, 98, 86, 80],
    move: 'Ultra Instinct',
    trigger: ['Speed', 98],
    bio: 'Goku’s body reacts before conscious thought. He can evade and counter in one motion, but sustained combat drains his energy and leaves openings.',
    source: 'https://en.dragon-ball-official.com/news/01_900.html',
  },
  {
    name: 'Gojo',
    fullName: 'Satoru Gojo',
    series: 'Jujutsu Kaisen',
    form: 'Shibuya · Limitless',
    stats: [90, 98, 87, 94, 76],
    move: 'Infinity',
    trigger: ['Defence', 98],
    bio: 'Infinity slows attacks as they approach Gojo. He can stop a hit without absorbing its force. In Shibuya, his opponents found a way to seal him.',
    source: 'https://jujutsukaisen.jp/shibuyaincidentnow/timetable.php',
  },
  {
    name: 'Saitama',
    fullName: 'Saitama',
    series: 'One-Punch Man',
    form: 'Cosmic Garou fight',
    stats: [98, 88, 90, 69, 98],
    move: 'Serious Punch',
    trigger: ['Power', 98],
    bio: 'Saitama returned from a kick to the Moon. When his punch met Garou’s, the collision endangered Earth. His upper limit is unknown.',
    source: 'https://www.viz.com/manga-books/manga/one-punch-man-volume-34-0/product/8996',
  },
  {
    name: 'Ichigo',
    fullName: 'Ichigo Kurosaki',
    series: 'Bleach',
    form: 'Karakura Town · After training',
    stats: [94, 81, 95, 81, 89],
    move: 'Getsuga Tenshō',
    trigger: ['Speed', 'Power'],
    bio: 'Ichigo channels spiritual pressure through his blade. Against Aizen he deflected high-level Kidō, then sacrificed his Soul Reaper powers to use his final technique.',
    source: 'https://bleach-anime.com/news/?id=60943',
  },
  {
    name: 'Whitebeard',
    fullName: 'Edward Newgate',
    series: 'One Piece',
    form: 'Marineford · Whitebeard',
    stats: [97, 80, 74, 90, 97],
    move: 'Quake Punch',
    trigger: ['Durability', 97],
    bio: 'Whitebeard sends shock waves through his surroundings with the Tremor-Tremor Fruit. He caught Akainu even after a stab wound, but his injuries accumulated.',
    source: 'https://one-piece.com/anime/484/index.html',
  },
  {
    name: 'Aizen',
    fullName: 'Sōsuke Aizen',
    series: 'Bleach',
    form: 'Karakura Town · Hōgyoku',
    stats: [83, 88, 87, 98, 90],
    move: 'Kyōka Suigetsu',
    trigger: ['Battle IQ', 98],
    bio: 'Aizen manipulates all five senses so an opponent can strike the wrong target. The Hōgyoku helped him survive heavy damage, but he could still be sealed.',
    source: 'https://bleach-anime.com/keyword/',
  },
  {
    name: 'Jotaro',
    fullName: 'Jotaro Kujo',
    series: 'JoJo’s Bizarre Adventure',
    form: 'Stardust Crusaders · Cairo',
    stats: [88, 87, 94, 95, 79],
    move: 'Star Platinum',
    trigger: ['Speed', 'Speed'],
    bio: 'Star Platinum delivers fast, precise punches at close range. Jotaro learned to act during stopped time, but his own body lacks DIO’s regeneration.',
    source: 'https://jojo-portal.com/anime/sc/character/01/',
  },
  {
    name: 'DIO',
    fullName: 'DIO',
    series: 'JoJo’s Bizarre Adventure',
    form: 'Stardust Crusaders · Cairo',
    stats: [88, 84, 92, 89, 93],
    move: 'The World',
    trigger: ['Speed', 'Battle IQ'],
    bio: 'DIO stops time to set up strikes and recovers by drinking blood. His advantage shrank when Jotaro began moving during the pause.',
    source: 'https://jojo-portal.com/anime/sc/story/',
  },
  {
    name: 'Eren',
    fullName: 'Eren Yeager',
    series: 'Attack on Titan',
    form: 'Trost · Attack Titan',
    stats: [93, 81, 78, 86, 96],
    move: 'Titan Strength',
    trigger: ['Power', 'Defence'],
    bio: 'Eren carried a boulder big enough to seal the breach at Trost. His size gives him leverage, but losing control of a punch left him incapacitated.',
    source: 'https://www.shingeki.tv/season1/story/episode_13.php',
  },
  {
    name: 'Rimuru',
    fullName: 'Rimuru Tempest',
    series: 'That Time I Got Reincarnated as a Slime',
    form: 'Awakened Demon Lord',
    stats: [83, 92, 86, 98, 89],
    move: 'Beelzebuth',
    trigger: ['Battle IQ', 98],
    bio: 'Raphael analyzes threats and Beelzebuth absorbs attacks. Rimuru survived Hinata’s Melt Slash with those skills. His unaided durability is harder to judge.',
    source: 'https://www.ten-sura.com/anime/tensura/story/no62',
  },
  {
    name: 'Meliodas',
    fullName: 'Meliodas',
    series: 'The Seven Deadly Sins',
    form: 'Demon Mark',
    stats: [90, 85, 91, 84, 91],
    move: 'Demon Mark',
    trigger: ['Defence', 85],
    bio: 'Meliodas shifts darkness into armor, blades or wings. The anime glossary suggests Full Counter is unavailable while the mark is active.',
    source: 'https://2nd.7-taizai.net/special/keyword.html',
  },
  {
    name: 'All Might',
    fullName: 'All Might',
    series: 'My Hero Academia',
    form: 'Kamino · One For All',
    stats: [96, 84, 91, 81, 83],
    move: 'United States of Smash',
    trigger: ['Power', 96],
    bio: 'All Might poured his remaining strength into one final punch against All For One. His injuries sharply limited how long he could keep fighting.',
    source: 'https://www.heroaca.com/episodes/3rd/ep49/',
  },
  {
    name: 'Yuji',
    fullName: 'Yuji Itadori',
    series: 'Jujutsu Kaisen',
    form: 'Shibuya · Close combat',
    stats: [89, 83, 90, 85, 92],
    move: 'Black Flash',
    trigger: ['Speed', 'Defence'],
    bio: 'Yuji times cursed energy with a physical hit. He capitalized on Todo’s opening against Mahito, but earlier Choso had knocked him out. Sukuna’s feats are excluded.',
    source: 'https://jujutsukaisen.jp/shibuyaincidentnow/timetable.php',
  },
] as const satisfies readonly Fighter[]

const generic = {
  Guard: ['Defence', 90],
  Composure: ['Battle IQ', 90],
} as const satisfies Record<string, Trigger>
export type Ability = (typeof fighters)[number]['move'] | keyof typeof generic | 'Burst'

const rules = new Map<Ability, Trigger>(fighters.map((f) => [f.move, f.trigger]))
rules.set('Guard', generic.Guard)
rules.set('Composure', generic.Composure)

export function abilityText(move: Ability) {
  if (move === 'Burst') return 'Speed beats rival by 5+'
  const [stat, target] = rules.get(move)!
  return typeof target === 'number' ? stat + ' ≥ ' + target : stat + ' > rival ' + target
}
export function activates(move: Ability, own: number[], rival: number[]) {
  if (move === 'Burst') return own[2] - rival[2] >= 5
  const [stat, target] = rules.get(move)!
  const value = own[statNames.indexOf(stat)]
  return typeof target === 'number' ? value >= target : value > rival[statNames.indexOf(target)]
}
