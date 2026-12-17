import { TanStackDevtools } from "@tanstack/react-devtools"
import type { QueryClient } from "@tanstack/react-query"
import { ReactQueryDevtoolsPanel } from "@tanstack/react-query-devtools"
import { createRootRouteWithContext, HeadContent, Link, Scripts } from "@tanstack/react-router"
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools"
import type { ReactNode } from "react"

import { TooltipProvider } from "#/components/ui/tooltip"
import { SourceNav } from "#/web/components/SourceNav.tsx"
import { labels as l } from "#/web/labels.ts"
import { restorePrefs } from "#/web/prefs.ts"

import appCss from "../styles.css?url"

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
	head: () => ({
		meta: [
			{ charSet: "utf-8" },
			{ name: "viewport", content: "width=device-width, initial-scale=1" },
			{ title: "FundStats" },
			{ name: "description", content: "Ranked returns of mBank investment funds and top cryptocurrencies." },
		],
		links: [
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
	return (
		<html lang="en" suppressHydrationWarning>
			<head>
				<script>{restorePrefs}</script>
				<HeadContent />
			</head>
			<body>
				<TooltipProvider>
					<SourceNav />
					<main>{children}</main>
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
