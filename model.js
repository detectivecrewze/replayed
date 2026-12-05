export const SCENES = [
  { id: 'intro', label: 'Our year, on repeat' },
  { id: 'year', label: 'The year we made' },
  { id: 'gallery', label: 'A camera roll full of us' },
  { id: 'place', label: 'Our favorite place' },
  { id: 'topPlaces', label: 'Our top places' },
  { id: 'moments', label: 'The greatest hits' },
  { id: 'galleryTwo', label: 'Little frames, big feelings' },
  { id: 'video', label: 'Our moving memories' },
  { id: 'photo', label: 'The photo I keep coming back to' },
  { id: 'phrase', label: 'Our most replayed line' },
  { id: 'littleThings', label: 'The little things' },
  { id: 'timeline', label: 'How we got here' },
  { id: 'soundtrack', label: 'The song of our year' },
  { id: 'person', label: 'My top person' },
  { id: 'message', label: 'One last note' },
  { id: 'summary', label: 'Our whole year at a glance' },
  { id: 'outro', label: 'To be continued' },
];

const photos = Array.from({ length: 8 }, (_, index) => `./assets/memory-${String(index + 1).padStart(2, '0')}.webp`);
const sectionCopy = {
  opening: { title: "{to}, this one's for you.", byline: 'A {year} replay by {from}', sticker: 'YOUR YEAR · YOUR STORY', hint: 'A little bit of us, one scene at a time.' },
  intro: { label: 'A {year} RECAP, MADE JUST FOR {to}', title: 'us,\nreplayed.' },
  year: { label: 'THE YEAR WE MADE', title: 'days of little moments.', caption: 'Every single one, worth keeping.', since: 'SINCE {startDate}' },
  gallery: { label: 'THE CAMERA ROLL', title: 'The moments\nwe kept.', hint: 'TAP PHOTO FOR MORE' },
  place: { label: 'OUR FAVORITE PLACE', fallbackTitle: 'Our little place' },
  topPlaces: { label: 'OUR TOP PLACES', title: 'Places that\nfelt like us.' },
  moments: { label: 'OUR GREATEST HITS', empty: 'The best is\nyet to come.', hint: 'TAP FOR NEXT MOMENT' },
  galleryTwo: { label: 'ANOTHER PAGE OF US', title: 'Every little\nframe counts.', hint: 'TAP TO SEE MORE' },
  video: { label: 'OUR MOVING MEMORIES', demoBadge: 'DEMO VIDEO', customerBadge: 'OUR VIDEO', fallbackTitle: 'A memory in motion', fallbackCaption: 'A little moment worth keeping.' },
  photo: { label: 'THE PHOTO I KEEP COMING BACK TO', title: 'This one.' },
  phrase: { label: 'OUR MOST REPLAYED LINE', caption: 'A little sentence. A lot of care.' },
  littleThings: { label: 'THE LITTLE THINGS', title: 'It was never\njust the big days.', receipt: 'US, REPLAYED  /  YOUR LITTLE RECEIPT' },
  timeline: { label: 'HOW WE GOT HERE', title: 'One thing led\nto another.' },
  soundtrack: { label: 'THE SOUNDTRACK OF OUR YEAR', fallbackTitle: 'Our song', fallbackArtist: 'Made for us' },
  person: { label: 'MY TOP PERSON OF {year}', badge: '01  /  THE ONE AND ONLY', caption: 'My favorite person, on repeat.' },
  message: { label: 'ONE LAST NOTE', salutation: 'Dear you,', signoff: 'Always, {from} ♡' },
  summary: { label: 'THE WHOLE {year} REPLAY', title: 'Our year,\nat a glance.', song: 'OUR SONG', place: 'FAVORITE PLACE', moment: 'TOP MOMENT', days: 'DAYS TOGETHER', minutes: 'MINUTES TOGETHER', vibe: 'OUR VIBE' },
  outro: { label: 'THAT WAS OUR {year} REPLAY', title: 'To be\ncontinued.' },
};
const common = {
  schemaVersion: 3,
  year: 2026,
  asOf: '',
  from: 'Arga',
  to: 'Nara',
  startDate: '2026-01-10',
  access: { enabled: false, password: '123', hint: 'Makanan kesukaan aku?' },
  cover: photos[0],
  sectionCopy,
  photos,
  videos: [
    { src: 'https://cdn.for-you-always.my.id/1796421716117-nwco8d.mp4', poster: './assets/video-sunset-poster.png', title: 'That sunset', caption: 'One sunset, just us and the sea.', hasAudio: true },
    { src: 'https://cdn.for-you-always.my.id/1796421753311-bijl1a.mp4', poster: './assets/video-city-poster.png', title: 'The city after dark', caption: 'A little detour we wanted to remember.', hasAudio: true },
  ],
  favoritePlace: { name: 'Our sunrise spot', city: 'Bromo, Jawa Timur', image: photos[3], note: 'Tempat yang selalu ingin aku ulang, apalagi kalau sama kamu.' },
  topPlaces: [
    { name: 'Our sunrise spot', image: photos[3] },
    { name: 'The coffee corner', image: photos[1] },
    { name: 'That golden hour', image: photos[7] },
    { name: 'The little detour', image: photos[4] },
    { name: 'City lights together', image: photos[6] },
  ],
  favoritePhoto: { image: photos[7], caption: 'Bukan foto paling sempurna. Tapi rasanya paling kita.' },
  phrase: 'Udah sampai rumah?',
  littleThings: ['Pesan random di tengah hari', 'Cerita yang nggak pernah habis', 'Pulang dengan rasa lebih tenang'],
  moments: [
    { title: 'Our first coffee', note: 'Satu meja. Dua orang. Banyak cerita.', image: photos[1] },
    { title: 'The unplanned adventure', note: 'Yang spontan ternyata jadi favorit.', image: photos[4] },
    { title: 'That golden hour', note: 'Kita nggak perlu banyak kata.', image: photos[7] },
  ],
  timelinePeriods: ['Februari 2026', 'Juni 2026', 'Oktober 2026'],
  // Audio URLs and metadata are selected from ../assets/data/music.json.
  musicTracks: [
    { title: 'About You', artist: 'The 1975', url: 'https://arcade-edition.aldoramadhan16.workers.dev/files/1773904364430-4b7hn9.mp3', cover: './assets/music-about-you.jpg' },
    { title: 'Ivy', artist: 'Frank Ocean', url: 'https://arcade-edition.aldoramadhan16.workers.dev/files/1773962186545-odehbm.mp3', cover: './assets/music-ivy.jpg' },
    { title: 'Everything u are', artist: 'Hindia', url: 'https://arcade-edition.aldoramadhan16.workers.dev/files/1773903597346-a20vzf.mp3', cover: './assets/music-everything-u-are.jpg' },
  ],
  topGenre: 'Soft love songs',
  message: 'Kalau tahun ini adalah sebuah playlist, kamu adalah lagu yang nggak pernah aku skip. Terima kasih sudah ada, bahkan pada hari yang biasa-biasa saja.\n\nTahun depan, kita bikin lebih banyak kenangan lagi, ya?',
  enabledScenes: Object.fromEntries(SCENES.map(scene => [scene.id, true])),
};

