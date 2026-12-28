import { formatHex, interpolate, modeHsl, modeLrgb, modeRgb, useMode as register, wcagContrast } from "culori/fn"
import type { CSSProperties } from "react"

register(modeRgb)
register(modeLrgb)
const hsl = register(modeHsl)

export const roles = ["canvas", "ink", "accent", "gain", "loss"] as const
type Role = (typeof roles)[number]
/** The colours a person picks. Every other colour on the page follows from these. */
export type Theme = Record<Role, string>
export type Look = "light" | "dark" | "custom"

const theme = (canvas: string, ink: string, accent: string, gain: string, loss: string): Theme => ({
	canvas,
	ink,
	accent,
	gain,
	loss,
})

/** Custom starts from the look in use, so opening it changes nothing by itself. */
export const base = {
	light: theme("#ffffff", "#13242d", "#006589", "#007452", "#b43449"),
	dark: theme("#000000", "#e9f2f7", "#58d9f8", "#2fe0a0", "#ff7189"),
}

const isHex = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value)
const contrast = (a: string, b: string) => wcagContrast(a, b)
const mix = (a: string, b: string, amount: number) => formatHex(interpolate([a, b])(amount))
export const isDark = (canvas: string) => contrast(canvas, "#ffffff") > contrast(canvas, "#000000")

const readable = 4.5

export function palette({ canvas, ink, accent, gain, loss }: Theme) {
	const dark = isDark(canvas)
	const end = dark ? "#ffffff" : "#000000"
	/** Tints the background, but no further than text can still be read on. */
	function surface(color: string, amount: number) {
		let share = amount
		while (share > 0.01 && contrast(end, mix(canvas, color, share)) < readable) share -= 0.01
		return mix(canvas, color, Math.max(0, share))
	}
	const muted = surface(ink, 0.05)
	const tint = surface(accent, dark ? 0.24 : 0.13)
	/** Moves a colour towards white or black until it reads well wherever it is used. */
	function legible(color: string, surfaces = [canvas, muted, tint]) {
		let result = color
		for (let amount = 0.05; amount <= 1 && surfaces.some((on) => contrast(result, on) < readable); amount += 0.05)
			result = mix(color, end, amount)
		return surfaces.some((on) => contrast(result, on) < readable) ? end : result
	}
	const text = legible(ink)
	const primary = legible(accent)
	const secondary = legible(mix(text, canvas, 0.28))
	const up = legible(gain, [canvas, muted])
	const down = legible(loss, [canvas, muted])
	// The strongest cell of a colour scale, at rest and on hover. It gets lighter where
	// gains and losses would have to lose most of their colour to be read on it.
	const strongest = (share: number) => [canvas, muted].map((under) => mix(under, primary, share / 100))
	const readers = [mix(up, end, 0.4), mix(down, end, 0.4)]
	let share = 30
	while (share > 0 && strongest(share).some((on) => readers.some((color) => contrast(color, on) < readable))) share--
	const shaded = [canvas, muted, ...strongest(share)]
	const amber = dark ? "#ffc866" : "#996206"
	const marked = surface("#ffc866", dark ? 0.25 : 0.35)
	return {
		"--background": canvas,
		"--foreground": text,
		"--muted": muted,
		"--muted-foreground": secondary,
		"--border": mix(canvas, ink, 0.14),
		"--input": mix(canvas, ink, 0.26),
		"--primary": primary,
		"--primary-foreground": canvas,
		"--accent": tint,
		// Never shown on the tint, so they keep more of their colour.
		"--gain": up,
		"--loss": down,
		"--shade": `${share}%`,
		"--shaded-foreground": legible(text, shaded),
		"--shaded-gain": legible(up, shaded),
		"--shaded-loss": legible(down, shaded),
		"--shaded-muted": legible(secondary, shaded),
		"--marker": legible(amber),
		"--marked": marked,
		"--ink-mark": legible(amber, [marked]),
	} as CSSProperties
}

export function readTheme(value: unknown): Theme | undefined {
	if (typeof value !== "object" || value === null) return
	const picked = value as Partial<Record<Role, unknown>>
	const { canvas, ink, accent, gain, loss } = picked
	if (isHex(canvas) && isHex(ink) && isHex(accent) && isHex(gain) && isHex(loss))
		return theme(canvas, ink, accent, gain, loss)
}

export const packTheme = (picked: Theme) => roles.map((role) => picked[role].slice(1)).join(".")
export const unpackTheme = (text = "") =>
	readTheme(Object.fromEntries(text.split(".").map((value, i) => [roles[i], "#" + value])))

const hueOf = (color: string) => {
	const { h = 0, s } = hsl(color)!
	return s > 0.12 ? h : undefined
}

/**
 * Reads an Omarchy `colors.toml`. Some palettes use their "red" and "green" slots for
 * other hues, where a loss would no longer look like one. Those keep FundStats' own.
 */
export function readOmarchy(text: string): Theme | undefined {
	const colors = Object.fromEntries(
		[...text.matchAll(/^(\w+)\s*=\s*["'](#[0-9a-f]{6})["']/gim)].map(([, key, value]) => [key, value]),
	)
	const { background, foreground, accent, green, red } = colors
	if (!isHex(background)) return
	const own = isDark(background) ? base.dark : base.light
	const up = isHex(green) ? hueOf(green) : undefined
	const down = isHex(red) ? hueOf(red) : undefined
	return readTheme({
		canvas: background,
		ink: foreground,
		accent,
		gain: up !== undefined && up >= 60 && up <= 170 ? green : own.gain,
		loss: down !== undefined && (down >= 330 || down <= 25) ? red : own.loss,
	})
}

/** From Omarchy's themes (MIT, Omarchy authors), read with `readOmarchy`. */
export const presets: readonly { name: string; theme: Theme }[] = [
	{ name: "Tokyo Night", theme: theme("#1a1b26", "#a9b1d6", "#7aa2f7", "#9ece6a", "#f7768e") },
	{ name: "Catppuccin", theme: theme("#1e1e2e", "#cdd6f4", "#89b4fa", "#a6e3a1", "#f38ba8") },
	{ name: "Gruvbox", theme: theme("#282828", "#d4be98", "#7daea3", "#a9b665", "#ea6962") },
	{ name: "Nord", theme: theme("#2e3440", "#d8dee9", "#81a1c1", "#a3be8c", "#bf616a") },
	{ name: "Everforest", theme: theme("#2d353b", "#d3c6aa", "#7fbbb3", "#a7c080", "#e67e80") },
	{ name: "Kanagawa", theme: theme("#1f1f28", "#dcd7ba", "#dcd7ba", "#76946a", "#c34043") },
	{ name: "Ristretto", theme: theme("#2c2525", "#e6d9db", "#f38d70", "#adda78", "#fd6883") },
	{ name: "Matte Black", theme: theme("#121212", "#bebebe", "#e68e0d", "#6bdaba", "#d35f5f") },
	{ name: "Vantablack", theme: theme("#000000", "#ffffff", "#8d8d8d", "#6bdaba", "#ff93a1") },
	{ name: "Latte", theme: theme("#eff1f5", "#4c4f69", "#1e66f5", "#40a02b", "#d20f39") },
	{ name: "Rosé Pine", theme: theme("#faf4ed", "#575279", "#56949f", "#007452", "#b4637a") },
	{ name: "Flexoki", theme: theme("#fffcf0", "#100f0f", "#205ea6", "#879a39", "#d14d41") },
]
