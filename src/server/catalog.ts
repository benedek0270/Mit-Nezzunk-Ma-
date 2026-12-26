import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { brotliDecompress } from 'node:zlib'

import { COUNTRIES, FLAG, GENRES } from '../lib/catalog-schema.ts'
import type { FilmFacts, Filters } from '../lib/film.ts'

/**
 * The film catalogue: a read-only, columnar snapshot built by scripts/build-catalog.mjs.
 *
 * Layout of each decompressed file, little endian, n = number of films:
 *   u32 n, u32 built-at (unix seconds)
 *   u32[n] IMDb number, votes, genre bits
 *   u16[n] year (0 = unknown), runtime (0 = unknown), country bits
 *   u8[n]  rating x10 (0 = unrated), flags
 *   n text lines: title, original, hungarian, huwiki, enwiki, directors, cast (tab separated)
 *
 * Films are sorted by votes, descending. "core" holds everything with 1000+ votes and
 * is all most searches need; "rest" is only decompressed when a filter reaches below that.
 */
interface Shard {
  n: number
  id: Uint32Array
  votes: Uint32Array
  genres: Uint32Array
  year: Uint16Array
  runtime: Uint16Array
  countries: Uint16Array
  rating: Uint8Array
  flags: Uint8Array
  text: Buffer
  lineStart: Uint32Array
}

export const CORE_MIN_VOTES = 1000
const unbrotli = promisify(brotliDecompress)

function dataFile(name: string): string {
  const starts = [process.cwd(), import.meta.dirname]
  for (const start of starts) {
    for (let dir = start; ; dir = dirname(dir)) {
      const candidate = join(dir, 'data', name)
      if (existsSync(candidate)) return candidate
      if (dir === dirname(dir)) break
    }
  }
  throw new Error(`Catalogue file not found: ${name}`)
}

async function loadShard(name: string): Promise<Shard> {
  const raw = await unbrotli(await readFile(dataFile(name)))
  // Copy into a fresh buffer so the typed array offsets are aligned.
  const bytes = new Uint8Array(raw).buffer
  const n = new DataView(bytes).getUint32(0, true)
  let at = 8
  const u32 = () => new Uint32Array(bytes, (at += n * 4) - n * 4, n)
  const u16 = () => new Uint16Array(bytes, (at += n * 2) - n * 2, n)
  const u8 = () => new Uint8Array(bytes, (at += n) - n, n)
  const columns = {
    id: u32(),
    votes: u32(),
    genres: u32(),
    year: u16(),
    runtime: u16(),
    countries: u16(),
    rating: u8(),
    flags: u8(),
  }
  const text = Buffer.from(bytes, at)
  const lineStart = new Uint32Array(n + 1)
  for (let i = 1, pos = 0; i <= n; i++) {
    pos = text.indexOf(10, pos) + 1
    lineStart[i] = pos
  }
  return { n, ...columns, text, lineStart }
}

const shards = new Map<string, Promise<Shard>>()
function shard(name: string): Promise<Shard> {
  let loading = shards.get(name)
  if (!loading) {
    loading = loadShard(name)
    loading.catch(() => shards.delete(name))
    shards.set(name, loading)
  }
  return loading
}
const core = () => shard('catalog-core.bin.br')
const rest = () => shard('catalog-rest.bin.br')

export interface FilmRecord extends FilmFacts {
  wikiHu: string
  wikiEn: string
}

function read(s: Shard, i: number): FilmRecord {
  const [title, original, hungarian, wikiHu, wikiEn, directors, cast] = s.text
    .toString('utf8', s.lineStart[i], s.lineStart[i + 1] - 1)
    .split('\t')
  return {
    id: `tt${String(s.id[i]).padStart(7, '0')}`,
    title: hungarian || title,
    // The first other-language title worth showing under the main one.
    altTitle: hungarian ? original || title : original,
    year: s.year[i],
    runtime: s.runtime[i],
    rating: s.rating[i] / 10,
    votes: s.votes[i],
    tv: (s.flags[i] & FLAG.tv) !== 0,
    genres: GENRES.filter((_, bit) => s.genres[i] & (1 << bit)).map(
      (g) => g.label,
    ),
    countries: COUNTRIES.filter((_, bit) => s.countries[i] & (1 << bit)).map(
      (c) => c.label,
    ),
    directors,
    cast,
    hasArticle: Boolean(wikiHu || wikiEn),
    wikiHu,
    wikiEn,
  }
}

const mask = (
  items: ReadonlyArray<{ slug?: string; code?: string }>,
  picked: string[],
) =>
  items.reduce(
    (bits, item, bit) =>
      picked.includes((item.slug ?? item.code)!) ? bits | (1 << bit) : bits,
    0,
  )

function matcher(f: Filters) {
  const include = mask(GENRES, f.genres)
  const exclude = mask(GENRES, f.excludedGenres)
  const country = mask(COUNTRIES, f.countries)
  const wiki = FLAG.wikiHu | FLAG.wikiEn
  const minRating = Math.round(f.minRating * 10)
  return (s: Shard, i: number) => {
    const v = s.votes[i]
    if (v < f.minVotes || (f.maxVotes && v > f.maxVotes)) return false
    const g = s.genres[i]
    if (g & exclude) return false
    if (
      include &&
      (f.matchAllGenres ? (g & include) !== include : !(g & include))
    )
      return false
    if (country && !(s.countries[i] & country)) return false
    if (s.rating[i] < minRating) return false
    const flags = s.flags[i]
    if (!f.includeTv && flags & FLAG.tv) return false
    if (f.describedOnly && !(flags & wiki)) return false
    if (f.years.length) {
      const y = s.year[i]
      if (!f.years.some(([from, to]) => y >= from && y <= to)) return false
    }
    if (f.minRuntime || f.maxRuntime) {
      const r = s.runtime[i]
      if (!r || r < f.minRuntime || (f.maxRuntime && r > f.maxRuntime))
        return false
    }
    return true
  }
}

/** Counts the matching films and draws one of them, each with equal chance. */
export async function draw(filters: Filters, skip: string[] = []) {
  const pools = [await core()]
  if (filters.minVotes < CORE_MIN_VOTES) pools.push(await rest())
  const matches = matcher(filters)
  const skipped = new Set(skip.map((id) => Number(id.slice(2))))
  let total = 0
  const fresh: number[] = []
  pools.forEach((s, p) => {
    for (let i = 0; i < s.n; i++) {
      if (!matches(s, i)) continue
      total++
      // Shard number goes in the lowest bit.
      if (!skipped.has(s.id[i])) fresh.push(i * 2 + p)
    }
  })
  const pick = () => {
    if (!fresh.length) return null
    const chosen = fresh[Math.floor(Math.random() * fresh.length)]
    return read(pools[chosen % 2], chosen >> 1)
  }
  return { total, available: fresh.length, pick }
}

export async function findFilm(id: string): Promise<FilmRecord | null> {
  const number = Number(id.slice(2))
  for (const load of [core, rest]) {
    const s = await load()
    const i = s.id.indexOf(number)
    if (i !== -1) return read(s, i)
  }
  return null
}
