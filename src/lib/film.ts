import { z } from 'zod'

import { COUNTRIES, GENRES } from './catalog-schema.ts'

const FIRST_YEAR = 1890
const LAST_YEAR = 2100
const year = z.number().int().min(FIRST_YEAR).max(LAST_YEAR)
const genre = z.enum(GENRES.map((g) => g.slug))
const country = z.enum(COUNTRIES.map((c) => c.code))

export const filtersSchema = z.object({
  /** Inclusive ranges; a film matches when it falls in any of them. Empty = any year. */
  years: z.array(z.tuple([year, year])).max(20),
  genres: z.array(genre).max(GENRES.length),
  excludedGenres: z.array(genre).max(GENRES.length),
  matchAllGenres: z.boolean(),
  countries: z.array(country).max(COUNTRIES.length),
  minVotes: z.number().int().min(0),
  /** 0 = no upper limit, here and for maxRuntime. */
  maxVotes: z.number().int().min(0),
  minRating: z.number().min(0).max(10),
  minRuntime: z.number().int().min(0),
  maxRuntime: z.number().int().min(0),
  includeTv: z.boolean(),
  describedOnly: z.boolean(),
})
export type Filters = z.infer<typeof filtersSchema>

export const DEFAULT_FILTERS: Filters = {
  years: [],
  genres: [],
  excludedGenres: [],
  matchAllGenres: false,
  countries: [],
  minVotes: 1000,
  maxVotes: 0,
  minRating: 0,
  minRuntime: 0,
  maxRuntime: 0,
  includeTv: false,
  describedOnly: true,
}

export const filmIdSchema = z.string().regex(/^tt\d{7,10}$/)

export interface FilmFacts {
  id: string
  title: string
  altTitle: string
  year: number
  runtime: number
  rating: number
  votes: number
  tv: boolean
  genres: string[]
  countries: string[]
  directors: string
  cast: string
  hasArticle: boolean
}

export interface FilmStory {
  text: string
  /** "summary": written in Hungarian from the article. "hu" / "en": the article's own words. */
  kind: 'summary' | 'hu' | 'en' | 'none'
  sourceUrl: string
  poster: string
}

export interface DrawResult {
  total: number
  /** Matching films left after skipping the ones marked as seen or already drawn. */
  available: number
  film: FilmFacts | null
}

export interface FilmResult {
  film: FilmFacts
  story: FilmStory
  /** False when a source failed on the way, so asking again may give more. */
  complete: boolean
}
