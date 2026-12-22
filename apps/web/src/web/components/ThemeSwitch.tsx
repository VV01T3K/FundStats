import { Check, FileUp, Moon, Palette, Sun, X } from "lucide-react"
import { Popover } from "radix-ui"
import { type MouseEvent, useRef, useState } from "react"
import { flushSync } from "react-dom"

import { labels as l } from "../labels.ts"
import { useMode } from "../mode.ts"
import { base, type Look, packTheme, presets, readOmarchy, roles, type Theme } from "../theme.ts"

/** Repaints the page in a circle that grows from the button. Without support, or motion, it just changes. */
function ripple({ currentTarget }: MouseEvent<HTMLElement>, change: () => void) {
	if (!document.startViewTransition) return change()
	const box = currentTarget.getBoundingClientRect()
	const x = box.left + box.width / 2
	const y = box.top + box.height / 2
	const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
	const { style } = document.documentElement
	style.setProperty("--ripple-from", `circle(0 at ${x}px ${y}px)`)
	style.setProperty("--ripple-to", `circle(${reach}px at ${x}px ${y}px)`)
	document.startViewTransition(() => flushSync(change))
}

export function ThemeSwitch() {
	const { preferred, saveLook } = useMode()
	const { look } = preferred
	const theme = preferred.theme ?? base[look === "dark" ? "dark" : "light"]
	const icons = { light: <Sun />, dark: <Moon />, custom: <Palette /> }
	const item = (value: Look) => ({
		type: "button" as const,
		"aria-pressed": look === value,
		"aria-label": l.themes[value],
		title: l.themes[value],
		onClick: (event: MouseEvent<HTMLElement>) => {
			if (look !== value) ripple(event, () => saveLook(value, value === "custom" ? theme : preferred.theme))
		},
	})
	return (
		<div className="theme-switch" role="group" aria-label={l.theme} data-look={look}>
			<button {...item("light")}>{icons.light}</button>
			<button {...item("dark")}>{icons.dark}</button>
			<Popover.Root>
				<Popover.Trigger {...item("custom")}>{icons.custom}</Popover.Trigger>
				<Popover.Portal>
					<Popover.Content
						align="end"
						sideOffset={8}
						collisionPadding={10}
						className="studio-pop theme-panel"
						aria-label={l.themes.custom}
					>
						<ThemeEditor theme={theme} change={(next) => saveLook("custom", next)} />
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
		</div>
	)
}

function ThemeEditor({ theme, change }: { theme: Theme; change: (theme: Theme) => void }) {
	const file = useRef<HTMLInputElement>(null)
	const [failed, setFailed] = useState(false)
	const current = packTheme(theme)
	return (
		<>
			<div className="between">
				<h2>{l.themes.custom}</h2>
				<Popover.Close aria-label={l.close}>
					<X />
				</Popover.Close>
			</div>
			<div className="presets" role="group" aria-label={l.presets}>
				{presets.map((preset) => (
					<button
						type="button"
						key={preset.name}
						aria-pressed={packTheme(preset.theme) === current}
						style={{ background: preset.theme.canvas, color: preset.theme.ink }}
						onClick={(event) => ripple(event, () => change(preset.theme))}
					>
						<span>
							{(["accent", "gain", "loss"] as const).map((role) => (
								<i key={role} style={{ background: preset.theme[role] }} />
							))}
							{packTheme(preset.theme) === current && <Check />}
						</span>
						{preset.name}
					</button>
				))}
			</div>
			<div className="swatches">
				{roles.map((role) => (
					<label key={role}>
						<input type="color" value={theme[role]} onChange={(e) => change({ ...theme, [role]: e.target.value })} />
						{l.themeRoles[role]}
					</label>
				))}
			</div>
			<p>{failed ? <span role="alert">{l.themeInvalid}</span> : l.themeHint}</p>
			<div className="between panel-footer">
				<button type="button" className="link" onClick={() => file.current?.click()}>
					<FileUp />
					{l.themeImport}
				</button>
				<input
					hidden
					ref={file}
					type="file"
					accept=".toml"
					onChange={async (e) => {
						const picked = e.target.files?.[0]
						e.target.value = ""
						if (!picked) return
						const next = readOmarchy(await picked.text())
						setFailed(!next)
						if (next) change(next)
					}}
				/>
				<Popover.Close className="control primary">{l.done}</Popover.Close>
			</div>
		</>
	)
}
