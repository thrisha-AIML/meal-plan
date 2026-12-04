import test from 'node:test'
import assert from 'node:assert/strict'
import { DB, SAMPLE_PLAN, DEFAULTS } from '../src/data.js'
import { allergenStatus, mealTotals, planTotals, suggest } from '../src/engine.js'

test('meal and plan totals are finite and non-negative', () => {
  const meal = SAMPLE_PLAN[0]
  const totals = mealTotals(meal, DEFAULTS.prices)
  assert.ok(Number.isFinite(totals.kcal) && totals.kcal > 0)
  assert.ok(Number.isFinite(totals.cost) && totals.cost >= 0)
  assert.equal(planTotals([meal], DEFAULTS.prices).kcal, totals.kcal)
})

test('restricted allergens are blocked and missing data is unverified', () => {
  assert.equal(allergenStatus(DB.shrimp, ['shellfish']), 'blocked')
  assert.equal(allergenStatus(DB.oats, []), 'unverified')
  assert.equal(allergenStatus(DB.chicken, ['peanuts']), 'safe')
})

test('substitution excludes restricted allergens and unavailable ingredients', () => {
  const meal = SAMPLE_PLAN[2]
  const item = meal.items.find((x) => x.id === 'chicken')
  const result = suggest({ meal, item, reason: 'Ingredient unavailable', prices: DEFAULTS.prices, restricted: ['shellfish'], unavailable: ['turkey'] })
  assert.ok(result.ok.every((candidate) => candidate.ing.id !== 'shrimp' && candidate.ing.id !== 'turkey'))
  assert.ok(result.blocked.some((candidate) => candidate.ing.id === 'shrimp'))
})

test('vegetarian preference never recommends meat or fish', () => {
  const meal = SAMPLE_PLAN[2]
  const item = meal.items.find((x) => x.id === 'chicken')
  const result = suggest({ meal, item, reason: 'Patient preference', prices: DEFAULTS.prices, restricted: [], unavailable: [], prefs: 'Vegetarian' })
  assert.ok(result.ok.every((candidate) => candidate.ing.veg))
})
