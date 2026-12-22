import { MorphIcon as Morph, type MorphIconProps } from "morphicons/react"

/** An icon that turns into the next one when `icon` changes. Its icons come from `lucide`, as data. */
export function MorphIcon(props: Pick<MorphIconProps, "icon" | "label">) {
	return <Morph reducedMotion="user" {...props} />
}
