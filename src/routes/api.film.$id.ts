import { createFileRoute } from '@tanstack/react-router'

import { filmIdSchema, type FilmResult } from '@/lib/film'
import { findFilm } from '@/server/catalog'
import { getStory } from '@/server/story'

export const Route = createFileRoute('/api/film/$id')({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = filmIdSchema.safeParse(params.id)
        const film = id.success ? await findFilm(id.data) : null
        if (!film)
          return Response.json({ error: 'Nincs ilyen film' }, { status: 404 })

        const { story, final } = await getStory(film)
        const result: FilmResult = { film, story, complete: final }
        return Response.json(result, {
          headers: final
            ? {
                'Cache-Control': 'public, max-age=3600',
                'Netlify-CDN-Cache-Control': 'public, durable, max-age=604800',
              }
            : { 'Cache-Control': 'no-store' },
        })
      },
    },
  },
})
