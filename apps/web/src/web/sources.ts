import { KIND_SEGMENT, SOURCE_IDS, SOURCES, type SourceId } from "@fundstats/shared/sources"

export const sourceOrder = SOURCE_IDS
export const sourceParams = (source: SourceId) => ({ kind: KIND_SEGMENT[SOURCES[source].kind], source })
