const options = ["dark", "sidebar", "learned", "pro", "drag"] as const

export const storageKey = "fundstats.views.v1"

export const restorePrefs = `{
const preferences=document.cookie.split("; ").find(item=>item.startsWith("prefs="))?.slice(6).split(".")??[];
for(const key of ${JSON.stringify(options)}) if(preferences.includes(key))document.documentElement.classList.add(key);
const params=new URLSearchParams(location.search);
const mode=params.get("mode")??(preferences.includes("pro")?"pro":"simple");
params.delete("mode");
const view=document.cookie.split("; ").find(item=>item.startsWith("fs-"+mode+"="));
const source=location.pathname.split("/")[2];
if(!params.size&&source&&(!view||view.endsWith("=local"))&&localStorage.getItem("${storageKey}")?.includes('"'+mode+'.'+source+'"'))document.documentElement.classList.add("restoring-view");
}`

export function setPref(key: (typeof options)[number], enabled?: boolean) {
	const classes = document.documentElement.classList
	classes.toggle(key, enabled ?? !classes.contains(key))
	document.cookie = `prefs=${options.filter((k) => classes.contains(k)).join(".")}; Max-Age=31536000; Path=/; SameSite=Lax`
}
