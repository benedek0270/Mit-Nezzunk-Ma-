import { useId, type ReactNode } from 'react'
import { XIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { COUNTRIES, GENRES } from '@/lib/catalog-schema'
import type { Filters } from '@/lib/film'
import { cn } from '@/lib/utils'

const OPEN_FROM = 1890
const OPEN_TO = 2100
const DECADES = [
  2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940, 1930, 1920,
]
const VOTES = [
  { value: 0, label: 'Mindegy' },
  { value: 100, label: '100+' },
  { value: 1000, label: '1000+' },
  { value: 10_000, label: '10 ezer+' },
  { value: 100_000, label: '100 ezer+' },
]
const RATINGS = [0, 5, 6, 7, 8]
const RUNTIMES = [
  { min: 0, max: 0, label: 'Mindegy' },
  { min: 0, max: 90, label: '90 percig' },
  { min: 90, max: 120, label: '90–120 perc' },
  { min: 120, max: 0, label: '2 óra felett' },
]

const isDecade = ([from, to]: [number, number]) =>
  from % 10 === 0 && to === from + 9

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}

type ChipState = 'off' | 'on' | 'excluded'

function Chip({
  state,
  className,
  ...props
}: React.ComponentProps<'button'> & { state: ChipState }) {
  return (
    <button
      type="button"
      aria-pressed={state !== 'off'}
      className={cn(
        'min-h-9 rounded-sm border px-2.5 py-1 text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none',
        state === 'off' && 'border-input bg-card hover:border-foreground',
        state === 'on' && 'border-foreground bg-foreground text-background',
        state === 'excluded' &&
          'border-primary bg-card text-primary line-through decoration-2',
        className,
      )}
      {...props}
    />
  )
}

function Group({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  const id = useId()
  return (
    <section role="group" aria-labelledby={id} className="space-y-2.5">
      <h3 id={id} className="font-semibold">
        {title}
      </h3>
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </section>
  )
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="flex min-h-9 items-center justify-between gap-4">
      <Label htmlFor={id} className="leading-snug font-normal">
        {label}
      </Label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  )
}

