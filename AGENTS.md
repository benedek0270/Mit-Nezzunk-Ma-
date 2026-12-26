# AGENTS.md

This document describes the project for developers and AI agents working on this codebase.

## Project Overview

"Mit nézzünk?" is a Hungarian random film picker. One page (`/`), two endpoints. All visible text is Hungarian. The film on screen lives in the URL (`/?film=tt0111161`), so sharing and the back button work.

### Architecture

| Path                         | Role                                                                         |
| ---------------------------- | ---------------------------------------------------------------------------- |
| `src/routes/index.tsx`       | The page: marquee board, drawing, live count, wiring                         |
| `src/routes/api.random.ts`   | `POST /api/random`: counts matches and draws one                             |
| `src/routes/api.film.$id.ts` | `GET /api/film/:id`: facts, description, poster; CDN cached                  |
| `src/server/catalog.ts`      | Loads and scans the catalogue; documents the binary layout                   |
| `src/server/story.ts`        | Wikipedia article -> Hungarian summary (AI Gateway), cached in Netlify Blobs |
| `src/lib/film.ts`            | Filter schema, defaults, API types                                           |
| `src/lib/catalog-schema.ts`  | Genre and country lists; their order is the bit order in the data files      |
| `src/lib/presets.ts`         | One-click moods                                                              |
| `src/lib/use-stored.ts`      | localStorage state that is safe with SSR                                     |
| `scripts/build-catalog.mjs`  | Rebuilds `data/*.bin.br` from IMDb and Wikidata                              |

### Non-obvious decisions

- **The catalogue is a file, not a database.** It is read-only reference data, replaced as a whole. A full scan takes milliseconds in memory. User-written data should go in Netlify Database.
- **Two data files.** `core` has films with 1000+ votes and serves default searches; `rest` is only decompressed when `minVotes` is below 1000.
- `vite.config.ts` ships `data/*.br` with the function through `includedFiles`. Without it, every draw fails in production.
- Append to `GENRES`/`COUNTRIES` only, and run `pnpm catalog` after changing them.
- Raise `CACHE_VERSION` in `story.ts` when the prompt or stored shape changes.
- `getStory` reports `final: false` when a source failed; such answers must not be cached.
- Posters come only from English Wikipedia. Hungarian articles usually show an actor photo.
- The IMDb and Wikipedia credits are licence requirements. Keep them.
- Adult titles are left out of the catalogue. Voteless films without a year, or from the current year, are too.
- There is one light theme.

## Key Concepts

### File-Based Routing

Route files in `src/routes/` define pages and endpoints:

- `__root.tsx` wraps every page.
- `index.tsx` is `/`.
- `about.tsx` would be `/about`.
- `api.*.ts` files are server API endpoints. See the `tanstack-start-api-routes` skill.

### Theme Variables

Colors and corner radius are CSS variables in `src/styles.css` (`--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--radius`, and more). Tailwind exposes them as classes such as `bg-primary`, `text-muted-foreground`, and `border-border`.

Set these variables for the product before you build any page. In components, use the variable classes instead of raw colors like `bg-white` or `text-gray-600`, so the whole site changes when a variable changes.

### UI Components

Ready-made components are in `src/components/ui/`. Use them before writing your own, and restyle them through the theme variables or their variants. Add more with `npx shadcn add <name>`. Show a toast by calling `toast()` from `sonner`; the container is already mounted in `__root.tsx`. `TooltipProvider` is mounted there too, so `Tooltip` works anywhere without its own provider.

| Need               | Components                                                         |
| ------------------ | ------------------------------------------------------------------ |
| Actions and status | Button, Badge, Progress, Skeleton, Alert, Sonner                   |
| Forms              | Input, Textarea, Label, Checkbox, RadioGroup, Switch, Select, Form |
| Overlays and menus | Dialog, Sheet, Popover, DropdownMenu, Tooltip                      |
| Content and layout | Card, Tabs, Accordion, Separator, Table                            |

Use `Form` with React Hook Form and the Zod resolver.

Use Sheet for a mobile menu and DropdownMenu for short action lists. Give Dialog and Sheet an accessible title and description. Pair Checkbox, RadioGroup, Switch, and inputs with visible labels. Reserve tables for tabular data and wrap them in their provided scroll container.

### Design Choices

Set the product's palette, heading/body fonts, and layout before building its screens. Use an explicit user design when supplied; otherwise choose defaults that fit the product. Keep Basic's placeholder until you replace it with the requested product.

- Set `--font-body` and `--font-heading` in `src/styles.css`. Use `font-display` for headings when the product needs a separate heading font.
- Use `max-w-content` for a page container and `max-w-reading` for long text. Keep consistent horizontal padding, such as `px-4 sm:px-6`, and a small repeated spacing scale, such as `gap-4`, `gap-6`, and `py-12`.
- Keep one main heading per page and a clear heading order. Use muted text for supporting copy, not essential low-contrast labels.
- Preserve focus rings. Give icon-only buttons an accessible name. Ensure actions work with a keyboard and on narrow screens.
- Use short color/opacity transitions. Add `motion-reduce:transition-none` or `motion-reduce:animate-none` when adding motion; don't make essential content depend on animation.
- Provide loading, empty, error, and success states for each data-driven screen. Skeletons should follow the shape of the content they replace.

### Routing and Server Data

Router types are registered in `src/router.tsx`, so use typed `Link` destinations and route parameters. The root route supplies the themed 404 page; the router's default error component supplies the safe retry/home page, including child-route SSR failures. Use `throw notFound()` for absent records; keep unexpected failures on the error path. See [routing conventions](src/routes/README.md).

Start with route loaders and server functions for server data. Validate server-function input with `.validator(...)`, keep secrets on the server, and handle HTTP failures before returning data. See [the data-fetching pattern](docs/data-fetching.md). Add TanStack Query only when client-side caching, mutations, or background refresh are needed.

### Browser Storage

Pages are rendered on the server first, where `window` and `localStorage` don't exist. Read `localStorage` inside `useEffect`, not during render or in a `useState` initializer, or the first render will differ from the server HTML and React will log a hydration error.

## Configuration Files

| File             | Purpose                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------ |
| `vite.config.ts` | Vite path aliases and Tailwind, Netlify, TanStack Start, React plugins                           |
| `tsconfig.json`  | Strict TypeScript, with the `@/*` alias for `src/*`                                              |
| `netlify.toml`   | Builds with `vite build`, publishes `dist/client`, dev server on port 8888 proxying Vite on 3000 |

## Development Commands

Use Node 22.13+ on the Node 22 line, Node 24, or Node 26+. The installed lint and test tools set this minimum alongside the framework.

```bash
npm run dev        # Start the Vite dev server on port 3000
npm run build      # Production build
npm run typecheck  # Type-check with tsc; the build doesn't
npm run lint       # Check TypeScript and React Hooks rules
npm run format:check # Check formatting
npm run format     # Format project files
npm test           # Run local form, control, and error page tests
npm run preview    # Preview the production build
```

## Conventions

- Components: PascalCase. Utilities and hooks: camelCase. Route files: kebab-case.
- Import from `src` with the `@/` alias.
- TypeScript fails on unused locals and parameters, so remove what you don't use.
- Use React hooks for state.
- Run the dev server or build once to generate route types before type-checking a fresh copy.
- Run build, typecheck, lint, format:check, and tests before reporting completion. Verify changed user flows locally; a passing build doesn't prove an interaction works.
