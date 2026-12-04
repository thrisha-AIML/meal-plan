import mongoose from 'mongoose'
const schema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true, index: true },
  state: { type: mongoose.Schema.Types.Mixed, required: true },
  schemaVersion: { type: Number, default: 1 },
}, { timestamps: true, minimize: false })
export default mongoose.model('GlobalState', schema)
