import { SOURCE_IDS, type SourceId } from "@fundstats/shared/sources"
import { useSearch } from "@tanstack/react-router"
import { createIsomorphicFn } from "@tanstack/react-start"
import { createContext, useContext, useMemo, useState, useSyncExternalStore } from "react"

import { readViews, type Configuration, type Views } from "./configuration.ts"
import { setPref } from "./prefs.ts"
import { validateTableSearch, type TableSearch } from "./search.ts"

const storageKey = "fundstats.views.v1"
function read(prefs?: string, display = "") {
	const legacy = new URLSearchParams(display)
	const views: Views = {}
	for (const source of SOURCE_IDS) {
		for (const mode of ["simple", "pro"] as const) {
			const columns = legacy.get(mode + "." + source + ".columns")
			if (columns) views[`${mode}.${source}`] = { mode, columns }
		}
	}
	return { pro: prefs?.split(".").includes("pro") ?? false, drag: prefs?.split(".").includes("drag") ?? false, views }
}

export const loadMode = createIsomorphicFn()
	.server(async () => {
		const { getCookie } = await import("@tanstack/react-start/server")
		return read(getCookie("prefs"), getCookie("display"))
	})
	.client(async () => {
		const cookie = (name: string) =>
			document.cookie
				.split("; ")
				.find((item) => item.startsWith(name + "="))
				?.slice(name.length + 1)
		return read(cookie("prefs"), cookie("display"))
	})

type Preferences = ReturnType<typeof read>
export const ModeContext = createContext<readonly [Preferences, (next: Preferences) => void]>([read(), () => {}])
function subscribe(notify: () => void) {
	window.addEventListener("storage", notify)
	return () => window.removeEventListener("storage", notify)
}
export function usePreferences(initial: Preferences) {
	const [preferred, save] = useState(initial)
	const raw = useSyncExternalStore(
		subscribe,
		() => localStorage.getItem(storageKey),
		() => null,
	)
	const views = useMemo(() => (raw ? readViews(JSON.parse(raw)) : undefined), [raw])
	return [{ ...preferred, views: views ?? preferred.views }, save] as const
}

export function useMode() {
	const [preferred, save] = useContext(ModeContext)
	const mode = useSearch({ strict: false }).mode ?? (preferred.pro ? "pro" : "simple")
	return { mode, preferred, save, setPreferred: (pro: boolean) => save({ ...preferred, pro }) }
}

export function useDisplay(source: SourceId, query: TableSearch) {
	const { mode, preferred, save } = useMode()
	const key = `${mode}.${source}` as const
	const search = Object.keys(query).some((k) => k !== "mode") ? { ...query, mode } : (preferred.views[key] ?? { mode })
	function persist(views: Views, pro: boolean, drag = preferred.drag) {
		localStorage.setItem(storageKey, JSON.stringify(views))
		save({ views, pro, drag })
	}
	function remember(next: TableSearch) {
		const clean = validateTableSearch({ ...next, mode })
		persist({ ...preferred.views, [key]: clean }, preferred.pro)
		return clean
	}
	function snapshot(): Configuration {
		const classes = document.documentElement.classList
		return {
			version: 1,
			source,
			mode,
			preferences: {
				dark: classes.contains("dark"),
				sidebar: classes.contains("sidebar"),
				learned: classes.contains("learned"),
				pro: preferred.pro,
				drag: preferred.drag,
			},
			views: { ...preferred.views, [key]: search },
		}
	}
	function restore(config: Configuration) {
		persist(config.views, config.preferences.pro, config.preferences.drag)
		for (const key of ["dark", "sidebar", "learned", "pro", "drag"] as const) setPref(key, config.preferences[key])
	}
	return { search, mode, remember, snapshot, restore }
}
