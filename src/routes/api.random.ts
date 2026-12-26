import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { filmIdSchema, filtersSchema, type DrawResult } from '@/lib/film'
import { draw } from '@/server/catalog'

const input = z.object({
  filters: filtersSchema,
  skip: z.array(filmIdSchema).max(5000).default([]),
  countOnly: z.boolean().default(false),
})

export const Route = createFileRoute('/api/random')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body: unknown = await request.json().catch(() => null)
        const parsed = input.safeParse(body)
        if (!parsed.success) {
          return Response.json({ error: 'Érvénytelen szűrők' }, { status: 400 })
        }
        const { filters, skip, countOnly } = parsed.data
        const { total, available, pick } = await draw(filters, skip)
        const film = countOnly ? null : pick()
        const result: DrawResult = { total, available, film }
        return Response.json(result, {
          headers: { 'Cache-Control': 'no-store' },
        })
      },
    },
  },
})
