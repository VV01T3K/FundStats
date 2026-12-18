import type { SourceId } from "@fundstats/shared/sources"
import { useSearch } from "@tanstack/react-router"
import { createIsomorphicFn } from "@tanstack/react-start"
import { createContext, useContext } from "react"

import { validateTableSearch, type TableSearch } from "./search.ts"

const read = (prefs?: string, display = "") => ({ pro: prefs?.split(".").includes("pro") ?? false, display })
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
export function useMode() {
	const [preferred, save] = useContext(ModeContext)
	const mode = useSearch({ strict: false }).mode ?? (preferred.pro ? "pro" : "simple")
	return { mode, preferred, save, setPreferred: (pro: boolean) => save({ ...preferred, pro }) }
}

const options = ["spark", "compact", "wide", "columns"] as const
export function useDisplay(source: SourceId) {
	const { mode, preferred, save } = useMode()
	const settings = new URLSearchParams(preferred.display)
	const key = (name: string) => mode + "." + (name === "columns" ? source + "." : "") + name
	const values = Object.fromEntries(
		options.flatMap((option) => {
			const value = settings.get(key(option))
			return value === null ? [] : [[option, option === "columns" ? value : value === "true"]]
		}),
	)
	function remember(patch: TableSearch) {
		for (const option of options) {
			if (!(option in patch)) continue
			if (patch[option] === undefined) settings.delete(key(option))
			else settings.set(key(option), String(patch[option]))
		}
		const display = settings.toString()
		document.cookie = "display=" + display + "; Max-Age=31536000; Path=/; SameSite=Lax"
		save({ ...preferred, display })
	}
	return { defaults: { ...validateTableSearch(values), mode }, remember }
}
