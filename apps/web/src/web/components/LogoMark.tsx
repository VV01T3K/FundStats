import { useId } from "react"

const D =
	"M296 1C477.2 14.3 620 165.4 620 350C620 534.6 477.2 685.7 296 699V766L228 747.8V700H0V150C0 60 60 0 150 0H228V-66L296 -48Z"
const S =
	"M150 77H228V0H270C278.7 0 287.4 0.3 296 1V78.2C369 85.1 433.6 120.8 478.5 173.7H229.3C204.6 173.7 183.6 192.1 180.4 216.6C177.1 241.2 192.6 264.3 216.5 270.8L342.2 304.4C411.7 323.1 460.3 385.9 460.7 457.9C460.7 481.5 455.5 504.7 445.6 526.1C424.2 571.9 378.4 613.9 296 621.8V699C287.4 699.7 278.7 700 270 700H228V623H77V520H301.1C327.1 520 349.1 500.8 352.5 475C355.9 449.2 339.7 424.9 314.6 418.1L186.8 383.9C122.1 366.6 77 307.9 77 240.8V150C77 106.2 106.2 77 150 77Z"

// D and S as one letter, with a dollar sign in it: the D, a smaller D that fills the
// openings of the S, the shadow of the S, then the S. 700 units tall, plus 66 for each
// line end. Colours follow the theme (see .brand svg); favicon.svg is the flat D and S.
export function LogoMark() {
	const id = useId()
	return (
		<svg viewBox="0 -66 620 832" fill="currentColor" aria-hidden="true">
			<defs>
				<linearGradient id={`${id}light`} x1="0.15" y1="0" x2="0.8" y2="1">
					<stop />
					<stop offset="0.5" stopColor="currentColor" />
					<stop offset="1" />
				</linearGradient>
				<filter id={`${id}blur`}>
					<feGaussianBlur stdDeviation="12" />
				</filter>
				<clipPath id={`${id}d`}>
					<path d={D} />
				</clipPath>
			</defs>
			<path d={D} fill={`url(#${id}light)`} />
			<path className="inner" d="M77 240.8V520L200 560H262L296 621.8A273 273 0 0 0 478.5 173.7L400 140L120 120Z" />
			<g className="shadow" clipPath={`url(#${id}d)`}>
				<path d={S} transform="translate(14 18)" filter={`url(#${id}blur)`} />
			</g>
			<path className="s" d={S} />
		</svg>
	)
}
