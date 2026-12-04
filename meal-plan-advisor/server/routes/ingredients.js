import { Router } from 'express'
import Ingredient from '../models/Ingredient.js'
const router = Router()
router.get('/', async (_req, res) => {
  const ingredients = await Ingredient.find({ active: true }).select('-__v').sort({ name: 1 }).lean()
  res.json({ ingredients })
})
export default router
