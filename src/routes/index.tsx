import { useCallback, useEffect, useRef, useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { DicesIcon } from 'lucide-react'
import { toast } from 'sonner'

import { FilmDetails } from '@/components/film-details'
import { FilterPanel } from '@/components/filter-panel'
import { listSchema, MyLists, type FilmList } from '@/components/my-lists'
import { Button } from '@/components/ui/button'
import {
  DEFAULT_FILTERS,
  filmIdSchema,
  filtersSchema,
  type DrawResult,
  type FilmFacts,
  type FilmResult,
  type Filters,
} from '@/lib/film'
import { PRESETS, REEL } from '@/lib/presets'
import { useStored } from '@/lib/use-stored'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { film?: string } => {
    const film = filmIdSchema.safeParse(search.film)
    return film.success ? { film: film.data } : {}
  },
  component: Home,
})

const EMPTY_LIST: FilmList = []
/** Long enough for the board to flicker, short enough not to get in the way. */
const ROLL_MS = 900

interface Entry {
  facts?: FilmFacts
  result?: FilmResult
  error?: 'missing' | 'failed'
}

async function requestDraw(
  filters: Filters,
  skip: string[],
  countOnly = false,
  signal?: AbortSignal,
): Promise<DrawResult> {
  const res = await fetch('/api/random', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filters, skip: skip.slice(-5000), countOnly }),
    signal,
  })
  if (!res.ok) throw new Error(`Draw failed: ${res.status}`)
  return (await res.json()) as DrawResult
}

