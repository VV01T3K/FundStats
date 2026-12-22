import { SOURCE_IDS, type SourceId } from "@fundstats/shared/sources"
import { useNavigate, useSearch } from "@tanstack/react-router"
import { createIsomorphicFn } from "@tanstack/react-start"
import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react"

import { hasViewSettings, parseViews, viewSession, withView, type Configuration, type Views } from "./configuration.ts"
import { setLook, setPref, setTabs, storageKey } from "./prefs.ts"
import type { TableSearch } from "./search.ts"
import { sourceParams } from "./sources.ts"
import { readTabs, writeTabs, type Tab } from "./tabs.ts"
import { type Look, type Theme, unpackTheme } from "./theme.ts"

function read(cookie: (name: string) => string | undefined) {
	const prefs = cookie("prefs")?.split(".") ?? []
	const views: Views = { ...parseViews(cookie("fs-simple") ?? "{}"), ...parseViews(cookie("fs-pro") ?? "{}") }
	const tabs = readTabs(cookie("tabs")?.split(".") ?? [])
	const theme = unpackTheme(cookie("theme"))
	const look: Look = theme && prefs.includes("custom") ? "custom" : prefs.includes("light") ? "light" : "dark"
	return { pro: prefs.includes("pro"), drag: prefs.includes("drag"), look, theme, tabs, views }
}

function clientCookie(name: string) {
	const raw = document.cookie
		.split("; ")
		.find((item) => item.startsWith(name + "="))
		?.slice(name.length + 1)
	if (raw) return decodeURIComponent(raw)
}

export const loadMode = createIsomorphicFn()
	.server(async () => {
		const { getCookie } = await import("@tanstack/react-start/server")
		return read(getCookie)
	})
	.client(async () => read(clientCookie))

// Each provider sends only its two views. Oversized views stay in local storage.
function mirror(views: Views, previous: Views) {
	for (const source of SOURCE_IDS) {
		for (const mode of ["simple", "pro"] as const) {
			const key = `${mode}.${source}` as const
			const view = views[key]
			if (view === previous[key]) continue
			const encoded = encodeURIComponent(JSON.stringify({ [key]: view }))
			const value = encoded.length <= 3500 ? encoded : "local"
			document.cookie = `fs-${mode}=${value}; Max-Age=${view ? 31536000 : 0}; Path=/${sourceParams(source).kind}/${source}; SameSite=Lax`
		}
	}
}

type Preferences = ReturnType<typeof read>
export const ModeContext = createContext<readonly [Preferences, (changed: Partial<Preferences>) => void]>([
	read(() => undefined),
	() => {},
])
function subscribe(notify: () => void) {
	window.addEventListener("storage", notify)
	return () => window.removeEventListener("storage", notify)
}
export function usePreferences(initial: Preferences) {
	const [preferred, setPreferred] = useState(initial)
	// Only what changed: a theme saves when its transition starts, and something else may have been saved by then.
	const save = (changed: Partial<Preferences>) => setPreferred((current) => ({ ...current, ...changed }))
	const raw = useSyncExternalStore(
		subscribe,
		() => localStorage.getItem(storageKey),
		() => undefined,
	)
	const views = useMemo(() => (raw ? parseViews(raw) : undefined), [raw])
	useEffect(() => {
		if (raw === undefined) return
		if (document.documentElement.classList.contains("restoring-view")) {
			if (views) mirror(views, {})
			document.documentElement.classList.remove("restoring-view")
		}
	}, [raw, views])
	return [{ ...preferred, views: views ?? preferred.views }, save] as const
}

export function useMode() {
	const [preferred, save] = useContext(ModeContext)
	const navigate = useNavigate()
	const query = useSearch({ strict: false })
	const mode = query.mode ?? (preferred.pro ? "pro" : "simple")
	function changeMode(value: Configuration["mode"]) {
		if (value === mode) return
		if (!hasViewSettings(query)) {
			const pro = value === "pro"
			setPref("pro", pro)
			save({ pro })
		}
		navigate({ to: ".", replace: true, resetScroll: false, search: { ...query, mode: value } })
	}
	function saveTabs(tabs: Tab[]) {
		setTabs(tabs)
		save({ tabs })
	}
	function saveLook(look: Look, theme: Theme | undefined) {
		setLook(look, theme)
		save({ look, theme })
	}
	return { mode, preferred, save, changeMode, saveTabs, saveLook }
}

export function useDisplay(source: SourceId, query: TableSearch) {
	const { mode, preferred, save } = useMode()
	const session = viewSession(preferred.views, source, mode, query)
	const personalQuery: TableSearch = preferred.pro === (mode === "pro") ? {} : { mode }
	function persist(views: Views, changed: Partial<Omit<Preferences, "views">> = {}) {
		localStorage.setItem(storageKey, JSON.stringify(views))
		mirror(views, preferred.views)
		save({ ...changed, views })
	}
	function edit(next: TableSearch) {
		const change = session.edit(next)
		if ("query" in change) return change.query
		persist(change.views)
	}
	function keep() {
		persist(session.keep())
	}
	function snapshot(): Configuration {
		const classes = document.documentElement.classList
		return {
			version: 1,
			source,
			mode,
			preferences: {
				dark: !classes.contains("light"),
				custom: preferred.look === "custom",
				...(preferred.theme && { theme: preferred.theme }),
				sidebar: classes.contains("sidebar"),
				learned: classes.contains("learned"),
				pro: preferred.pro,
				drag: preferred.drag,
				tabs: writeTabs(preferred.tabs),
			},
			views: withView(preferred.views, source, mode, session.saved),
		}
	}
	function restore(config: Configuration) {
		const { pro, drag, dark, custom } = config.preferences
		const theme = config.preferences.theme ?? preferred.theme
		const look = custom && theme ? "custom" : dark ? "dark" : "light"
		const tabs = config.preferences.tabs ? readTabs(config.preferences.tabs) : preferred.tabs
		persist(config.views, { pro, drag, look, theme, tabs })
		setLook(look, theme)
		setTabs(tabs)
		for (const key of ["sidebar", "learned", "pro", "drag"] as const) setPref(key, config.preferences[key])
	}
	return { search: session.search, shared: session.shared, mode, edit, keep, personalQuery, snapshot, restore }
}
