import 'dotenv/config'
import mongoose from 'mongoose'
import Ingredient from '../models/Ingredient.js'
import { INGREDIENTS } from '../../src/data.js'
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required')
await mongoose.connect(process.env.MONGODB_URI)
const docs = INGREDIENTS.map(i => ({ code: i.id, name: i.name, category: i.cat, vegetarian: i.veg, nutritionPer100g: { calories: i.kcal, protein: i.p, carbohydrates: i.c, fat: i.f }, allergens: i.allergens, pricePer100g: i.price, currency: 'USD', dataSource: 'Bundled demonstration dataset', verified: false }))
for (const doc of docs) await Ingredient.updateOne({ code: doc.code }, { $set: doc }, { upsert: true })
console.log(`Seeded ${docs.length} demonstration ingredients (all marked unverified).`)
await mongoose.disconnect()
