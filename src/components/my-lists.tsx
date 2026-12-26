import { useState } from 'react'
import { ListVideoIcon, XIcon } from 'lucide-react'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { filmIdSchema } from '@/lib/film'

export const listSchema = z.array(
  z.object({ id: filmIdSchema, title: z.string(), year: z.number() }),
)
export type FilmList = z.infer<typeof listSchema>

function List({
  films,
  empty,
  onOpen,
  onRemove,
}: {
  films: FilmList
  empty: string
  onOpen: (id: string) => void
  onRemove: (id: string) => void
}) {
  if (!films.length) {
    return <p className="py-6 text-muted-foreground">{empty}</p>
  }
  return (
    <ul className="divide-y">
      {films.map((film) => (
        <li key={film.id} className="flex items-center gap-2 py-1">
          <button
            type="button"
            onClick={() => onOpen(film.id)}
            className="min-w-0 flex-1 rounded-sm py-2 text-left outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="font-medium">{film.title}</span>{' '}
            <span className="text-sm text-muted-foreground">
              {film.year || ''}
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`${film.title} törlése a listáról`}
            onClick={() => onRemove(film.id)}
          >
            <XIcon />
          </Button>
        </li>
      ))}
    </ul>
  )
}

export function MyLists({
  saved,
  seen,
  onOpen,
  onRemoveSaved,
  onRemoveSeen,
}: {
  saved: FilmList
  seen: FilmList
  onOpen: (id: string) => void
  onRemoveSaved: (id: string) => void
  onRemoveSeen: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const openFilm = (id: string) => {
    setOpen(false)
    onOpen(id)
  }
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline">
          <ListVideoIcon />
          Listáim{saved.length > 0 && ` (${saved.length})`}
        </Button>
      </SheetTrigger>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle className="font-display text-3xl font-extrabold">
            Listáim
          </SheetTitle>
          <SheetDescription>
            A listák ebben a böngészőben tárolódnak.
          </SheetDescription>
        </SheetHeader>
        <Tabs defaultValue="saved" className="px-4 pb-6">
          <TabsList className="w-full">
            <TabsTrigger value="saved">Megnézném</TabsTrigger>
            <TabsTrigger value="seen">Már láttam</TabsTrigger>
          </TabsList>
          <TabsContent value="saved">
            <List
              films={saved}
              empty="Még üres. Ha egy sorsolt film tetszik, nyomd meg nála a Megnézném gombot."
              onOpen={openFilm}
              onRemove={onRemoveSaved}
            />
          </TabsContent>
          <TabsContent value="seen">
            <List
              films={seen}
              empty="Még üres. Amit láttál, jelöld meg, és többet nem sorsoljuk ki."
              onOpen={openFilm}
              onRemove={onRemoveSeen}
            />
          </TabsContent>
        </Tabs>
      </SheetContent>
    </Sheet>
  )
}
