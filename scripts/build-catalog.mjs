/* global process, URL, console, fetch, URLSearchParams, AbortSignal, setTimeout, Buffer */
/**
 * Rebuilds data/catalog-core.bin.br and data/catalog-rest.bin.br.
 *
 *   npm run catalog            (cached downloads are reused)
 *   CATALOG_CACHE=/some/dir npm run catalog
 *
 * Sources: IMDb non-commercial datasets (titles, votes, people, Hungarian titles)
 * and Wikidata (country of origin, matching Wikipedia article).
 * Needs `curl`, `zcat` and `awk` on the PATH. The binary layout is documented in
 * src/server/catalog.ts, which reads it.
 */
import { spawn } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import { COUNTRIES, FLAG, GENRES } from '../src/lib/catalog-schema.ts'

const CACHE = process.env.CATALOG_CACHE ?? join(tmpdir(), 'imdb')
const OUT = new URL('../data/', import.meta.url).pathname
const CORE_VOTES = 1000 // films in the small, always-loaded file
const PEOPLE_VOTES = 100 // director and cast are stored from this many votes
const THIS_YEAR = new Date().getFullYear()
mkdirSync(join(CACHE, 'wd'), { recursive: true })
mkdirSync(OUT, { recursive: true })

const started = Date.now()
const log = (...a) =>
  console.log(`[${((Date.now() - started) / 1000).toFixed(1)}s]`, ...a)

const run = (cmd, args) =>
  new Promise((ok, fail) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'inherit', 'inherit'] })
    p.on('error', fail)
    p.on('close', (code) =>
      code === 0 ? ok() : fail(new Error(`${cmd} exited with ${code}`)),
    )
  })

async function lines(shell, onLine, env = {}) {
  const p = spawn('bash', ['-o', 'pipefail', '-c', shell], {
    stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, LC_ALL: 'C', ...env },
  })
  const closed = new Promise((ok) => p.on('close', ok))
  for await (const line of createInterface({
    input: p.stdout,
    crlfDelay: Infinity,
  }))
    onLine(line)
  const code = await closed
  if (code !== 0) throw new Error(`Command failed (${code}): ${shell}`)
}

const dataset = (name) => join(CACHE, `${name}.tsv.gz`)
async function download(name) {
  const file = dataset(name)
  if (existsSync(file) && statSync(file).size > 1e6) return
  await run('curl', [
    '-fsS',
    '--retry',
    '3',
    '-o',
    `${file}.part`,
    `https://datasets.imdbws.com/${name}.tsv.gz`,
  ])
  renameSync(`${file}.part`, file)
}

/** Wikidata cuts long answers off with a Java stack trace, so validate every line. */
async function sparql(name, query, minRows) {
  const file = join(CACHE, 'wd', `${name}.ok.tsv`)
  if (!existsSync(file)) {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch('https://query.wikidata.org/sparql', {
          method: 'POST',
          headers: {
            Accept: 'text/tab-separated-values',
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'FilmCatalogBuilder/1.0',
          },
          body: new URLSearchParams({ query }),
          signal: AbortSignal.timeout(65_000),
        })
        const text = await res.text()
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const rows = text.trimEnd().split('\n').slice(1)
        if (rows.length && rows.some((r) => !r.startsWith('"')))
          throw new Error('truncated answer')
        if (rows.length < minRows) throw new Error(`only ${rows.length} rows`)
        writeFileSync(file, rows.join('\n'))
        break
      } catch (error) {
        log(`wikidata ${name}, attempt ${attempt}: ${error.message}`)
        if (attempt === 4) throw error
        await new Promise((r) => setTimeout(r, 4000 * attempt))
      }
    }
  }
  return readFileSync(file, 'utf8').split('\n').filter(Boolean)
}

async function pool(tasks, size) {
  const queue = [...tasks]
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let t; (t = queue.shift());) await t()
    }),
  )
}

const unquote = (s) => s.replace(/^"|"(@[\w-]+)?$/g, '').replace(/\\(.)/g, '$1')
const num = (tt) => Number(tt.slice(2))
const clean = (s) => (s === '\\N' ? '' : s.replace(/[\t\r\n]+/g, ' ').trim())

// ---------------------------------------------------------------- Wikidata
const wiki = new Map() // imdb number -> { hu?, en? }
const countries = new Map() // imdb number -> bitmask

