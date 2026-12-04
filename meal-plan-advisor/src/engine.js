// Rule-based substitution engine. Pure functions, so an ML ranker can replace `suggest` later.
import { DB } from './data.js'
const Z = { kcal: 0, p: 0, c: 0, f: 0 }
export const price = (ing, prices) => prices[ing.id] ?? ing.price
export const nut = (ing, g) => ({ kcal: (ing.kcal * g) / 100, p: (ing.p * g) / 100, c: (ing.c * g) / 100, f: (ing.f * g) / 100 })
export const cost = (ing, g, prices) => (price(ing, prices) * g) / 100
const plus = (a, b) => ({ kcal: a.kcal + b.kcal, p: a.p + b.p, c: a.c + b.c, f: a.f + b.f })
export function mealTotals(meal, prices) {
  let n = Z, cst = 0
  for (const it of meal.items) { const i = DB[it.id]; n = plus(n, nut(i, it.g)); cst += cost(i, it.g, prices) }
  return { ...n, cost: cst }
}
export function planTotals(plan, prices) {
  return plan.reduce((a, m) => { const t = mealTotals(m, prices); return { ...plus(a, t), cost: a.cost + t.cost } }, { ...Z, cost: 0 })
}
// 'blocked' = known conflict, 'unverified' = missing data (never assumed safe), 'safe' = verified-in-demo-data no conflict
export function allergenStatus(ing, restricted) {
  if (ing.allergens === null) return 'unverified'
  return ing.allergens.some((a) => restricted.includes(a)) ? 'blocked' : 'safe'
}
export function suggest({ meal, item, reason, prices, restricted, unavailable, prefs = 'Non-vegetarian' }) {
  const o = DB[item.id], on = nut(o, item.g), oc = cost(o, item.g, prices)
  const inMeal = new Set(meal.items.map((i) => i.id))
  const key = o.cat === 'protein' ? 'p' : 'kcal'
  const ok = [], blocked = []
  for (const c of Object.values(DB)) {
    if (c.id === o.id || inMeal.has(c.id) || unavailable.includes(c.id)) continue
    if ((o.veg || prefs === 'Vegetarian') && !c.veg) continue
    if (c.cat !== o.cat && !(o.cat === 'protein' && c.cat === 'dairy') && !(o.cat === 'grain' && c.cat === 'veg')) continue
    const st = allergenStatus(c, restricted)
    if (st === 'blocked') { if (c.cat === o.cat) blocked.push({ ing: c, why: c.allergens.filter((a) => restricted.includes(a)).join(', ') }); continue }
    if (!c[key]) continue
    const g = Math.round(Math.min(item.g * 2, Math.max(item.g * 0.5, (on[key] / c[key]) * 100)) / 5) * 5 || 5
    const n = nut(c, g), nc = cost(c, g, prices)
    const d = { kcal: n.kcal - on.kcal, p: n.p - on.p, c: n.c - on.c, f: n.f - on.f, cost: nc - oc }
    if (reason === 'Price exceeds budget' && d.cost >= 0) continue
    const dev = ['kcal', 'p', 'c', 'f'].reduce((s, k) => s + Math.min(1, Math.abs(d[k]) / Math.max(on[k], 5)), 0) / 4
    const bud = reason === 'Price exceeds budget' ? Math.min(1, -d.cost / Math.max(oc, 0.01)) : d.cost <= 0 ? 1 : Math.max(0, 1 - d.cost / Math.max(oc, 0.01))
    const score = 40 * (c.cat === o.cat ? 1 : 0.4) + 30 * (1 - dev) + 20 * bud + 10 * (1 - Math.min(1, Math.abs(g / item.g - 1))) - (st === 'unverified' ? 15 : 0)
    const why = [c.cat === o.cat ? `same food group (${c.cat})` : `different group, similar role`, `${key === 'p' ? 'protein' : 'calories'} matched at ${g} g`, d.cost <= 0 ? `saves $${(-d.cost).toFixed(2)}` : `costs $${d.cost.toFixed(2)} more`, st === 'unverified' ? 'allergen data UNVERIFIED' : 'no restricted allergens in demo data']
    ok.push({ ing: c, g, d, st, score: Math.round(score), why: why.join('; ') })
  }
  ok.sort((a, b) => b.score - a.score)
  return { ok: ok.slice(0, 5), blocked: blocked.slice(0, 3) }
}
