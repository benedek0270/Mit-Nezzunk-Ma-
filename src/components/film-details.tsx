import { useState } from 'react'
import {
  BookmarkIcon,
  ClapperboardIcon,
  EyeIcon,
  Share2Icon,
  StarIcon,
  TvIcon,
} from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { FilmFacts, FilmResult } from '@/lib/film'

export const formatRuntime = (minutes: number) => {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return [hours && `${hours} óra`, rest && `${rest} perc`]
    .filter(Boolean)
    .join(' ')
}

function Poster({ film, src }: { film: FilmFacts; src: string | undefined }) {
  const [broken, setBroken] = useState(false)
  if (src === undefined) return <Skeleton className="aspect-2/3 w-full" />
  if (src && !broken) {
    return (
      <img
        src={src}
        alt={`${film.title} plakátja`}
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="w-full rounded-sm shadow-lg shadow-black/20"
      />
    )
  }
  return (
    <div
      aria-hidden
      className="flex aspect-2/3 w-full flex-col justify-between overflow-hidden rounded-sm bg-foreground p-4 text-board"
    >
      <span className="font-display text-3xl leading-none font-extrabold break-words uppercase">
        {film.title}
      </span>
      <span className="font-display text-6xl leading-none font-extrabold text-bulb">
        {film.year || '?'}
      </span>
    </div>
  )
}

function Story({
  result,
  failed,
  onRetry,
}: {
  result: FilmResult | undefined
  failed: boolean
  onRetry: () => void
}) {
  if (failed || (result && !result.complete && !result.story.text)) {
    return (
      <div role="alert" className="space-y-3">
        <p>A leírást most nem sikerült betölteni.</p>
        <Button variant="outline" size="sm" onClick={onRetry}>
          Újrapróbálom
        </Button>
      </div>
    )
  }
  if (!result) {
    return (
      <div role="status" aria-label="Leírás betöltése" className="space-y-2.5">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    )
  }
  const { text, kind, sourceUrl } = result.story
  if (kind === 'none') {
    return (
      <p className="text-muted-foreground">
        Ehhez a filmhez nem találtunk leírást. Az IMDb-oldalán lehet róla több
        információ.
      </p>
    )
  }
  return (
    <div className="space-y-3">
      <p
        lang={kind === 'en' ? 'en' : undefined}
        className="max-w-reading text-lg leading-relaxed whitespace-pre-line"
      >
        {text}
      </p>
      <p className="text-sm text-muted-foreground">
        {kind === 'summary'
          ? 'AI által írt összefoglaló a '
          : 'Szöveg forrása: '}
        <a
          href={sourceUrl}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Wikipédia-szócikk
        </a>
        {kind === 'summary' ? ' alapján' : ''} (CC BY-SA).
      </p>
    </div>
  )
}

export function FilmDetails({
  film,
  result,
  failed,
  onRetry,
  saved,
  seen,
  onToggleSaved,
  onToggleSeen,
}: {
  film: FilmFacts
  result: FilmResult | undefined
  failed: boolean
  onRetry: () => void
  saved: boolean
  seen: boolean
  onToggleSaved: () => void
  onToggleSeen: () => void
}) {
  const search = encodeURIComponent(film.altTitle || film.title)
  const facts = [
    film.year ? String(film.year) : '',
    film.runtime ? formatRuntime(film.runtime) : '',
    film.countries.join(', ').toLocaleLowerCase('hu-HU'),
    film.tv ? 'tévéfilm' : '',
  ].filter(Boolean)

  const share = async () => {
    const url = `${window.location.origin}/?film=${film.id}`
    try {
      if (navigator.share) await navigator.share({ title: film.title, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.success('Link a vágólapra másolva')
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      toast.error('Nem sikerült megosztani. Másold ki a címsorból a linket.')
    }
  }

  return (
    <article
      aria-label={film.title}
      className="grid gap-6 sm:grid-cols-[13rem_1fr] sm:gap-8"
    >
      <div className="mx-auto w-44 sm:w-full">
        <Poster
          key={result?.story.poster}
          film={film}
          src={failed ? '' : result?.story.poster}
        />
      </div>
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {film.rating > 0 && (
            <p className="flex items-center gap-2">
              <StarIcon
                aria-hidden
                className="size-7 fill-bulb stroke-foreground"
              />
              <span className="font-display text-5xl leading-none font-extrabold tabular-nums">
                {film.rating.toLocaleString('hu-HU', {
                  minimumFractionDigits: 1,
                })}
              </span>
              <span className="text-sm leading-tight text-muted-foreground">
                IMDb-pont
                <br />
                {film.votes.toLocaleString('hu-HU')} értékelés
              </span>
            </p>
          )}
          <p>{facts.join(' · ')}</p>
        </div>

        {film.genres.length > 0 && (
          <p className="font-semibold">{film.genres.join(', ')}</p>
        )}

        <Story result={result} failed={failed} onRetry={onRetry} />

        {(film.directors || film.cast) && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {film.directors && (
              <>
                <dt className="text-muted-foreground">Rendező</dt>
                <dd>{film.directors}</dd>
              </>
            )}
            {film.cast && (
              <>
                <dt className="text-muted-foreground">Szereplők</dt>
                <dd>{film.cast}</dd>
              </>
            )}
          </dl>
        )}

        <div className="flex flex-wrap gap-2">
          <Button
            variant={saved ? 'default' : 'outline'}
            aria-pressed={saved}
            onClick={onToggleSaved}
          >
            <BookmarkIcon className={saved ? 'fill-current' : undefined} />
            Megnézném
          </Button>
          <Button
            variant={seen ? 'default' : 'outline'}
            aria-pressed={seen}
            onClick={onToggleSeen}
          >
            <EyeIcon />
            Már láttam
          </Button>
          <Button variant="outline" onClick={() => void share()}>
            <Share2Icon />
            Megosztás
          </Button>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium">
          <a
            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-primary"
            href={`https://www.justwatch.com/hu/search?q=${search}`}
            target="_blank"
            rel="noreferrer"
          >
            <TvIcon className="size-4" /> Hol nézhetem meg?
          </a>
          <a
            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-primary"
            href={`https://www.youtube.com/results?search_query=${search}+${film.year || ''}+trailer`}
            target="_blank"
            rel="noreferrer"
          >
            <ClapperboardIcon className="size-4" /> Előzetes keresése
          </a>
          <a
            className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-primary"
            href={`https://www.imdb.com/title/${film.id}/`}
            target="_blank"
            rel="noreferrer"
          >
            <StarIcon className="size-4" /> IMDb-adatlap
          </a>
        </div>
      </div>
    </article>
  )
}