async function loadWikidata() {
  const SLICE = 100_000
  const tasks = []
  COUNTRIES.forEach(({ code, wikidata }, bit) => {
    for (const q of wikidata) {
      tasks.push(async () => {
        const rows = await sparql(
          `country-${code}-${q}`,
          `SELECT ?i WHERE { ?x wdt:P495 wd:${q}; wdt:P345 ?i. FILTER(STRSTARTS(?i,"tt")) }`,
          100,
        )
        for (const r of rows) {
          const id = num(unquote(r))
          countries.set(id, (countries.get(id) ?? 0) | (1 << bit))
        }
      })
    }
  })
  const article = (lang, name, body, min) => async () => {
    for (const r of await sparql(name, body, min)) {
      const [i, t] = r.split('\t')
      const id = num(unquote(i))
      wiki.set(id, { ...wiki.get(id), [lang]: unquote(t) })
    }
  }
  tasks.push(
    article(
      'hu',
      'article-hu',
      'SELECT ?i ?t WHERE { ?a schema:isPartOf <https://hu.wikipedia.org/>; schema:about ?x; schema:name ?t. ?x wdt:P345 ?i. FILTER(STRSTARTS(?i,"tt")) }',
      5000,
    ),
  )
  const total = Number(await sparqlCount())
  for (let n = 0; n * SLICE < total; n++) {
    tasks.push(
      article(
        'en',
        `article-en-${n}`,
        `SELECT ?i ?t WHERE { hint:Query hint:optimizer "None" . SERVICE bd:slice { ?x wdt:P345 ?i . bd:serviceParam bd:slice.offset ${n * SLICE} . bd:serviceParam bd:slice.limit ${SLICE} . } FILTER(STRSTARTS(?i,"tt")) ?a schema:about ?x . ?a schema:isPartOf <https://en.wikipedia.org/> . ?a schema:name ?t . }`,
        0,
      ),
    )
  }
  await pool(tasks, 4)
  log('wikidata: articles', wiki.size, 'countries', countries.size)
}

async function sparqlCount() {
  const res = await fetch(
    'https://query.wikidata.org/sparql?' +
      new URLSearchParams({
        query: 'SELECT (COUNT(*) AS ?c) WHERE { ?x wdt:P345 ?i }',
      }),
    {
      headers: {
        Accept: 'application/sparql-results+json',
        'User-Agent': 'FilmCatalogBuilder/1.0',
      },
    },
  )
  if (!res.ok) throw new Error(`Wikidata count: HTTP ${res.status}`)
  return (await res.json()).results.bindings[0].c.value
}

// -------------------------------------------------------------------- IMDb
const films = new Map()
const huTitles = new Map()
const people = new Map() // imdb number -> { d: [nconst], c: [nconst] }
const names = new Map()

async function loadFilms() {
  const ratings = new Map()
  await lines(`zcat '${dataset('title.ratings')}'`, (l) => {
    const [id, rating, votes] = l.split('\t')
    if (id !== 'tconst')
      ratings.set(num(id), [Math.round(Number(rating) * 10), Number(votes)])
  })
  const genreBit = new Map(GENRES.map((g, i) => [g.imdb, 1 << i]))
  await lines(
    `zcat '${dataset('title.basics')}' | awk -F'\\t' '($2=="movie"||$2=="tvMovie") && $5=="0"'`,
    (l) => {
      const [tt, type, title, original, , year, , runtime, genres] =
        l.split('\t')
      if (genres.includes('Adult')) return
      const y = year === '\\N' ? 0 : Number(year)
      const id = num(tt)
      const [rating, votes] = ratings.get(id) ?? [0, 0]
      // Announced titles nobody could have seen yet are not useful suggestions.
      if (y > THIS_YEAR || (!votes && y >= THIS_YEAR) || (!votes && !y)) return
      let mask = 0
      for (const g of genres.split(',')) mask |= genreBit.get(g) ?? 0
      films.set(id, {
        id,
        rating,
        votes,
        year: y,
        mask,
        runtime: runtime === '\\N' ? 0 : Math.min(65535, Number(runtime)),
        tv: type === 'tvMovie',
        title: clean(title),
        original: clean(original),
      })
    },
  )
  log('films', films.size)
}

async function loadHungarianTitles() {
  await lines(
    `zcat '${dataset('title.akas')}' | awk -F'\\t' '$4=="HU" && $7=="\\\\N" && ($6=="imdbDisplay" || $6=="\\\\N")'`,
    (l) => {
      const [tt, , title, , , type] = l.split('\t')
      const id = num(tt)
      if (type === 'imdbDisplay' || !huTitles.has(id))
        huTitles.set(id, clean(title))
    },
  )
  log('hungarian titles', huTitles.size)
}

