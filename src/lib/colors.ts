// Cover gradient options for trips. Key is stored on the trip.
export interface CoverColor {
  key: string
  gradient: string // tailwind classes
}

export const COVER_COLORS: CoverColor[] = [
  { key: 'teal', gradient: 'from-teal-500 to-emerald-600' },
  { key: 'ocean', gradient: 'from-sky-500 to-indigo-600' },
  { key: 'sunset', gradient: 'from-orange-400 to-pink-600' },
  { key: 'berry', gradient: 'from-fuchsia-500 to-purple-700' },
  { key: 'forest', gradient: 'from-green-500 to-lime-600' },
  { key: 'sand', gradient: 'from-amber-400 to-orange-600' },
  { key: 'rose', gradient: 'from-rose-400 to-red-600' },
  { key: 'slate', gradient: 'from-slate-600 to-slate-800' },
]

export function gradientFor(key: string): string {
  return (COVER_COLORS.find((c) => c.key === key) || COVER_COLORS[0]).gradient
}
