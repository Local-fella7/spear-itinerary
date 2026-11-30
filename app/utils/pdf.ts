/**
 * Escape a string for safe interpolation inside a CSS `content: "..."` rule
 * injected via `<style>`. Also escapes `<` and `>` so untrusted API text can
 * never break out of a `<style>` tag.
 */
export const cssString = (s: string) =>
  s
    .replace(/[\\"]/g, '\\$&')
    .replace(/</g, '\\3c ')
    .replace(/>/g, '\\3e ')
    .replace(/\s+/g, ' ')
    .trim()
