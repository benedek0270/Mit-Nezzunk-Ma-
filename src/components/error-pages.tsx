import {
  Link,
  useRouter,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">
        <p className="text-sm font-medium text-muted-foreground">404</p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Ez az oldal nem található
        </h1>
        <p className="text-muted-foreground">
          Nézd meg a címet, vagy menj vissza a főoldalra.
        </p>
        <Button asChild>
          <Link to="/">Vissza a főoldalra</Link>
        </Button>
      </div>
    </main>
  )
}

export function RouteErrorPage({ reset }: ErrorComponentProps) {
  const router = useRouter()

  return (
    <main className="grid min-h-svh place-items-center px-6 py-16">
      <div className="max-w-md space-y-6 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">
          Az oldal nem töltött be
        </h1>
        <p role="alert" className="text-muted-foreground">
          Próbáld újra, vagy menj vissza a főoldalra.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button
            onClick={() => {
              void router.invalidate()
              reset()
            }}
          >
            Újrapróbálom
          </Button>
          <Button variant="outline" asChild>
            <a href="/">Vissza a főoldalra</a>
          </Button>
        </div>
      </div>
    </main>
  )
}
