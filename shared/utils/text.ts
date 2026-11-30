/**
 * Shared text, date, and geography helpers used across both server normalization
 * and client/PDF presentation layers so formatting logic lives in one place.
 */

/** Convert a string to readable Title Case (preserving separators like spaces, hyphens, and parentheses). */
export const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (_, p, c) => p + c.toUpperCase())

/**
 * Normalize either `DD/MM/YYYY` or `YYYY-MM-DD` to ISO `YYYY-MM-DD`.
 * Returns `null` for non-date strings (e.g. `"TBA"` or empty values).
 */
export function toIsoDate(s: string): string | null {
  const v = s.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v
  const dmy = v.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`
  return null
}

/**
 * Detect Zanzibar island / airport stop names so route maps can render a flight arc
 * instead of a driving line when crossing between the mainland and Zanzibar.
 */
export const isZanzibarStop = (name: string) =>
  /\bzanzibar\b|\bstone town\b|\bnungwi\b|\bkendwa\b|\bpaje\b|\bjambiani\b|\bkiwengwa\b|\babeid amani karume\b|\bznz\b/i.test(
    name,
  )
