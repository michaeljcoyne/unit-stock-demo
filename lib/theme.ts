/** Where the theme toggle stores an explicit choice. Absent means "follow the system". */
export const THEME_STORAGE_KEY = "unit-stock-theme";

/**
 * Runs in <head> before first paint: applies a stored theme so a dark choice never flashes
 * light. Kept tiny and dependency-free because it is inlined into every page.
 */
export const themeInitScript = `try{var t=localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