export const fixtures = {
  couple: { ...common, mode: 'couple', ldr: false, title: 'Our year. Our kind of magic.', subtitle: 'A whole year of little things, with you.' },
  crush: {
    ...common,
    mode: 'crush',
    ldr: false,
    startDate: '2026-06-12',
    title: 'The year I met you.',
    subtitle: 'No label. A lot of moments worth keeping.',
    favoritePlace: { ...common.favoritePlace, note: 'Alasan paling sederhana untuk ketemu kamu lagi.' },
    phrase: 'Besok ketemu lagi?',
    littleThings: ['Alasan kecil buat ngobrol', 'Kopi yang jadi dua jam', 'Senyum yang susah dilupakan'],
    message: 'Belum tahu cerita ini akan berakhir seperti apa. Tapi dari semua hal yang datang tahun ini, kenal kamu adalah salah satu favoritku.\n\nKalau kamu mau, aku ingin ada lebih banyak kita di tahun depan.',
    sectionCopy: {
      ...sectionCopy,
      year: { ...sectionCopy.year, label: 'SINCE OUR FIRST HELLO', caption: 'And I would meet you all over again.' },
      phrase: { ...sectionCopy.phrase, caption: 'A reason to talk a little longer.' },
      person: { ...sectionCopy.person, caption: 'My favorite plot twist.' },
    },
  },
};

export function activeScenes(config) {
  return SCENES.filter(scene => config.enabledScenes?.[scene.id] !== false
    && (scene.id !== 'topPlaces' || config.topPlaces?.length)
    && (scene.id !== 'video' || config.videos?.length)
    && (scene.id !== 'soundtrack' || getMusicTracks(config).length));
}
export function relationshipDays(config) {
  const end = config.asOf ? Date.parse(`${config.asOf}T00:00:00`) : Date.now();
  const start = Date.parse(`${config.startDate}T00:00:00`);
  if (!Number.isFinite(end) || !Number.isFinite(start)) return 0;
  return Math.max(0, Math.floor((end - start) / 86400000));
}
export function relationshipMinutes(config) {
  const start = Date.parse(`${config.startDate}T00:00:00`);
  const end = config.asOf ? Date.parse(`${config.asOf}T00:00:00`) : Date.now();
  return Number.isFinite(start) && Number.isFinite(end) ? Math.max(0, Math.floor((end - start) / 60000)) : 0;
}
export function getMusicTracks(config) {
  if (Array.isArray(config.musicTracks) && config.musicTracks.length) return config.musicTracks.filter(track => track?.url);
  return config.music?.url ? [config.music] : [];
}
export function sortedMoments(config) {
  return [...(config.moments || [])];
}
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
