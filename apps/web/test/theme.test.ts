import { assert, describe, it } from "@effect/vitest"
import { formatHex, interpolate, wcagContrast } from "culori"

import { readConfiguration } from "#/web/configuration.ts"
import { base, packTheme, palette, presets, readOmarchy, unpackTheme, type Theme } from "#/web/theme.ts"

const shades = (theme: Theme) => palette(theme) as Record<string, string>

describe("custom themes", () => {
	it("keeps text readable whatever is picked", () => {
		const grey: Theme = { canvas: "#777777", ink: "#787878", accent: "#767676", gain: "#777777", loss: "#777777" }
		const pale: Theme = { ...base.light, canvas: "#555555", accent: "#ffffff" }
		for (const theme of [grey, pale, base.light, base.dark, ...presets.map((preset) => preset.theme)]) {
			const p = shades(theme)
			for (const [text, surface] of [
				...["--foreground", "--muted-foreground", "--primary", "--marker"].flatMap((text) =>
					["--background", "--muted", "--accent"].map((surface) => [text, surface] as const),
				),
				...["--gain", "--loss"].flatMap((text) =>
					["--background", "--muted"].map((surface) => [text, surface] as const),
				),
				["--primary-foreground", "--primary"],
				["--ink-mark", "--marked"],
			] as const)
				assert.isAtLeast(wcagContrast(p[text]!, p[surface]!), 4.5, `${text} on ${surface} for ${packTheme(theme)}`)
			for (const under of ["--background", "--muted"]) {
				const cell = formatHex(interpolate([p[under]!, p["--primary"]!])(parseInt(p["--shade"]!) / 100))
				for (const text of ["--shaded-foreground", "--shaded-gain", "--shaded-loss", "--shaded-muted"])
					assert.isAtLeast(wcagContrast(p[text]!, cell), 4.5, `${text} on the shade for ${packTheme(theme)}`)
			}
		}
	})
	it("reads an Omarchy palette and keeps its own gains and losses when red and green are other hues", () => {
		const file = (green: string, red: string) =>
			`mode = "dark"\naccent = "#7aa2f7"\nbackground = "#1a1b26"\nforeground = "#a9b1d6"\nred = "${red}"\ngreen = "${green}"\nbright_red = "#ffffff"\n`
		assert.deepStrictEqual(readOmarchy(file("#9ece6a", "#f7768e")), presets[0]!.theme)
		assert.deepStrictEqual(readOmarchy(file("#4d86b0", "#5e95bc")), {
			...presets[0]!.theme,
			gain: base.dark.gain,
			loss: base.dark.loss,
		})
		assert.isUndefined(readOmarchy('name = "something else"'))
	})
	it("survives the cookie and rejects anything that is not five colours", () => {
		assert.deepStrictEqual(unpackTheme(packTheme(base.dark)), base.dark)
		for (const text of [undefined, "", "ffffff", "ffffff.000000.red.000000.000000"])
			assert.isUndefined(unpackTheme(text))
	})
	it("travels with an exported configuration", () => {
		const preferences = { sidebar: false, learned: false, dark: true, pro: false, drag: false }
		const file = { version: 1, source: "mbank", mode: "simple", views: { "simple.mbank": { mode: "simple" } } }
		const custom = { ...preferences, custom: true, theme: base.dark }
		assert.deepStrictEqual(readConfiguration({ ...file, preferences: custom })?.config.preferences, custom)
		assert.deepStrictEqual(readConfiguration({ ...file, preferences })?.config.preferences, preferences)
		assert.isUndefined(readConfiguration({ ...file, preferences: { ...custom, theme: { canvas: "red" } } }))
		assert.isUndefined(readConfiguration({ ...file, preferences: { ...preferences, custom: true } }))
	})
})
