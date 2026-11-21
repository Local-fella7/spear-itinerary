export interface Brand {
  name: string
  short: string
  initials: string
  tagline: string
  email: string
  phone: string
  website: string
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (_, p, c) => p + c.toUpperCase())

/**
 * White-label branding keyed by the agent code in the API URL.
 * Add an entry per agent; unknown agents fall back to a name derived from the code.
 */
const BRANDS: Record<string, Brand> = {
  WARRIORS: {
    name: 'Mountain Warriors Tours & Safaris',
    short: 'Mountain Warriors',
    initials: 'MW',
    tagline: '',
    email: '',
    phone: '',
    website: '',
  },
}

export function getBrand(agent: string): Brand {
  const known = BRANDS[agent.toUpperCase()]
  if (known) return known
  const name = titleCase(agent.replace(/[-_]+/g, ' '))
  return {
    name,
    short: name,
    initials: name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    tagline: '',
    email: '',
    phone: '',
    website: '',
  }
}
