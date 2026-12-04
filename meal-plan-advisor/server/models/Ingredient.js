import mongoose from 'mongoose'
const ingredientSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, required: true }, vegetarian: { type: Boolean, required: true },
  nutritionPer100g: { calories: { type: Number, min: 0, required: true }, protein: { type: Number, min: 0, required: true }, carbohydrates: { type: Number, min: 0, required: true }, fat: { type: Number, min: 0, required: true } },
  allergens: { type: [String], default: null },
  pricePer100g: { type: Number, min: 0 }, currency: { type: String, default: 'USD' },
  dataSource: String, verified: { type: Boolean, default: false }, active: { type: Boolean, default: true },
}, { timestamps: true })
export default mongoose.model('Ingredient', ingredientSchema)
