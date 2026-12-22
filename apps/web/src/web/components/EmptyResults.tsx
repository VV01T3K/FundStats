import { labels as l } from "../labels.ts"
import type { Stage } from "../rules.ts"
import { isFilter, isRank } from "../search.ts"
import { clearColumnFilters } from "./ActiveFilters.tsx"
import type { Controls } from "./Controls.tsx"

/** Why the table is empty, and the one click that fills it again. */
export function EmptyResults({
	view,
	rows,
	update,
	stages,
	filteredCount,
}: Controls & { stages: Stage[]; filteredCount: number }) {
	const blocked = stages.find((s) => !s.count && (isRank(s.step.kind) || isFilter(s.step.kind)))
	const clearFilters = () => update({ ...clearColumnFilters, category: undefined, q: undefined })
	return (
		<div className="empty-results" role="status">
			{!rows.length ? (
				l.awaiting
			) : !filteredCount ? (
				<>
					{l.empty}
					<button type="button" className="link" onClick={clearFilters}>
						{l.clear}
					</button>
				</>
			) : blocked ? (
				<>
					{l.noHits} · {blocked.column.header}
					<button
						type="button"
						className="link"
						onClick={() => update({ steps: view.transforms.steps.filter((_, i) => stages[i] !== blocked) })}
					>
						{l.dropStep} {stages.indexOf(blocked) + 1}
					</button>
				</>
			) : (
				<>
					{l.noHighlights}
					<button type="button" className="link" onClick={() => update({ only: undefined })}>
						{l.showUnmarked}
					</button>
				</>
			)}
		</div>
	)
}
