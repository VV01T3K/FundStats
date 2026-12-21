const options = ["dark", "sidebar", "learned", "pro", "drag"] as const

export const restorePrefs = `{
const preferences=document.cookie.split("; ").find(item=>item.startsWith("prefs="))?.slice(6).split(".")??[];
for(const key of ${JSON.stringify(options)}) if(preferences.includes(key))document.documentElement.classList.add(key);
}`

export function setPref(key: (typeof options)[number], enabled?: boolean) {
	const classes = document.documentElement.classList
	classes.toggle(key, enabled ?? !classes.contains(key))
	document.cookie = `prefs=${options.filter((k) => classes.contains(k)).join(".")}; Max-Age=31536000; Path=/; SameSite=Lax`
}
