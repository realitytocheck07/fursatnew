// Validation for the table offer, as plain functions (same idea as rules.js) so scripts/check-schemas.mjs runs the exact same code.
// Each returns `true` (ok) or an error message.

export const SLOT_TIMES = ['12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM', '9 PM', '10 PM', '11 PM']
export const SLOT_OPTIONS = SLOT_TIMES.map((t) => ({ title: t, value: t }))

export function wholePercent(v) {
  if (v === undefined || v === null || v === '') return true // `required()` reports missing values
  return Number.isInteger(v) && v >= 0 && v <= 100 ? true : 'Use a whole number from 0 to 100.'
}

export function toNotBeforeFrom(toDate, parent) {
  if (!toDate || !parent?.fromDate) return true
  return toDate >= parent.fromDate ? true : 'Last day must be the same day as First day, or later.'
}

export function knownTimes(list) {
  if (!Array.isArray(list)) return true
  const bad = list.find((t) => !SLOT_TIMES.includes(t))
  return bad ? `"${bad}" is not a table time. Choose from 12 PM to 11 PM.` : true
}

export function noRepeatedTimes(list) {
  if (!Array.isArray(list)) return true
  const seen = new Set()
  for (const o of list) {
    if (!o?.time) continue
    if (seen.has(o.time)) return `${o.time} appears twice. Keep one line per time.`
    seen.add(o.time)
  }
  return true
}
