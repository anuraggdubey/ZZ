import test from 'node:test'
import assert from 'node:assert/strict'
import { suggestedTotals } from '../src/bidSuggestions.ts'

test('Counter suggestions show totals, capped by this round’s spendable coins', () => {
  assert.deepEqual(suggestedTotals(8, 98), [10, 12, 15, 20])
  assert.deepEqual(suggestedTotals(8, 13), [10, 12, 13])
  assert.deepEqual(suggestedTotals(97, 98), [98])
  assert.deepEqual(suggestedTotals(98, 98), [])
  assert.deepEqual(suggestedTotals(100, 7), [])
  for (let lead = 1; lead <= 100; lead++) {
    for (let limit = 1; limit <= 100; limit++) {
      const options = suggestedTotals(lead, limit)
      assert.equal(options.length > 0, limit > lead)
      assert.ok(options.every((total, i) => total > (options[i - 1] ?? lead) && total <= limit))
    }
  }
})
