import 'dotenv/config'
import express from 'express'
import mongoose from 'mongoose'
import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import stateRoutes from './routes/state.js'
import ingredientRoutes from './routes/ingredients.js'

const app = express()
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 4000)
if (!process.env.MONGODB_URI) {
  console.error('Set MONGODB_URI in .env before starting the backend.')
  process.exit(1)
}
app.disable('x-powered-by')
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({ origin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(s => s.trim()) }))
app.use(express.json({ limit: '600kb' }))
app.use('/api/ingredients', ingredientRoutes)
app.use('/api/state', rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: 'draft-7', legacyHeaders: false }), stateRoutes)
app.get('/api/health', (_req, res) => res.json({ ok: true, database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Unexpected server error.' }) })
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  console.log('Connected to MongoDB')
} catch (err) {
  console.error('MongoDB connection failed:', err.message)
  process.exit(1)
}
if (process.env.NODE_ENV === 'production') {
  const dist = path.resolve(__dirname, '../dist')
  app.use(express.static(dist))
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')))
}
app.listen(PORT, () => console.log(`Meal Plan Advisor API listening on port ${PORT}`))
