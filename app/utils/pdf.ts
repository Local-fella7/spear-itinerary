/** Escape a value for use inside a CSS string, e.g. `content: "…"` in an @page margin box. */
export const cssString = (s: string) => s.replace(/[\\"]/g, '\\$&').replace(/\s+/g, ' ')
