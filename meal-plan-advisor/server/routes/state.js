import { Router } from 'express'
import GlobalState from '../models/GlobalState.js'
const router = Router()
router.get('/', async (_req, res) => {
  const doc = await GlobalState.findOne({ key: 'main' }).lean()
  res.json({ state: doc?.state || null, updatedAt: doc?.updatedAt || null })
})
router.put('/', async (req, res) => {
  const state = req.body?.state
  if (!state || typeof state !== 'object' || Array.isArray(state) || !Array.isArray(state.plan) || state.plan.length > 30) return res.status(400).json({ error: 'Invalid meal plan state.' })
  for (const meal of state.plan) {
    if (!meal || typeof meal.name !== 'string' || meal.name.length > 100 || !Array.isArray(meal.items) || meal.items.length > 100) return res.status(400).json({ error: 'Invalid meal entry.' })
    for (const item of meal.items) if (typeof item.id !== 'string' || !Number.isFinite(item.g) || item.g <= 0 || item.g > 5000) return res.status(400).json({ error: 'Invalid ingredient quantity.' })
  }
  if (JSON.stringify(state).length > 500_000) return res.status(413).json({ error: 'Meal plan data is too large.' })
  const doc = await GlobalState.findOneAndUpdate({ key: 'main' }, { $set: { state, schemaVersion: 1 } }, { upsert: true, new: true, runValidators: true })
  res.json({ saved: true, updatedAt: doc.updatedAt })
})
export default router
