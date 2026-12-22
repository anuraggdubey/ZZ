// The first suggested counter is two coins higher unless only one coin fits.
// Clamp to this round's spending limit, including the Squad War reserve.
export function suggestedTotals(lead: number, limit: number): number[] {
  if (limit <= lead) return []
  const totals = [2, 4, 7, 12].map((raise) => Math.min(lead + raise, limit))
  return [...new Set(totals)]
}
