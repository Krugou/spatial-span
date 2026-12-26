import type { Lang } from './store.ts';

const en = {
  description: 'A Corsi block-tapping game. Watch the blocks light up, then tap them back in order.',
  language: 'Language',
  sound: 'Sound',
  music: 'Music',
  settings: 'Settings',
  soundVolume: 'Sound volume',
  musicVolume: 'Music volume',
  muted: 'Off',
  speed: 'Sequence speed',
  slow: 'Slow',
  normal: 'Normal',
  fast: 'Fast',
  speedHelp: 'How quickly the blocks light up in Classic and Color chain. The daily challenge always runs at normal speed, so it is the same for everyone.',
  mode: 'Game mode',
  classic: 'Classic',
  color: 'Color chain',
  daily: 'Daily',
  dailyTitle: 'Daily challenge, {date}',
  introDaily: 'One try a day, the same for everyone. Ends at the third miss.',
  introDailyResume: 'Your challenge is waiting where you left it.',
  introDailyDone: 'Done for today. The next one comes at midnight.',
  resumeDaily: 'Continue',
  showResult: 'Show result',
  leaveDaily: 'Continue later',
  streak: 'Day streak',
  daysPlayed: 'Days played',
  roundMarks: 'Rounds: {n} correct, {missed} missed',
  share: 'Share result',
  copied: 'Copied',
  shareFailed: 'Could not share',
  shareText: 'Longest span {span}, day streak {streak}',
  version: 'Version {v}',
  score: 'Score',
  bestScore: 'Best score',
  lives: 'Lives',
  livesLeft: '{n} of {total} lives left',
  longestChain: 'Longest chain',
  introColor: 'The chain grows by one each round. You have three lives.',
  grow: 'Watch, one more block',
  missLife: 'The ringed block was next. Same chain again.',
  gameOver: 'Game over',
  newBestScore: 'New best score',
  history: 'History',
  help: 'How to play',
  close: 'Close',
  length: 'Length',
  best: 'Best span',
  accuracy: 'Accuracy',
  drops: 'Step-downs',
  direction: 'Recall order',
  order: 'Order',
  forward: 'Forward',
  reverse: 'Reverse',
  practice: 'Practice',
  shift: 'Move blocks',
  start: 'Start',
  startPractice: 'Start practice',
  end: 'End session',
  replay: 'Replay once',
  board: 'Block board',
  block: 'Block {n}',
  blockKey: 'Block {n}, key {key}',
  keys: 'Keyboard mode',
  progress: '{n} of {total} tapped',
  introForward: 'Watch the blocks, then tap them in the same order.',
  introReverse: 'Watch the blocks, then tap them from last to first.',
  introPractice: 'Practice: no end, one replay per round, nothing saved.',
  watch: 'Watch',
  recallForward: 'Tap them in the same order',
  recallReverse: 'Tap them from last to first',
  correct: 'Correct',
  chooseNext: 'Correct. Same length again, or one longer?',
  stay: 'Same length',
  longer: 'One longer',
  missRetry: 'The ringed block was next. Same length again.',
  missDrop: 'The ringed block was next. One block shorter.',
  missEnd: 'The ringed block was next.',
  resultTitle: 'Session complete',
  newBest: 'New best span',
  maxSpan: 'Longest span',
  threshold: 'Threshold',
  missedTwice: 'Missed twice at: {list}',
  again: 'Play again',
  noHistory: 'No sessions yet. Finish one and it will show up here.',
  date: 'Date',
  progressTitle: 'Progress by session',
  progressLabel: 'Progress chart, {n} sessions. Use the arrow keys to read each one; the table below has the same numbers.',
  progressEmpty: 'Finish two sessions in this recall order to see your progress.',
  install: 'Install the game',
  installHelp: 'The game works without a connection once it has loaded. You can also install it from your browser menu, for example with Add to Home Screen.',
  clear: 'Clear results',
  clearConfirm: 'Clear everything?',
  help1: 'Blocks light up one at a time. When they stop, tap them in the same order. In Reverse, start from the last one.',
  help2: 'You start with 3 blocks. After each correct round you choose: stay at that length, or go one longer. Two misses in a row at the same length take one away.',
  help3: 'A session ends after the third step-down. Your longest span is the most blocks you recalled. The threshold averages the length just below each double miss.',
  help4: 'Practice goes on until you stop, lets you replay each sequence once, and leaves your results alone.',
  helpColor: 'Color chain keeps the same sequence and adds one block each round, a little faster every time. A miss costs one of three lives. Longer chains score more, and every three correct rounds in a row raise the multiplier.',
  helpDaily: 'The daily challenge gives everyone the same blocks and sequences for the day, always recalled forward. It starts at 3 blocks, grows by one after each correct round, and ends at the third miss. Finish it on consecutive days to build a streak.',
  helpKeys: 'Keyboard mode puts a letter on every block. Press that letter to tap the block, or Esc to end the session. The letters follow the rows of the keyboard.',
  help5: 'With a keyboard, move between blocks with the arrow keys and tap with Space or Enter.',
  disclaimer: 'This is a game based on the Corsi block-tapping task, not a clinical test. Results stay in this browser.',
};

