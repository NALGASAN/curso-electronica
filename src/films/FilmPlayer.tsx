import * as React from "react"
import { Maximize, Minimize, Pause, Play, RotateCcw } from "lucide-react"
import { Button, IconButton } from "@/components/ui/button"
import { prefersReducedMotion } from "@/lab/hooks"
import { cn } from "@/lib/utils"
import type { FilmDef } from "./kit"

function clock(s: number) {
  const v = Math.max(0, Math.round(s))
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`
}

function spoken(s: number) {
  const v = Math.max(0, Math.round(s))
  return v >= 60 ? `${Math.floor(v / 60)} min ${v % 60} s` : `${v} s`
}

type State = "idle" | "playing" | "paused" | "ended"

/**
 * Plays a lesson film: the stage, a subtitle line under it, and the controls.
 * No voice-over: a frame clock drives the stage, and the translated script is shown as subtitles
 * on the timings of the original narration.
 */
export function FilmPlayer({ film }: { film: FilmDef }) {
  const { timing, Stage } = film
  const duration = timing.duration
  const figure = React.useRef<HTMLElement>(null)
  const [state, setState] = React.useState<State>("idle")
  const [t, setT] = React.useState(film.poster)
  const [fullscreen, setFullscreen] = React.useState(false)
  const [still] = React.useState(prefersReducedMotion)

  React.useEffect(() => {
    if (state !== "playing") return
    let id = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      last = now
      setT((v) => {
        const next = Math.min(duration, v + dt)
        if (next >= duration) setState("ended")
        return next
      })
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [state, duration])

  React.useEffect(() => {
    const sync = () => setFullscreen(!!figure.current && document.fullscreenElement === figure.current)
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])

  const play = () => {
    if (state === "idle" || state === "ended") setT(0)
    setState("playing")
  }
  const pause = () => setState((s) => (s === "playing" ? "paused" : s))
  const toggle = () => (state === "playing" ? pause() : play())
  const seek = (to: number) => {
    const v = Math.min(duration, Math.max(0, to))
    setT(v)
    if (state === "idle" || state === "ended") setState("paused")
  }
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void figure.current?.requestFullscreen?.()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const onRange = (e.target as HTMLElement).tagName === "INPUT"
    const onButton = (e.target as HTMLElement).tagName === "BUTTON"
    if ((e.key === " " && !onButton) || e.key === "k") {
      e.preventDefault()
      toggle()
    } else if (!onRange && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault()
      seek(t + (e.key === "ArrowLeft" ? -5 : 5))
    }
  }

  // the line being spoken, held briefly after it ends so a short pause doesn't blink
  const caption = React.useMemo(() => {
    if (state === "idle") return null
    const list = timing.captions
    for (let i = list.length - 1; i >= 0; i--) {
      const c = list[i]
      if (c.start <= t + 0.05) return t < c.end + 0.8 ? c.text : null
    }
    return null
  }, [t, state, timing.captions])

  const shownT = state === "idle" ? 0 : t
  const fill = (shownT / duration) * 100

  return (
    <figure
      ref={figure}
      aria-label={`Animación: ${film.title}`}
      onKeyDown={onKeyDown}
      className={cn("overflow-hidden rounded-lg border bg-background", fullscreen && "flex flex-col justify-center rounded-none border-0")}
    >
      <div className={cn("relative", fullscreen && "mx-auto w-[min(100%,calc((100dvh-8rem)*16/9))]")}>
        <div data-film-stage="" className="@container relative aspect-video w-full cursor-pointer select-none overflow-hidden bg-sunken text-foreground" onClick={toggle} aria-hidden>
          <Stage t={state === "idle" ? film.poster : t} b={timing.beats} still={still} />
        </div>

        {state === "idle" && (
          <Overlay onClick={play} bottom>
            <Button variant="primary" size="lg" className="rounded-full px-5" onClick={play}>
              <Play />
              Ver animación
              <span className="tabular text-primary-foreground/70">{clock(duration)}</span>
            </Button>
          </Overlay>
        )}
        {state === "ended" && (
          <Overlay onClick={play}>
            <Button variant="secondary" size="lg" className="rounded-full px-5" onClick={play}>
              <RotateCcw />
              Ver de nuevo
            </Button>
          </Overlay>
        )}
      </div>

      {state !== "idle" && (
        <div aria-hidden className={cn("flex min-h-14 items-center justify-center border-t px-4 py-2 text-center text-small text-foreground sm:text-body", fullscreen && "min-h-20 text-heading sm:text-heading")}>
          {caption}
        </div>
      )}

      <div className="flex items-center gap-1 border-t px-2 py-1">
        <IconButton size="icon-sm" label={state === "playing" ? "Pausa" : "Reproducir"} onClick={toggle}>
          {state === "playing" ? <Pause /> : <Play />}
        </IconButton>
        <span className="tabular w-[6.5em] shrink-0 text-caption text-muted-foreground">
          {clock(shownT)} / {clock(duration)}
        </span>
        <input
          type="range"
          className="lab-range min-w-0 flex-1"
          min={0}
          max={duration}
          step={0.05}
          value={shownT}
          onChange={(e) => seek(Number(e.target.value))}
          aria-label="Progreso"
          aria-valuetext={`${spoken(shownT)} de ${spoken(duration)}`}
          style={{ "--fill": `${fill}%` } as React.CSSProperties}
        />
        {typeof document !== "undefined" && document.fullscreenEnabled && (
          <IconButton size="icon-sm" label={fullscreen ? "Salir de pantalla completa" : "Pantalla completa"} onClick={toggleFullscreen}>
            {fullscreen ? <Minimize /> : <Maximize />}
          </IconButton>
        )}
      </div>

      <details className="group border-t px-4 py-2 text-small">
        <summary className="cursor-pointer text-muted-foreground hover:text-foreground">Guion</summary>
        <ol className="mt-2 flex flex-col gap-1 pb-1">
          {timing.captions.map((c) => (
            <li key={c.start} className="flex gap-3">
              <button type="button" className="tabular shrink-0 text-caption text-faint-foreground underline-offset-4 hover:text-foreground hover:underline" onClick={() => seek(c.start)} aria-label={`Ir a ${spoken(c.start)}`}>
                {clock(c.start)}
              </button>
              <span>{c.text}</span>
            </li>
          ))}
        </ol>
      </details>

    </figure>
  )
}

/** Sits over the stage, not the captions or controls. A click on its empty part does `onClick` too. */
function Overlay({ children, onClick, bottom }: { children: React.ReactNode; onClick?: () => void; /** Near the bottom edge, clear of the picture's centre. */ bottom?: boolean }) {
  return (
    <div
      className={cn("absolute inset-0 grid justify-items-center", bottom ? "items-end pb-[5%]" : "items-center", onClick && "cursor-pointer")}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClick?.()
      }}
    >
      {children}
    </div>
  )
}
