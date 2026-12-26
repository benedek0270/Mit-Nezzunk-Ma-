/**
 * Shared vocabulary of the film catalogue. The position in GENRES and COUNTRIES is
 * the bit used in the binary files, so append only, and re-run `npm run catalog`
 * after any change here. (Plain JS syntax plus erasable types: Node loads it too.)
 */
export const GENRES = [
  { imdb: 'Action', slug: 'akcio', label: 'Akció' },
  { imdb: 'Adventure', slug: 'kaland', label: 'Kaland' },
  { imdb: 'Animation', slug: 'animacio', label: 'Animáció' },
  { imdb: 'Biography', slug: 'eletrajz', label: 'Életrajzi' },
  { imdb: 'Comedy', slug: 'vigjatek', label: 'Vígjáték' },
  { imdb: 'Crime', slug: 'krimi', label: 'Krimi' },
  { imdb: 'Documentary', slug: 'dokumentum', label: 'Dokumentum' },
  { imdb: 'Drama', slug: 'drama', label: 'Dráma' },
  { imdb: 'Family', slug: 'csaladi', label: 'Családi' },
  { imdb: 'Fantasy', slug: 'fantasy', label: 'Fantasy' },
  { imdb: 'Film-Noir', slug: 'film-noir', label: 'Film noir' },
  { imdb: 'History', slug: 'tortenelmi', label: 'Történelmi' },
  { imdb: 'Horror', slug: 'horror', label: 'Horror' },
  { imdb: 'Music', slug: 'zene', label: 'Zenei' },
  { imdb: 'Musical', slug: 'musical', label: 'Musical' },
  { imdb: 'Mystery', slug: 'rejtely', label: 'Rejtély' },
  { imdb: 'Romance', slug: 'romantikus', label: 'Romantikus' },
  { imdb: 'Sci-Fi', slug: 'sci-fi', label: 'Sci-fi' },
  { imdb: 'Sport', slug: 'sport', label: 'Sport' },
  { imdb: 'Thriller', slug: 'thriller', label: 'Thriller' },
  { imdb: 'War', slug: 'haborus', label: 'Háborús' },
  { imdb: 'Western', slug: 'western', label: 'Western' },
] as const

export const COUNTRIES = [
  { code: 'hu', label: 'Magyar', wikidata: ['Q28'] },
  { code: 'us', label: 'Amerikai', wikidata: ['Q30'] },
  { code: 'gb', label: 'Brit', wikidata: ['Q145'] },
  { code: 'fr', label: 'Francia', wikidata: ['Q142'] },
  { code: 'de', label: 'Német', wikidata: ['Q183'] },
  { code: 'it', label: 'Olasz', wikidata: ['Q38'] },
  { code: 'es', label: 'Spanyol', wikidata: ['Q29'] },
  { code: 'jp', label: 'Japán', wikidata: ['Q17'] },
  { code: 'kr', label: 'Dél-koreai', wikidata: ['Q884'] },
  { code: 'in', label: 'Indiai', wikidata: ['Q668'] },
  { code: 'cn', label: 'Kínai', wikidata: ['Q148'] },
  { code: 'se', label: 'Svéd', wikidata: ['Q34'] },
  { code: 'dk', label: 'Dán', wikidata: ['Q35'] },
  { code: 'pl', label: 'Lengyel', wikidata: ['Q36'] },
  { code: 'ca', label: 'Kanadai', wikidata: ['Q16'] },
  { code: 'ru', label: 'Orosz és szovjet', wikidata: ['Q159', 'Q15180'] },
] as const

export const FLAG = { tv: 1, wikiHu: 2, wikiEn: 4 } as const