export type Key = keyof typeof en;

const fi: Record<Key, string> = {
  description: 'Corsin palikkatehtävään perustuva muistipeli. Katso, missä järjestyksessä palikat syttyvät, ja toista järjestys.',
  language: 'Kieli',
  sound: 'Ääni',
  music: 'Musiikki',
  settings: 'Asetukset',
  soundVolume: 'Äänten voimakkuus',
  musicVolume: 'Musiikin voimakkuus',
  muted: 'Pois',
  speed: 'Sarjan nopeus',
  slow: 'Hidas',
  normal: 'Normaali',
  fast: 'Nopea',
  speedHelp: 'Kuinka nopeasti palikat syttyvät klassisessa pelissä ja väriketjussa. Päivän peli etenee aina normaalilla nopeudella, jotta se on kaikille sama.',
  mode: 'Pelitila',
  classic: 'Klassinen',
  color: 'Väriketju',
  daily: 'Päivän peli',
  dailyTitle: 'Päivän peli {date}',
  introDaily: 'Yksi yritys päivässä, kaikille sama. Peli päättyy kolmanteen virheeseen.',
  introDailyResume: 'Päivän peli odottaa siinä, mihin jäit.',
  introDailyDone: 'Tämän päivän peli on pelattu. Seuraava tulee keskiyöllä.',
  resumeDaily: 'Jatka',
  showResult: 'Näytä tulos',
  leaveDaily: 'Jatka myöhemmin',
  streak: 'Päiväputki',
  daysPlayed: 'Pelattuja päiviä',
  roundMarks: 'Kierrokset: {n} oikein, {missed} väärin',
  share: 'Jaa tulos',
  copied: 'Kopioitu',
  shareFailed: 'Jakaminen ei onnistunut',
  shareText: 'Pisin sarja {span}, päiväputki {streak}',
  version: 'Versio {v}',
  score: 'Pisteet',
  bestScore: 'Piste-ennätys',
  lives: 'Elämät',
  livesLeft: 'Elämiä jäljellä {n}/{total}',
  longestChain: 'Pisin ketju',
  introColor: 'Ketju kasvaa joka kierroksella yhdellä. Sinulla on kolme elämää.',
  grow: 'Katso, yksi palikka lisää',
  missLife: 'Kehystetty palikka oli vuorossa. Sama ketju uudelleen.',
  gameOver: 'Peli päättyi',
  newBestScore: 'Uusi piste-ennätys',
  history: 'Historia',
  help: 'Peliohje',
  close: 'Sulje',
  length: 'Pituus',
  best: 'Ennätys',
  accuracy: 'Tarkkuus',
  drops: 'Pudotukset',
  direction: 'Toistojärjestys',
  order: 'Suunta',
  forward: 'Etuperin',
  reverse: 'Takaperin',
  practice: 'Harjoittelu',
  shift: 'Siirrä palikoita',
  start: 'Aloita',
  startPractice: 'Aloita harjoittelu',
  end: 'Lopeta peli',
  replay: 'Näytä kerran uudelleen',
  board: 'Palikkalauta',
  block: 'Palikka {n}',
  blockKey: 'Palikka {n}, näppäin {key}',
  keys: 'Näppäimistötila',
  progress: '{n}/{total} napautettu',
  introForward: 'Katso palikoita ja napauta ne samassa järjestyksessä.',
  introReverse: 'Katso palikoita ja napauta ne viimeisestä ensimmäiseen.',
  introPractice: 'Harjoittelu: ei loppua, yksi uusinta kierrosta kohti, tuloksia ei tallenneta.',
  watch: 'Katso',
  recallForward: 'Napauta samassa järjestyksessä',
  recallReverse: 'Napauta viimeisestä ensimmäiseen',
  correct: 'Oikein',
  chooseNext: 'Oikein. Sama pituus uudelleen vai yhtä pidempi?',
  stay: 'Sama pituus',
  longer: 'Yhtä pidempi',
  missRetry: 'Kehystetty palikka oli vuorossa. Sama pituus uudelleen.',
  missDrop: 'Kehystetty palikka oli vuorossa. Sarja lyhenee yhdellä.',
  missEnd: 'Kehystetty palikka oli vuorossa.',
  resultTitle: 'Peli päättyi',
  newBest: 'Uusi ennätys',
  maxSpan: 'Pisin sarja',
  threshold: 'Kynnys',
  missedTwice: 'Kaksi virhettä pituuksilla: {list}',
  again: 'Pelaa uudelleen',
  noHistory: 'Ei vielä pelejä. Pelaa yksi loppuun, niin se näkyy täällä.',
  date: 'Päivä',
  progressTitle: 'Kehitys peleittäin',
  progressLabel: 'Kehityskaavio, {n} peliä. Lue pelit yksitellen nuolinäppäimillä; samat luvut ovat alla olevassa taulukossa.',
  progressEmpty: 'Pelaa kaksi peliä tässä toistojärjestyksessä, niin näet kehityksesi.',
  install: 'Asenna peli',
  installHelp: 'Kun peli on kerran latautunut, se toimii ilman verkkoyhteyttä. Voit myös asentaa sen selaimen valikosta, esimerkiksi valitsemalla Lisää Koti-valikkoon.',
  clear: 'Tyhjennä tulokset',
  clearConfirm: 'Tyhjennetäänkö kaikki?',
  help1: 'Palikat syttyvät yksi kerrallaan. Kun sarja päättyy, napauta palikat samassa järjestyksessä. Takaperin pelatessa aloita viimeisestä.',
  help2: 'Aloitat kolmesta palikasta. Jokaisen oikean kierroksen jälkeen valitset, jatkatko samalla pituudella vai yhtä pidemmällä. Kaksi peräkkäistä virhettä samalla pituudella vähentää yhden.',
  help3: 'Peli päättyy kolmanteen pudotukseen. Pisin sarja on suurin määrä palikoita, jonka muistit oikein. Kynnys on keskiarvo pituuksista, jotka ovat yhtä lyhyempiä kuin ne, joilla teit kaksi virhettä.',
  help4: 'Harjoittelu jatkuu, kunnes lopetat sen. Voit katsoa jokaisen sarjan kerran uudelleen, eikä harjoittelu vaikuta tuloksiisi.',
  helpColor: 'Väriketjussa sama sarja jatkuu: joka kierroksella tulee yksi palikka lisää ja tahti hieman kiihtyy. Virhe vie yhden kolmesta elämästä. Pidemmästä ketjusta saa enemmän pisteitä, ja joka kolmas peräkkäinen oikea kierros kasvattaa kerrointa.',
  helpDaily: 'Päivän pelissä kaikilla on samat palikat ja sarjat, ja ne toistetaan aina etuperin. Aloitat kolmesta palikasta, jokainen oikea kierros lisää yhden ja kolmas virhe päättää pelin. Kun pelaat loppuun peräkkäisinä päivinä, päiväputkesi kasvaa.',
  helpKeys: 'Näppäimistötilassa jokaisessa palikassa on kirjain. Napauta palikkaa painamalla sen kirjainta tai lopeta peli Esc-näppäimellä. Kirjaimet ovat samassa järjestyksessä kuin näppäimistön riveillä.',
  help5: 'Näppäimistöllä siirryt palikasta toiseen nuolinäppäimillä ja napautat välilyönnillä tai Enterillä.',
  disclaimer: 'Tämä on Corsin palikkatehtävään perustuva peli, ei kliininen testi. Tulokset pysyvät tässä selaimessa.',
};

