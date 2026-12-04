import { useEffect, useState } from "react"
import { Snowflake } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  applySnowPref,
  isChristmasSeason,
  readSnowPref,
  SNOW_EVENT,
} from "@/lib/snow"

type Kind = "dot" | "glyph"

/* the two snowflake glyphs mixed into the field */
const GLYPHS = ["❄", "❆"]

type Flake = {
  x: number
  y: number
  size: number
  speed: number
  drift: number
  alpha: number
  kind: Kind
  angle: number
  spin: number
  shape?: string
}

const FONT =
  '"Segoe UI Symbol", "Apple Symbols", "Noto Sans Symbols 2", "DejaVu Sans", sans-serif'

/* A tiny seeded generator keeps the field identical on every start, so React
   re-renders (and StrictMode's double pass) never reshuffle the snow mid-fall. */
const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const clamp = (n: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, n))

/* Fine dots in their own range of sizes plus ❄ / ❆ flakes: no balls, no glow,
   solid and crisp. Counts scale with the viewport so a phone gets a lighter
   field than a desktop. */
const buildFlakes = (w: number, h: number, rnd: () => number): Flake[] => {
  const k = clamp(Math.sqrt((w * h) / (1440 * 900)), 0.45, 1)
  const out: Flake[] = []

  const add = (
    n: number,
    size: [number, number],
    speed: [number, number],
    alpha: [number, number],
    kind: Kind
  ) => {
    for (let i = 0; i < Math.round(n * k); i++) {
      out.push({
        x: rnd() * w,
        y: rnd() * h,
        size: size[0] + rnd() * (size[1] - size[0]),
        speed: speed[0] + rnd() * (speed[1] - speed[0]),
        drift: rnd() * Math.PI * 2,
        alpha: alpha[0] + rnd() * (alpha[1] - alpha[0]),
        kind,
        angle: rnd() * Math.PI * 2,
        spin: (rnd() - 0.5) * 0.03,
        shape: kind === "glyph" ? GLYPHS[Math.floor(rnd() * GLYPHS.length)] : undefined,
      })
    }
  }

  /* the fine flakes come in two bands, so the field never looks uniform */
  add(20, [1, 2], [0.45, 1], [0.4, 0.62], "dot")
  add(20, [2.5, 4], [0.35, 0.9], [0.32, 0.5], "dot")
  add(14, [10, 24], [0.25, 0.6], [0.3, 0.55], "glyph")

  return out
}

/* The layer's ink is a plain hex per theme, so the canvas can parse it in every
   browser (a computed color-mix() is not guaranteed to be a usable fillStyle). */
const readInk = (el: Element): string => {
  const v = getComputedStyle(el).getPropertyValue("--snow-ink").trim()
  if (v && !v.includes("color-mix")) return v
  return document.documentElement.classList.contains("dark") ? "#eef3ff" : "#8f97f4"
}

/* Shared season + preference state. Re-checks when the tab comes back (a page
   left open across midnight on 30 November picks December up without a reload)
   and hourly. */
const useSnow = () => {
  const [inSeason, setInSeason] = useState(isChristmasSeason)
  const [on, setOn] = useState(readSnowPref)

  useEffect(() => {
    const check = () => setInSeason(isChristmasSeason())
    const sync = () => setOn(readSnowPref())

    document.addEventListener("visibilitychange", check)
    window.addEventListener(SNOW_EVENT, sync)
    window.addEventListener("storage", sync)
    const timer = window.setInterval(check, 60 * 60 * 1000)

    return () => {
      document.removeEventListener("visibilitychange", check)
      window.removeEventListener(SNOW_EVENT, sync)
      window.removeEventListener("storage", sync)
      window.clearInterval(timer)
    }
  }, [])

  return { inSeason, on }
}

/* One fixed, full-viewport canvas on <body>: a single continuous field over the
   whole page, so flakes keep falling while the page scrolls underneath them.
   It takes no pointer events and is removed entirely when the season ends or
   the visitor turns it off. */