function Home() {
  const { film: filmId } = Route.useSearch()
  const navigate = Route.useNavigate()
  const [filters, setFilters] = useStored(
    'szurok',
    filtersSchema,
    DEFAULT_FILTERS,
  )
  const [saved, setSaved] = useStored('megneznem', listSchema, EMPTY_LIST)
  const [seen, setSeen] = useStored('lattam', listSchema, EMPTY_LIST)
  const [entries, setEntries] = useState<Record<string, Entry>>({})
  const [total, setTotal] = useState<number | null>(null)
  const [rolling, setRolling] = useState(false)
  const [reel, setReel] = useState(0)
  const drawn = useRef<string[]>([])
  const stage = useRef<HTMLDivElement>(null)

  const patchEntry = useCallback((id: string, patch: Entry) => {
    setEntries((all) => ({ ...all, [id]: { ...all[id], ...patch } }))
  }, [])

  // Live count of the films the current filters allow.
  useEffect(() => {
    const abort = new AbortController()
    const timer = setTimeout(() => {
      requestDraw(filters, [], true, abort.signal)
        .then((answer) => setTotal(answer.total))
        .catch(() => {
          if (!abort.signal.aborted) setTotal(null)
        })
    }, 200)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [filters])

  // Description and poster of the film in the address bar.
  const entry = filmId ? entries[filmId] : undefined
  const needsLoading = Boolean(filmId && !entry?.result && !entry?.error)
  useEffect(() => {
    if (!filmId || !needsLoading) return
    const abort = new AbortController()
    fetch(`/api/film/${filmId}`, { signal: abort.signal })
      .then(async (res) => {
        if (res.status === 404) return patchEntry(filmId, { error: 'missing' })
        if (!res.ok) throw new Error(`Film failed: ${res.status}`)
        const result = (await res.json()) as FilmResult
        patchEntry(filmId, { facts: result.film, result })
      })
      .catch(() => {
        if (!abort.signal.aborted) patchEntry(filmId, { error: 'failed' })
      })
    return () => abort.abort()
  }, [filmId, needsLoading, patchEntry])

  useEffect(() => {
    if (!rolling) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setReel((n) => n + 1), 90)
    return () => clearInterval(timer)
  }, [rolling])

  const showStage = () =>
    stage.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })

  const roll = async (using: Filters) => {
    if (rolling) return
    setRolling(true)
    showStage()
    try {
      const seenIds = seen.map((film) => film.id)
      const attempt = async () => {
        const answer = await requestDraw(using, [...drawn.current, ...seenIds])
        if (answer.film || !answer.total || !drawn.current.length) return answer
        // Everything has come up once already: start a new round.
        drawn.current = []
        return requestDraw(using, seenIds)
      }
      const [answer] = await Promise.all([
        attempt(),
        new Promise((resolve) => setTimeout(resolve, ROLL_MS)),
      ])
      setTotal(answer.total)
      if (answer.film) {
        const film = answer.film
        drawn.current.push(film.id)
        patchEntry(film.id, { facts: film })
        await navigate({ search: { film: film.id }, resetScroll: false })
      } else if (answer.total) {
        toast.info('Ezekből már mindet láttad. Lazíts egy kicsit a szűrőkön!')
      } else {
        toast.info('Ilyen film nincs. Vegyél ki egy-két szűrőt!')
      }
    } catch {
      toast.error('A sorsolás most nem sikerült. Próbáld újra!')
    } finally {
      setRolling(false)
    }
  }

  const applyPreset = (preset: Partial<Filters>) => {
    const next = { ...DEFAULT_FILTERS, ...preset }
    setFilters(next)
    void roll(next)
  }

  const facts = entry?.facts
  const toggleIn = (setList: typeof setSaved, { id, title, year }: FilmFacts) =>
    setList((list) =>
      list.some((film) => film.id === id)
        ? list.filter((film) => film.id !== id)
        : [{ id, title, year }, ...list],
    )
  const removeFrom = (setList: typeof setSaved) => (id: string) =>
    setList((list) => list.filter((film) => film.id !== id))

  const heading = rolling
    ? REEL[reel % REEL.length]
    : facts
      ? facts.title
      : entry?.error === 'missing'
        ? 'Ilyen film nincs'
        : entry?.error
          ? 'Nem töltött be'
          : filmId
            ? 'Egy pillanat'
            : 'Mit nézzünk ma este?'
  const drawLabel = facts ? 'Sorsolj másikat' : 'Sorsolj egy filmet'
  const drawButton = (className: string) => (
    <Button
      size="lg"
      disabled={rolling || total === 0}
      onClick={() => void roll(filters)}
      className={cn('h-14 px-7 text-lg font-bold', className)}
    >
      <DicesIcon className="size-6" />
      {rolling ? 'Sorsolás…' : drawLabel}
    </Button>
  )

  return (
    <div className="pb-28 lg:pb-12">
      <header className="mx-auto flex max-w-[84rem] items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <button
          type="button"
          onClick={() => void navigate({ search: {} })}
          className="rounded-sm font-display text-3xl font-extrabold outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Mit nézzünk?
        </button>
        <MyLists
          saved={saved}
          seen={seen}
          onOpen={(id) => {
            void navigate({ search: { film: id }, resetScroll: false })
            showStage()
          }}
          onRemoveSaved={removeFrom(setSaved)}
          onRemoveSeen={removeFrom(setSeen)}
        />
      </header>

      <div className="mx-auto grid max-w-[84rem] gap-8 px-4 sm:px-6 lg:grid-cols-[1fr_23rem] lg:gap-10">
        <main ref={stage} className="min-w-0 scroll-mt-4 space-y-8">
          <div className="marquee" data-rolling={rolling}>
            <div className="flex min-h-64 flex-col justify-between gap-6 rounded-sm bg-board p-5 sm:min-h-80 sm:p-8">
              <div aria-live="polite" aria-busy={rolling}>
                <h1
                  className={cn(
                    'board-letters font-display font-extrabold break-words text-balance uppercase',
                    heading.length > 45
                      ? 'text-3xl sm:text-5xl'
                      : heading.length > 24
                        ? 'text-4xl sm:text-6xl'
                        : 'text-5xl sm:text-7xl xl:text-8xl',
                  )}
                >
                  {heading}
                </h1>
                {!rolling && facts?.altTitle && (
                  <p className="mt-3 text-lg text-muted-foreground">
                    {facts.altTitle}
                  </p>
                )}
                {!rolling && !filmId && (
                  <p className="mt-4 max-w-reading text-lg">
                    Állítsd be, milyen filmhez van kedved, a többit bízd a
                    véletlenre.
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                {drawButton('hidden lg:inline-flex')}
                <p className="min-h-6">
                  {total === 0
                    ? 'Ezekkel a szűrőkkel nincs találat.'
                    : total !== null && (
                        <>
                          <strong className="tabular-nums">
                            {total.toLocaleString('hu-HU')}
                          </strong>{' '}
                          film van a kalapban
                        </>
                      )}
                </p>
              </div>
            </div>
          </div>

          {entry?.error === 'failed' && !facts && filmId && (
            <Button
              variant="outline"
              onClick={() => patchEntry(filmId, { error: undefined })}
            >
              Újrapróbálom
            </Button>
          )}

          {facts && (
            <div
              className={cn(
                'transition-opacity motion-reduce:transition-none',
                rolling && 'opacity-30',
              )}
            >
              <FilmDetails
                key={facts.id}
                film={facts}
                result={entry.result}
                failed={entry.error === 'failed'}
                onRetry={() =>
                  patchEntry(facts.id, { error: undefined, result: undefined })
                }
                saved={saved.some((film) => film.id === facts.id)}
                seen={seen.some((film) => film.id === facts.id)}
                onToggleSaved={() => toggleIn(setSaved, facts)}
                onToggleSeen={() => toggleIn(setSeen, facts)}
              />
            </div>
          )}

          <section aria-labelledby="hangulatok" className="space-y-3">
            <h2
              id="hangulatok"
              className="font-display text-2xl font-extrabold"
            >
              Nincs kedved szűrögetni?
            </h2>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((preset) => (
                <Button
                  key={preset.label}
                  variant="outline"
                  size="lg"
                  disabled={rolling}
                  onClick={() => applyPreset(preset.filters)}
                >
                  {preset.label}
                </Button>
              ))}
            </div>
          </section>
        </main>

        <aside
          aria-label="Szűrők"
          className="self-start rounded-lg bg-card p-5 sm:p-6"
        >
          <FilterPanel
            filters={filters}
            onChange={setFilters}
            onReset={() => setFilters(DEFAULT_FILTERS)}
          />
        </aside>
      </div>

      <footer className="mx-auto mt-14 max-w-[84rem] space-y-1 px-4 text-sm text-muted-foreground sm:px-6">
        <p lang="en">
          Information courtesy of IMDb (https://www.imdb.com). Used with
          permission.
        </p>
        <p>
          Leírások és plakátok: Wikipédia. Országadatok: Wikidata. Nem
          kereskedelmi célú oldal.
        </p>
      </footer>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background p-3 lg:hidden">
        {drawButton('w-full')}
      </div>
    </div>
  )
}