export function FilterPanel({
  filters,
  onChange,
  onReset,
}: {
  filters: Filters
  onChange: (filters: Filters) => void
  onReset: () => void
}) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const custom = filters.years.find((range) => !isDecade(range))
  const decades = filters.years.filter(isDecade)

  const commitYears = (part: 'from' | 'to', text: string) => {
    const typed = Number(text)
    const valid = text.trim() !== '' && typed >= OPEN_FROM && typed <= OPEN_TO
    let from = custom?.[0] ?? OPEN_FROM
    let to = custom?.[1] ?? OPEN_TO
    if (part === 'from') from = valid ? typed : OPEN_FROM
    else to = valid ? typed : OPEN_TO
    if (from > to) [from, to] = [to, from]
    const open = from === OPEN_FROM && to === OPEN_TO
    if (open && !custom) return
    set({ years: open ? [] : [[from, to]] })
  }

  const yearInput = (part: 'from' | 'to', label: string, example: string) => {
    const value = custom?.[part === 'from' ? 0 : 1]
    const shown =
      value === undefined || value === OPEN_FROM || value === OPEN_TO
        ? ''
        : String(value)
    return (
      <Input
        key={shown}
        aria-label={label}
        inputMode="numeric"
        maxLength={4}
        placeholder={example}
        defaultValue={shown}
        className="w-20 bg-card"
        onBlur={(event) => {
          if (event.target.value !== shown)
            commitYears(part, event.target.value)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
    )
  }

  const cycleGenre = (slug: Filters['genres'][number]) => {
    const on = filters.genres.includes(slug)
    const excluded = filters.excludedGenres.includes(slug)
    set({
      genres:
        on || excluded
          ? filters.genres.filter((g) => g !== slug)
          : [...filters.genres, slug],
      excludedGenres: on
        ? [...filters.excludedGenres, slug]
        : filters.excludedGenres.filter((g) => g !== slug),
    })
  }

  return (
    <div className="space-y-7">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-3xl font-extrabold">Szűrők</h2>
        <Button variant="ghost" size="sm" onClick={onReset}>
          Alaphelyzet
        </Button>
      </div>

      <Group title="Mikori legyen?">
        {DECADES.map((decade) => {
          const on = decades.some(([from]) => from === decade)
          return (
            <Chip
              key={decade}
              state={on ? 'on' : 'off'}
              onClick={() =>
                set({
                  years: on
                    ? decades.filter(([from]) => from !== decade)
                    : [...decades, [decade, decade + 9]],
                })
              }
            >
              {decade}-{[20, 30, 60, 80].includes(decade % 100) ? 'as' : 'es'}
            </Chip>
          )
        })}
        <div className="flex w-full items-center gap-2 pt-1 text-sm">
          <span>vagy</span>
          {yearInput('from', 'Kezdő év', '1970')}
          <span aria-hidden>–</span>
          {yearInput('to', 'Záró év', '2000')}
          <span>között</span>
        </div>
      </Group>

      <Group
        title="Műfaj"
        hint="Egy kattintás: ilyet kérek. Még egy: ilyet semmiképp."
      >
        {GENRES.map(({ slug, label }) => {
          const state: ChipState = filters.genres.includes(slug)
            ? 'on'
            : filters.excludedGenres.includes(slug)
              ? 'excluded'
              : 'off'
          return (
            <Chip
              key={slug}
              state={state}
              aria-label={state === 'excluded' ? `${label}, kizárva` : label}
              onClick={() => cycleGenre(slug)}
            >
              {label}
            </Chip>
          )
        })}
        {filters.genres.length > 1 && (
          <div className="w-full">
            <Toggle
              label="Mindegyik műfaj egyszerre legyen igaz rá"
              checked={filters.matchAllGenres}
              onChange={(matchAllGenres) => set({ matchAllGenres })}
            />
          </div>
        )}
      </Group>

      <Group title="Hány értékelése legyen az IMDb-n?">
        {VOTES.map(({ value, label }) => (
          <Chip
            key={value}
            state={filters.minVotes === value ? 'on' : 'off'}
            onClick={() => set({ minVotes: value, maxVotes: 0 })}
          >
            {label}
          </Chip>
        ))}
        {!VOTES.some(({ value }) => value === filters.minVotes) && (
          <Chip state="on" onClick={() => set({ minVotes: 1000 })}>
            {filters.minVotes.toLocaleString('hu-HU')}+
          </Chip>
        )}
        {filters.maxVotes > 0 && (
          <Chip
            state="on"
            className="inline-flex items-center gap-1"
            aria-label="Felső határ törlése"
            onClick={() => set({ maxVotes: 0 })}
          >
            legfeljebb {filters.maxVotes.toLocaleString('hu-HU')}
            <XIcon className="size-3.5" />
          </Chip>
        )}
      </Group>

      <Group title="Legalább ennyi pont (IMDb)">
        {[...new Set([...RATINGS, filters.minRating])]
          .sort((a, b) => a - b)
          .map((value) => (
            <Chip
              key={value}
              state={filters.minRating === value ? 'on' : 'off'}
              onClick={() => set({ minRating: value })}
            >
              {value ? `${value.toLocaleString('hu-HU')}+` : 'Mindegy'}
            </Chip>
          ))}
      </Group>

      <Group title="Hossz">
        {RUNTIMES.map(({ min, max, label }) => (
          <Chip
            key={label}
            state={
              filters.minRuntime === min && filters.maxRuntime === max
                ? 'on'
                : 'off'
            }
            onClick={() => set({ minRuntime: min, maxRuntime: max })}
          >
            {label}
          </Chip>
        ))}
        {!RUNTIMES.some(
          ({ min, max }) =>
            filters.minRuntime === min && filters.maxRuntime === max,
        ) && (
          <Chip
            state="on"
            onClick={() => set({ minRuntime: 0, maxRuntime: 0 })}
          >
            {filters.maxRuntime} percig
          </Chip>
        )}
      </Group>

      <Group title="Melyik ország filmje?">
        {COUNTRIES.map(({ code, label }) => (
          <Chip
            key={code}
            state={filters.countries.includes(code) ? 'on' : 'off'}
            onClick={() => set({ countries: toggle(filters.countries, code) })}
          >
            {label}
          </Chip>
        ))}
      </Group>

      <div className="space-y-1">
        <Toggle
          label="Csak olyan film, amihez van leírás"
          checked={filters.describedOnly}
          onChange={(describedOnly) => set({ describedOnly })}
        />
        <Toggle
          label="Tévéfilmek is jöhetnek"
          checked={filters.includeTv}
          onChange={(includeTv) => set({ includeTv })}
        />
      </div>
    </div>
  )
}