export const Snowfall = () => {
  const { inSeason, on } = useSnow()

  /* Mirror the stored choice on <html> so the CSS can cut every layer instantly. */
  useEffect(() => {
    document.documentElement.setAttribute("data-snow", on ? "on" : "off")
  }, [on])

  useEffect(() => {
    if (!inSeason || !on) return
    if (document.documentElement.getAttribute("data-motion") === "off") return
    if (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }

    const canvas = document.createElement("canvas")
    canvas.className = "snow"
    canvas.setAttribute("aria-hidden", "true")

    const context = (() => {
      try {
        return canvas.getContext("2d")
      } catch {
        return null // a jsdom without the canvas package throws instead of returning null
      }
    })()
    if (!context) return

    document.body.appendChild(canvas)
    const ctx = context

    let w = 0
    let h = 0
    let ink = readInk(canvas)
    let flakes: Flake[] = []
    let raf = 0
    const rnd = mulberry32(20261201)
    const sprites = new Map<string, HTMLCanvasElement>()

    /* draw each (shape, size) once into a sprite, then blit it each frame */
    const glyphSprite = (shape: string, fontSize: number) => {
      const size = Math.max(10, Math.round(fontSize))
      const key = `${shape}:${size}`
      const hit = sprites.get(key)
      if (hit) return hit

      const pad = 2
      const box = size + pad * 2
      const sprite = document.createElement("canvas")
      sprite.width = sprite.height = box
      const g = sprite.getContext("2d")
      if (g) {
        g.textAlign = "center"
        g.textBaseline = "middle"
        g.font = `${size}px ${FONT}`
        g.fillStyle = ink
        g.fillText(shape, box / 2, box / 2)
      }
      sprites.set(key, sprite)
      return sprite
    }

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0) // draw in css pixels, stay crisp on retina
      flakes = buildFlakes(w, h, rnd)
    }

    const draw = () => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = ink

      for (const f of flakes) {
        f.y += f.speed
        f.drift += 0.01
        f.x += Math.sin(f.drift) * 0.6

        if (f.y > h + 16) {
          f.y = -16
          f.x = rnd() * w
        }
        if (f.x < -16) f.x = w + 16
        else if (f.x > w + 16) f.x = -16

        if (f.kind === "glyph") {
          const sprite = glyphSprite(f.shape ?? GLYPHS[0], f.size)
          ctx.save()
          ctx.globalAlpha = f.alpha
          ctx.translate(f.x, f.y)
          ctx.rotate(f.angle)
          ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2)
          ctx.restore()
          f.angle += f.spin
        } else {
          ctx.globalAlpha = f.alpha
          ctx.beginPath()
          ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2)
          ctx.fill()
        }
      }
      ctx.globalAlpha = 1
    }

    const frame = () => {
      draw()
      raf = window.requestAnimationFrame(frame)
    }
    const play = () => {
      if (!raf && !document.hidden) raf = window.requestAnimationFrame(frame)
    }
    const pause = () => {
      if (raf) {
        window.cancelAnimationFrame(raf)
        raf = 0
      }
    }

    const onTheme = () => {
      ink = readInk(canvas)
      sprites.clear()
    }
    const onVisibility = () => (document.hidden ? pause() : play())
    const onResize = () => resize()

    resize()

    const themeObserver = new MutationObserver(onTheme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    window.addEventListener("resize", onResize)
    document.addEventListener("visibilitychange", onVisibility)

    if (!document.hidden) play()

    return () => {
      pause()
      window.removeEventListener("resize", onResize)
      document.removeEventListener("visibilitychange", onVisibility)
      themeObserver.disconnect()
      canvas.remove()
    }
  }, [inSeason, on])

  return null
}

/* The seasonal layer is decoration that starts on its own, so it ships with an
   icon toggle beside the theme switch (only in December). */
export const SnowToggle = () => {
  const { inSeason, on } = useSnow()

  if (!inSeason) return null

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => applySnowPref(!on)}
      aria-label={on ? "Turn off the snow animation" : "Turn on the snow animation"}
      aria-pressed={on}
      title={on ? "Snow off" : "Snow on"}
      className={cn(!on && "text-muted-foreground/50 hover:text-muted-foreground")}
    >
      <Snowflake className="size-4" />
    </Button>
  )
}