async function loadPeople() {
  const wanted = `awk -F'\\t' 'NR==FNR{if($3>=${PEOPLE_VOTES})w[$1]=1;next} ($1 in w)`
  const ratings = `<(zcat '${dataset('title.ratings')}')`
  const get = (tt) => {
    const id = num(tt)
    let p = people.get(id)
    if (!p) people.set(id, (p = { d: [], c: [] }))
    return p
  }
  await Promise.all([
    lines(
      `${wanted}{print $1"\\t"$2}' ${ratings} <(zcat '${dataset('title.crew')}')`,
      (l) => {
        const [tt, directors] = l.split('\t')
        if (tt !== 'tconst' && directors !== '\\N')
          get(tt).d = directors.split(',').slice(0, 2)
      },
    ),
    lines(
      `${wanted} && ($4=="actor"||$4=="actress") && n[$1]++<3{print $1"\\t"$3}' ${ratings} <(zcat '${dataset('title.principals')}')`,
      (l) => {
        const [tt, person] = l.split('\t')
        get(tt).c.push(person)
      },
    ),
    lines(`zcat '${dataset('name.basics')}' | cut -f1,2`, (l) => {
      const tab = l.indexOf('\t')
      names.set(Number(l.slice(2, tab)), l.slice(tab + 1))
    }),
  ])
  log('people for', people.size, 'films,', names.size, 'names')
}

// ------------------------------------------------------------------- Output
function encode(list) {
  const n = list.length
  const u32 = [new Uint32Array(n), new Uint32Array(n), new Uint32Array(n)]
  const u16 = [new Uint16Array(n), new Uint16Array(n), new Uint16Array(n)]
  const u8 = [new Uint8Array(n), new Uint8Array(n)]
  const text = []
  const who = (ids) =>
    ids
      .map((nm) => names.get(num(nm)))
      .filter(Boolean)
      .join(', ')
  list.forEach((f, i) => {
    const w = wiki.get(f.id) ?? {}
    const hu =
      huTitles.get(f.id) ?? (w.hu ? w.hu.replace(/ \([^)]*\)$/, '') : '')
    const p = people.get(f.id) ?? { d: [], c: [] }
    u32[0][i] = f.id
    u32[1][i] = f.votes
    u32[2][i] = f.mask
    u16[0][i] = f.year
    u16[1][i] = f.runtime
    u16[2][i] = countries.get(f.id) ?? 0
    u8[0][i] = f.rating
    u8[1][i] =
      (f.tv ? FLAG.tv : 0) | (w.hu ? FLAG.wikiHu : 0) | (w.en ? FLAG.wikiEn : 0)
    text.push(
      [
        f.title,
        f.original === f.title ? '' : f.original,
        hu === f.title ? '' : hu,
        w.hu ?? '',
        w.en ?? '',
        who(p.d),
        who(p.c),
      ].join('\t'),
    )
  })
  const header = Buffer.alloc(8)
  header.writeUInt32LE(n, 0)
  header.writeUInt32LE(Math.floor(Date.now() / 1000), 4)
  const cols = [...u32, ...u16, ...u8].map((a) => Buffer.from(a.buffer))
  return Buffer.concat([header, ...cols, Buffer.from(text.join('\n') + '\n')])
}

function write(name, list) {
  const raw = encode(list)
  const packed = brotliCompressSync(raw, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 9,
      [constants.BROTLI_PARAM_LGWIN]: 24,
    },
  })
  writeFileSync(join(OUT, name), packed)
  log(
    name,
    list.length,
    'films',
    (raw.length / 1e6).toFixed(1),
    '->',
    (packed.length / 1e6).toFixed(1),
    'MB',
  )
}

await Promise.all(
  [
    'title.basics',
    'title.ratings',
    'title.akas',
    'title.crew',
    'title.principals',
    'name.basics',
  ].map(download),
)
log('downloads ready')
await Promise.all([
  loadWikidata(),
  loadFilms(),
  loadHungarianTitles(),
  loadPeople(),
])
const sorted = [...films.values()].sort(
  (a, b) => b.votes - a.votes || a.id - b.id,
)
const split = sorted.findIndex((f) => f.votes < CORE_VOTES)
write('catalog-core.bin.br', sorted.slice(0, split))
write('catalog-rest.bin.br', sorted.slice(split))