const dictionaries: Record<Lang, Record<Key, string>> = { en, fi };

let current: Lang = 'en';

export const detectLang = (): Lang =>
  (navigator.languages ?? [navigator.language])
    .map((l) => l.slice(0, 2).toLowerCase())
    .find((l): l is Lang => l === 'fi' || l === 'en') ?? 'en';

export const getLang = () => current;

export function t(key: Key, params: Record<string, string | number> = {}): string {
  return dictionaries[current][key].replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? ''));
}

/** Switches language and fills every element marked data-i18n / data-i18n-label. */
export function applyLang(lang: Lang) {
  current = lang;
  document.documentElement.lang = lang;
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('description'));
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n]')) {
    el.textContent = t(el.dataset.i18n as Key);
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-i18n-label]')) {
    const label = t(el.dataset.i18nLabel as Key);
    el.setAttribute('aria-label', label);
    if (el.tagName === 'BUTTON') el.title = label;
  }
}

export const formatNumber = (n: number) =>
  new Intl.NumberFormat(current, { maximumFractionDigits: 1 }).format(n);

export const formatPercent = (part: number, whole: number) =>
  whole ? new Intl.NumberFormat(current, { style: 'percent' }).format(part / whole) : '–';

export const formatDay = (at: number) =>
  new Intl.DateTimeFormat(current === 'fi' ? 'fi-FI' : 'en-GB', { day: 'numeric', month: 'numeric' }).format(at);

export const formatFullDay = (at: Date) =>
  new Intl.DateTimeFormat(current === 'fi' ? 'fi-FI' : 'en-GB', { day: 'numeric', month: 'numeric', year: 'numeric' }).format(at);

export const formatDate = (at: number) =>
  new Intl.DateTimeFormat(current === 'fi' ? 'fi-FI' : 'en-GB', {
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(at);
