import { TanStackDevtools } from "@tanstack/react-devtools"
import type { QueryClient } from "@tanstack/react-query"
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools"
import { createRootRouteWithContext, HeadContent, Link, Scripts } from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"
import type { ReactNode } from "react"

import { TooltipProvider } from "#/components/ui/tooltip"
import { SourceNav } from "#/web/components/SourceNav.tsx"
import { labels as l } from "#/web/labels.ts"
import { ModeContext, loadMode, usePreferences } from "#/web/mode.ts"
import { restorePrefs } from "#/web/prefs.ts"
import { palette } from "#/web/theme.ts"

import appCss from "../styles.css?url"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	loader: async () => ({ preferences: await loadMode() }),
	staleTime: Infinity,
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "FundStats" },
			{ name: "description", content: "Ranked returns of mBank investment funds and top cryptocurrencies." },
		],
		links: [
			...["latin", "latin-ext"].map((set) => ({
				rel: "preload",
				as: "font",
				type: "font/woff2",
				href: `/fonts/dm-sans-${set}-wght-normal.woff2`,
				crossOrigin: "anonymous" as const,
			})),
			{ rel: "stylesheet", href: appCss },
			{ rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
		],
	}),
	shellComponent: RootDocument,
	notFoundComponent: () => (
		<div className="py-16 text-center">
			<p className="text-lg font-medium">{l.notFound}</p>
			<Link to="/" className="mt-2 inline-block text-sm underline underline-offset-4">
				{l.home}
			</Link>
		</div>
	),
})

function RootDocument({ children }: { children: ReactNode }) {
	const preference = usePreferences(Route.useLoaderData().preferences)
	const [state] = preference
	return (
		<html
			lang="en"
			style={state.look === "custom" && state.theme ? palette(state.theme) : undefined}
			suppressHydrationWarning
		>
			<head>
				<script>{restorePrefs}</script>
				<HeadContent />
			</head>
			<body>
				<TooltipProvider>
					<ModeContext value={preference}>
						<SourceNav />
						<main>{children}</main>
					</ModeContext>
					<footer>
						{l.notice} <a href="/api/docs">{l.API}</a>
					</footer>
				</TooltipProvider>
				{import.meta.env.DEV ? (
					<TanStackDevtools
						config={{ position: "bottom-right" }}
						plugins={[
							{ name: "TanStack Router", render: <TanStackRouterDevtoolsPanel /> },
							{ name: "TanStack Query", render: <ReactQueryDevtoolsPanel /> },
						]}
					/>
				) : null}
				<Scripts />
			</body>
		</html>
	)
}
