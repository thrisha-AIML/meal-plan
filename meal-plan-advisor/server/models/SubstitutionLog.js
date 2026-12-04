import mongoose from 'mongoose'
const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  mealId: String, mealName: String, fromIngredient: String, toIngredient: String,
  fromQuantityG: Number, toQuantityG: Number, reason: String,
  nutritionDelta: mongoose.Schema.Types.Mixed, reviewedByProfessional: { type: Boolean, default: false },
}, { timestamps: true })
export default mongoose.model('SubstitutionLog', schema)
