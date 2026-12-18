import type { SnapshotRow, SourceStatus } from "@fundstats/shared/api"
import { SOURCES } from "@fundstats/shared/sources"
import { AlertTriangle } from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "#/components/ui/alert"
import { Badge } from "#/components/ui/badge"

import { formatDateTime } from "../format.ts"
import { labels as l } from "../labels.ts"

/** "Data as of" line, plus a visible warning when the source is stale or its last run failed. */
export function SourceStatusBar({
	status,
	rows,
}: {
	readonly status: SourceStatus
	readonly rows: ReadonlyArray<SnapshotRow>
}) {
	const info = SOURCES[status.id]
	const updated = status.lastSuccess?.finishedAt ?? status.lastSuccess?.startedAt
	const failed = status.lastRun?.status === "failed"

	return (
		<div className="space-y-3">
			<div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
				<span>
					{rows.length} {info.kind === "fund" ? l.funds : l.coins}
				</span>
				<span>· {updated ? l.updated + " " + formatDateTime(updated) : l.awaiting}</span>
				<a href={info.homepage} target="_blank" rel="noreferrer" className="underline underline-offset-4">
					{info.name} ({info.currency})
				</a>
				{status.stale ? <Badge variant="destructive">{l.stale}</Badge> : null}
			</div>
			{failed || status.stale ? (
				<Alert variant="destructive">
					<AlertTriangle />
					<AlertTitle>
						{status.lastSuccess === null ? l.noData(info.name) : failed ? l.failed(info.name) : l.old(info.name)}
					</AlertTitle>
					<AlertDescription>
						{failed && status.lastRun?.error ? <p>{status.lastRun.error}</p> : null}
						<p>
							{status.lastSuccess ? l.lastSuccess(formatDateTime(updated ?? status.lastSuccess.startedAt)) : l.retry}
						</p>
					</AlertDescription>
				</Alert>
			) : null}
		</div>
	)
}
