import type { Filters } from './film'

export const PRESETS: Array<{ label: string; filters: Partial<Filters> }> = [
  {
    label: 'Rejtett gyöngyszem',
    filters: { minRating: 7.5, minVotes: 1000, maxVotes: 10_000 },
  },
  {
    label: 'Mindenki látta, csak te nem',
    filters: { minVotes: 500_000, minRating: 7.5 },
  },
  { label: 'Magyar film', filters: { countries: ['hu'], minVotes: 1000 } },
  {
    label: 'Retró horror',
    filters: { genres: ['horror'], years: [[1970, 1989]], minRating: 6 },
  },
  {
    label: 'Rövid vígjáték',
    filters: { genres: ['vigjatek'], maxRuntime: 95, minRating: 6.5 },
  },
  {
    label: 'Friss sci-fi',
    filters: { genres: ['sci-fi'], years: [[2015, 2029]], minRating: 6.5 },
  },
]

/** Flicker across the board while a film is being drawn. */
export const REEL = [
  'Casablanca',
  'Szárnyas fejvadász',
  'Macskafogó',
  'Alien',
  'A tanú',
  'Psycho',
  'Amélie csodálatos élete',
  'Ragyogás',
  'Volt egyszer egy Vadnyugat',
  'Mátrix',
  'Sátántangó',
  'Vissza a jövőbe',
]
