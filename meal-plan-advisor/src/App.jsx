import { useState, useEffect, useRef } from 'react'
import { DB, INGREDIENTS, ALLERGENS, SAMPLE_PLAN, DEFAULTS, REASONS } from './data'
import { mealTotals, planTotals, allergenStatus, suggest, nut, cost, price } from './engine'

const NAV = ['Dashboard', 'Meal Planner', 'Ingredient Substitution', 'Nutrition Analysis', 'Meal Plan History', 'Settings']
const $ = (n) => '$' + Number(n || 0).toFixed(2)
const sg = (n, d = 0) => (Math.abs(n) < 0.005 ? '0' : (n > 0 ? '+' : '−') + Math.abs(n).toFixed(d))
const aName = (id) => ALLERGENS.find((a) => a[0] === id)?.[1] || id
const KEY = 'msa-v1'
const fresh = () => ({ plan: SAMPLE_PLAN.map((m) => ({ ...m, items: m.items.map((i) => ({ ...i })) })), ...DEFAULTS, targets: { ...DEFAULTS.targets }, prices: { ...DEFAULTS.prices }, restricted: [...DEFAULTS.restricted], unavailable: [...DEFAULTS.unavailable], history: [] })
const load = () => {
  try {
    const saved = localStorage.getItem(KEY)
    return saved ? { ...fresh(), ...JSON.parse(saved) } : fresh()
  } catch { return fresh() }
}
const rows = [['kcal', 'Calories', 'kcal'], ['p', 'Protein', 'g'], ['c', 'Carbohydrates', 'g'], ['f', 'Fat', 'g']]
const status = (a, t) => { if (!t || t < 0) return ['Set a target', 'bg-amber-100 text-amber2']; const r = a / t; return r < 0.9 ? ['Below target', 'bg-amber-100 text-amber2'] : r > 1.1 ? ['Above target', 'bg-amber-100 text-amber2'] : ['On target', 'bg-sage-light text-forest'] }

const Bar = ({ v, t }) => (
  <div className="h-2 bg-neutral-200 rounded"><div className={`h-2 rounded ${t > 0 && v / t > 1.1 ? 'bg-amber-500' : 'bg-forest'}`} style={{ width: (t > 0 ? Math.min(100, (v / t) * 100) : 0) + '%' }} /></div>
)
const Tag = ({ st }) => st === 'blocked' ? <span className="tag bg-red-100 text-red-800">Restricted allergen</span> : st === 'unverified' ? <span className="tag bg-amber-100 text-amber2">Allergens unverified</span> : <span className="tag bg-sage-light text-forest">No restricted allergen</span>

export default function App() {
  const [s, setS] = useState(load)
  const [cloudReady, setCloudReady] = useState(false)
  const cloudLoaded = useRef(false)
  const [page, setPage] = useState('Dashboard')
  const [sel, setSel] = useState(null)
  const [reason, setReason] = useState(REASONS[0])
  const [rej, setRej] = useState([])
  const [last, setLast] = useState(null)
  const [toast, setToast] = useState(null)
  const importRef = useRef(null)
  useEffect(() => {
    let alive = true
    fetch('/api/state').then(r => { if (!r.ok) throw new Error('Could not load shared database state.'); return r.json() })
      .then(data => {
        if (!alive) return
        if (data.state && typeof data.state === 'object') setS({ ...fresh(), ...data.state })
        cloudLoaded.current = true
        setCloudReady(true)
      })
      .catch(() => { if (alive) { cloudLoaded.current = true; setCloudReady(false) } })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* backup export remains available */ }
    if (!cloudLoaded.current) return
    const timer = setTimeout(() => {
      fetch('/api/state', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: s }) })
        .then(r => { if (!r.ok) throw new Error('Database save failed.') })
        .catch(() => setCloudReady(false))
    }, 500)
    return () => clearTimeout(timer)
  }, [s])

  const patch = (o) => setS((p) => ({ ...p, ...o }))
  const say = (msg, bad) => { setToast({ msg, bad }); setTimeout(() => setToast(null), 3500) }
  const T = planTotals(s.plan, s.prices)
  const left = s.targets.budget - T.cost
  const base = planTotals(s.plan, {})
  const attn = []
  s.plan.forEach((m) => m.items.forEach((it) => {
    const i = DB[it.id], st = allergenStatus(i, s.restricted), at = { mealId: m.id, id: i.id }
    if (st === 'blocked') attn.push({ ...at, lvl: 'red', t: `${i.name} in ${m.name} conflicts with a restricted allergen`, reason: REASONS[3] })
    else if (st === 'unverified') attn.push({ ...at, lvl: 'amber', t: `${i.name} in ${m.name} has unverified allergen data`, reason: REASONS[3] })
    if (s.unavailable.includes(i.id)) attn.push({ ...at, lvl: 'amber', t: `${i.name} in ${m.name} is marked unavailable`, reason: REASONS[0] })
    else if (price(i, s.prices) > i.price * 1.2) attn.push({ ...at, lvl: 'amber', t: `${i.name} price is up ${Math.round((price(i, s.prices) / i.price - 1) * 100)}% on ${m.name}`, reason: REASONS[1] })
  }))
  const pick = (a) => { setSel({ mealId: a.mealId, id: a.id }); setReason(a.reason); setRej([]); setLast(null); setPage('Ingredient Substitution') }
  const setPlan = (plan) => patch({ plan })
  const editItem = (mid, idx, fn) => setPlan(s.plan.map((m) => m.id !== mid ? m : { ...m, items: fn(m.items) }))

  const accept = (m, item, c) => {
    const o = DB[item.id]
    const msg = `Replace ${o.name} (${item.g} g) with ${c.ing.name} (${c.g} g) in ${m.name}?\n\n` + (c.st === 'unverified' ? 'WARNING: allergen data for this ingredient is UNVERIFIED.\n\n' : '') + 'Clinical use: an authorized nutrition professional must review this change before it is implemented.'
    if (!window.confirm(msg)) return
    const plan = s.plan.map((x) => x.id !== m.id ? x : { ...x, items: x.items.map((it) => it.id === item.id ? { id: c.ing.id, g: c.g } : it) })
    const entry = { id: Date.now(), ts: new Date().toLocaleString(), meal: m.name, from: o.name, fromG: item.g, to: c.ing.name, toG: c.g, reason, d: c.d, before: s.plan }
    setLast({ before: T, after: planTotals(plan, s.prices), entry })
    patch({ plan, history: [entry, ...s.history] }); setSel(null); say('Substitution applied. Totals updated.')
  }
  const restore = (e) => { if (!Array.isArray(e.before)) return say('This history entry has no restorable snapshot.', true); if (window.confirm('Restore the plan as it was before this substitution?')) { patch({ plan: e.before.map((m) => ({ ...m, items: m.items.map((i) => ({ ...i })) })) }); say('Previous plan restored.') } }
  const exportPlan = () => { const blob = new Blob([JSON.stringify({ app: 'Meal Plan Substitution Advisor', version: 1, exportedAt: new Date().toISOString(), ...s }, null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `meal-plan-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url); say('Meal plan exported.') }
  const importPlan = async (file) => { if (!file) return; try { const data = JSON.parse(await file.text()); if (!Array.isArray(data.plan) || !data.plan.length || !data.plan.every((m) => typeof m.name === 'string' && Array.isArray(m.items) && m.items.every((i) => DB[i.id] && Number.isFinite(i.g) && i.g > 0 && i.g <= 5000))) throw new Error('Invalid meal plan file.'); if (!window.confirm('Import this plan and replace your current plan and settings?')) return; const defaults = fresh(); const clean = { ...defaults, ...data, targets: { ...defaults.targets, ...(data.targets || {}) }, prices: { ...defaults.prices, ...(data.prices || {}) }, restricted: Array.isArray(data.restricted) ? data.restricted.filter((x) => ALLERGENS.some((a) => a[0] === x)) : defaults.restricted, unavailable: Array.isArray(data.unavailable) ? data.unavailable.filter((x) => DB[x]) : defaults.unavailable, history: Array.isArray(data.history) ? data.history : [], prefs: data.prefs === 'Vegetarian' ? 'Vegetarian' : 'Non-vegetarian', plan: data.plan.map((m, idx) => ({ id: String(m.id || `import-${idx}`), slot: String(m.slot || 'Meal').slice(0,40), name: m.name.slice(0,60), items: m.items.map((i) => ({ id: i.id, g: i.g })) })) }; patch(clean); setSel(null); say('Meal plan imported successfully.') } catch (e) { say(e.message || 'Could not read this file.', true) } finally { if (importRef.current) importRef.current.value = '' } }

  const ctx = { s, T, left, base, attn, patch, say, pick, setPlan, editItem, sel, setSel, reason, setReason, rej, setRej, last, accept, restore, go: setPage }
  return (
    <div className="min-h-screen md:flex">
      <nav aria-label="Main" className="md:w-60 md:min-h-screen bg-forest text-white md:fixed md:inset-y-0 flex md:block overflow-x-auto">
        <div className="hidden md:block px-5 py-6 font-serif text-lg leading-tight">Meal Plan<br />Substitution Advisor</div>
        {NAV.map((n) => (
          <button key={n} onClick={() => setPage(n)} aria-current={page === n ? 'page' : undefined}
            className={`block whitespace-nowrap md:w-full text-left px-4 py-3 text-sm md:border-l-4 ${page === n ? 'bg-forest-dark font-bold md:border-sage' : 'md:border-transparent hover:bg-forest-dark/60'}`}>{n}</button>
        ))}
      </nav>
      <main className="flex-1 md:ml-60 p-4 md:p-8 max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4"><div className="text-xs text-neutral-500">No account required · Shared MongoDB storage {cloudReady ? "connected" : "connecting / offline"}</div><div className="flex flex-wrap gap-2"><button className="btn2" onClick={() => window.print()}>Print plan</button><button className="btn2" onClick={exportPlan}>Export backup</button><button className="btn2" onClick={() => importRef.current?.click()}>Import backup</button><input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importPlan(e.target.files?.[0])} /></div></div>
        <div className="text-xs bg-amber-50 border border-amber-200 text-amber2 rounded px-3 py-2 mb-5">Decision-support tool using <b>demonstration data</b>. Substitutions must be reviewed by an authorized nutrition professional before clinical use.</div>
        {page === 'Dashboard' && <Dashboard {...ctx} />}
        {page === 'Meal Planner' && <Planner {...ctx} />}
        {page === 'Ingredient Substitution' && <Substitution {...ctx} />}
        {page === 'Nutrition Analysis' && <Analysis {...ctx} />}
        {page === 'Meal Plan History' && <History {...ctx} />}
        {page === 'Settings' && <Settings {...ctx} reset={() => { if (window.confirm('Reset everything to the sample plan and settings?')) { setS(fresh()); say('Sample data restored.') } }} />}
      </main>
      {toast && <div role="status" className={`fixed bottom-4 right-4 px-4 py-2 rounded-md text-sm shadow-lg text-white ${toast.bad ? 'bg-red-700' : 'bg-forest'}`}>{toast.msg}</div>}
    </div>
  )
}

function Stat({ label, value, sub }) { return <div className="card"><div className="text-xs text-neutral-500">{label}</div><div className="font-serif text-2xl text-forest">{value}</div>{sub && <div className="text-xs text-neutral-500">{sub}</div>}</div> }

function Dashboard({ s, T, left, attn, pick, go, last }) {
  const n = s.plan.filter((m) => m.items.length).length
  return (
    <div className="space-y-5">
      <section className="rounded-lg p-6 text-white bg-gradient-to-br from-forest to-[#3d7a5c]">
        <h1 className="!text-white text-2xl md:text-3xl">Today's meal plan</h1>
        <p className="text-sage-light mt-1 max-w-xl text-sm">{attn.length ? `${attn.length} ingredient${attn.length > 1 ? 's' : ''} need attention. Replace only what has to change; the rest of the plan stays as is.` : 'Everything in the plan is available, in budget and allergen-checked.'}</p>
        <button className="mt-4 px-4 py-2 rounded-md bg-white text-forest font-semibold text-sm hover:bg-sage-light" onClick={() => attn.length ? pick(attn[0]) : go('Ingredient Substitution')}>{attn.length ? 'Fix the first issue' : 'Start a substitution'}</button>
      </section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat label="Meals planned" value={`${n} of ${s.plan.length}`} />
        <Stat label="Calorie target" value={`${s.targets.kcal} kcal`} sub={`Plan: ${Math.round(T.kcal)} kcal`} />
        <Stat label="Estimated cost" value={$(T.cost)} sub={`Budget ${$(s.targets.budget)}`} />
        <Stat label="Budget remaining" value={<span className={left < 0 ? 'text-red-700' : ''}>{sg(left, 2).replace('+', '')}</span>} sub={left < 0 ? 'Over budget' : 'Within budget'} />
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card"><h2 className="text-lg mb-3">Nutritional compliance</h2>
          {rows.map(([k, l, u]) => <div key={k} className="mb-3"><div className="flex justify-between text-sm"><span>{l}: {Math.round(T[k])} / {s.targets[k]} {u}</span><span className={`tag ${status(T[k], s.targets[k])[1]}`}>{status(T[k], s.targets[k])[0]}</span></div><Bar v={T[k]} t={s.targets[k]} /></div>)}
        </div>
        <div className="card"><h2 className="text-lg mb-3">Needs attention</h2>
          {!attn.length && <p className="text-sm text-neutral-500">Nothing flagged. Mark an ingredient unavailable or change a price in Settings to try a substitution.</p>}
          {attn.map((a, i) => <div key={i} className="flex items-center justify-between gap-2 py-2 border-b last:border-0 text-sm"><span className={a.lvl === 'red' ? 'text-red-800' : ''}>{a.t}</span><button className="btn2 shrink-0" onClick={() => pick(a)}>Substitute</button></div>)}
        </div>
      </div>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card"><h2 className="text-lg mb-3">Plan overview</h2>
          {s.plan.map((m) => <div key={m.id} className="py-1.5 text-sm flex justify-between border-b last:border-0"><span><b>{m.slot}</b> · {m.name || 'Untitled'}</span><span className="text-neutral-500">{Math.round(mealTotals(m, s.prices).kcal)} kcal</span></div>)}
        </div>
        <div className="card"><h2 className="text-lg mb-3">Recent substitutions</h2>
          {!s.history.length && <p className="text-sm text-neutral-500">No substitutions yet. They will appear here once you accept one.</p>}
          {s.history.slice(0, 4).map((h) => <div key={h.id} className="text-sm py-1.5 border-b last:border-0">{h.from} → <b>{h.to}</b> <span className="text-neutral-500">({h.meal}, {sg(h.d.cost, 2)} $)</span></div>)}
          {last && <p className="text-xs text-forest mt-2">Last change: cost {$(last.before.cost)} → {$(last.after.cost)}</p>}
        </div>
      </div>
    </div>
  )
}

function Planner({ s, setPlan, editItem, say }) {
  const [add, setAdd] = useState({})
  const num = (v, max) => { const x = Number(v); return Number.isFinite(x) && x > 0 && x <= max ? x : null }
  return (
    <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-2xl">Meal planner</h1><button className="btn" onClick={() => setPlan([...s.plan, { id: `meal-${Date.now()}`, slot: 'Additional meal', name: 'New meal', items: [] }])}>+ Add meal</button></div>
      {s.plan.map((m) => { const t = mealTotals(m, s.prices); return (
        <div key={m.id} className="card">
          <div className="flex flex-wrap gap-2 items-center justify-between mb-2">
            <div className="flex-1 min-w-[200px]"><div className="text-xs text-neutral-500">{m.slot}</div>
              <input className="inp font-semibold" aria-label={`${m.slot} dish name`} placeholder="Dish name" maxLength={60} value={m.name} onChange={(e) => setPlan(s.plan.map((x) => x.id === m.id ? { ...x, name: e.target.value } : x))} /></div>
            <div className="text-xs text-neutral-600">{Math.round(t.kcal)} kcal · P {t.p.toFixed(0)} g · C {t.c.toFixed(0)} g · F {t.f.toFixed(0)} g · {$(t.cost)}</div>
            <div className="flex gap-2"><button className="btn2" onClick={() => { if (window.confirm(`Clear all ingredients from ${m.slot}?`)) setPlan(s.plan.map((x) => x.id === m.id ? { ...x, items: [] } : x)) }}>Clear ingredients</button><button className="btn2 text-red-700" onClick={() => { if (s.plan.length <= 1) return say('Keep at least one meal in your plan.', true); if (window.confirm(`Delete ${m.name || m.slot}?`)) setPlan(s.plan.filter((x) => x.id !== m.id)) }}>Delete meal</button></div>
          </div>
          {!m.items.length && <p className="text-sm text-neutral-500 py-2">No ingredients yet. Add one below.</p>}
          <div className="overflow-x-auto"><table className="w-full text-sm"><tbody>
            {m.items.map((it, idx) => { const i = DB[it.id], n = nut(i, it.g); return (
              <tr key={it.id} className="border-t">
                <td className="py-1.5 pr-2">{i.name} <Tag st={allergenStatus(i, s.restricted)} /></td>
                <td className="w-24"><input type="number" min="1" max="5000" className="inp" aria-label={`${i.name} grams`} value={it.g} onChange={(e) => { const v = num(e.target.value, 5000); v ? editItem(m.id, idx, (a) => a.map((x, j) => j === idx ? { ...x, g: v } : x)) : say('Quantity must be between 1 and 5000 g.', true) }} /></td>
                <td className="px-2 text-neutral-500 whitespace-nowrap">g · {Math.round(n.kcal)} kcal · P{n.p.toFixed(0)} C{n.c.toFixed(0)} F{n.f.toFixed(0)} · {$(cost(i, it.g, s.prices))}</td>
                <td className="text-right"><button className="text-red-700 text-xs underline" onClick={() => editItem(m.id, idx, (a) => a.filter((_, j) => j !== idx))}>Remove</button></td>
              </tr>) })}
          </tbody></table></div>
          <div className="flex gap-2 mt-2 flex-wrap">
            <select className="inp max-w-[220px]" aria-label="Ingredient to add" value={add[m.id]?.id || ''} onChange={(e) => setAdd({ ...add, [m.id]: { ...add[m.id], id: e.target.value } })}>
              <option value="">Add ingredient…</option>{INGREDIENTS.filter((i) => !m.items.some((x) => x.id === i.id)).map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
            <input type="number" min="1" max="5000" placeholder="grams" className="inp max-w-[100px]" aria-label="Grams to add" value={add[m.id]?.g || ''} onChange={(e) => setAdd({ ...add, [m.id]: { ...add[m.id], g: e.target.value } })} />
            <button className="btn" onClick={() => { const a = add[m.id] || {}, g = num(a.g, 5000); if (!a.id || !g) return say('Choose an ingredient and a quantity between 1 and 5000 g.', true); editItem(m.id, 0, (arr) => [...arr, { id: a.id, g }]); setAdd({ ...add, [m.id]: {} }) }}>Add to {m.slot}</button>
          </div>
        </div>) })}
    </div>
  )
}

function Substitution({ s, T, sel, setSel, reason, setReason, rej, setRej, last, accept }) {
  const meal = sel && s.plan.find((m) => m.id === sel.mealId), item = meal?.items.find((i) => i.id === sel.id)
  const res = item ? suggest({ meal, item, reason, prices: s.prices, restricted: s.restricted, unavailable: s.unavailable, prefs: s.prefs }) : null
  const o = item && DB[item.id]
  return (
    <div className="space-y-4"><h1 className="text-2xl">Ingredient substitution</h1>
      <p className="text-sm text-neutral-600">Pick the one ingredient that has to change. Only that ingredient is replaced; every other meal stays untouched.</p>
      {last && <div className="card border-sage"><h2 className="text-lg">Substitution applied</h2>
        <p className="text-sm">{last.entry.from} → <b>{last.entry.to}</b> in {last.entry.meal}.</p>
        <div className="text-sm mt-1">Daily cost {$(last.before.cost)} → <b>{$(last.after.cost)}</b> · Calories {Math.round(last.before.kcal)} → <b>{Math.round(last.after.kcal)}</b> · Protein {Math.round(last.before.p)} → <b>{Math.round(last.after.p)} g</b> · Carbs {Math.round(last.before.c)} → <b>{Math.round(last.after.c)} g</b> · Fat {Math.round(last.before.f)} → <b>{Math.round(last.after.f)} g</b></div></div>}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="card lg:col-span-1"><h2 className="text-lg mb-2">1. Choose ingredient</h2>
          {s.plan.map((m) => <div key={m.id} className="mb-2"><div className="text-xs text-neutral-500">{m.slot}: {m.name}</div>
            <div className="flex flex-wrap gap-1.5 mt-1">{m.items.map((it) => <button key={it.id} onClick={() => { setSel({ mealId: m.id, id: it.id }); setRej([]) }} className={`text-xs rounded-full px-2.5 py-1 border ${sel?.mealId === m.id && sel.id === it.id ? 'bg-forest text-white border-forest' : 'bg-white hover:bg-sage-light'}`}>{DB[it.id].name}</button>)}</div></div>)}
          <h2 className="text-lg mt-4 mb-1">2. Reason</h2>
          <select className="inp" value={reason} onChange={(e) => { setReason(e.target.value); setRej([]) }}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select>
        </div>
        <div className="lg:col-span-2 space-y-3"><h2 className="text-lg">3. Ranked alternatives</h2>
          {!item && <div className="card text-sm text-neutral-500">Select an ingredient on the left to see ranked replacements.</div>}
          {item && <div className="text-sm">Replacing <b>{o.name}</b> ({item.g} g) in <b>{meal.name}</b> · restricted: {s.restricted.length ? s.restricted.map(aName).join(', ') : 'none'}</div>}
          {res?.ok.filter((c) => !rej.includes(c.ing.id)).map((c, idx) => (
            <div key={c.ing.id} className="card">
              <div className="flex flex-wrap justify-between gap-2"><div><span className="text-xs text-neutral-500">#{idx + 1} · score {c.score}</span><div className="font-semibold">{o.name} → {c.ing.name}, {c.g} g</div></div><Tag st={c.st} /></div>
              <div className="grid grid-cols-5 gap-1 text-center text-xs my-2">
                {[['Cost', c.d.cost, 2, '$'], ['Calories', c.d.kcal, 0, ''], ['Protein', c.d.p, 1, ' g'], ['Carbs', c.d.c, 1, ' g'], ['Fat', c.d.f, 1, ' g']].map(([l, v, d, u]) => <div key={l} className="bg-ivory rounded py-1"><div className="text-neutral-500">{l}</div><b>{sg(v, d)}{u}</b></div>)}
              </div>
              <p className="text-xs text-neutral-600">{c.why}.</p>
              {c.st === 'unverified' && <p className="text-xs text-amber2 mt-1">Allergen data is missing for this ingredient. Verify with the product label before use.</p>}
              <div className="flex gap-2 mt-2"><button className="btn" onClick={() => accept(meal, item, c)}>Accept</button><button className="btn2" onClick={() => setRej([...rej, c.ing.id])}>Reject</button></div>
            </div>))}
          {res && !res.ok.filter((c) => !rej.includes(c.ing.id)).length && <div className="card text-sm text-neutral-500">No safe alternatives left. Try another reason, or check unavailable items in Settings.</div>}
          {res?.blocked.length > 0 && <div className="card bg-red-50 border-red-200"><h2 className="text-sm font-semibold text-red-800">Blocked for allergen safety</h2>
            {res.blocked.map((b) => <div key={b.ing.id} className="text-sm text-red-800">{b.ing.name}: contains {b.why.split(', ').map(aName).join(', ')}</div>)}</div>}
        </div>
      </div>
    </div>
  )
}

function Analysis({ s, T }) {
  const maxK = Math.max(...s.plan.map((m) => mealTotals(m, s.prices).kcal), 1)
  const h = s.history[0], prev = h && planTotals(h.before, s.prices)
  return (
    <div className="space-y-4"><h1 className="text-2xl">Nutrition analysis</h1>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card"><h2 className="text-lg mb-3">Target vs. actual</h2>
          {rows.map(([k, l, u]) => <div key={k} className="mb-3"><div className="flex justify-between text-sm"><span>{l}</span><span>{Math.round(T[k])} / {s.targets[k]} {u} <span className={`tag ${status(T[k], s.targets[k])[1]}`}>{status(T[k], s.targets[k])[0]}</span></span></div><Bar v={T[k]} t={s.targets[k]} /></div>)}
          <div className="flex justify-between text-sm"><span>Cost</span><span>{$(T.cost)} / {$(s.targets.budget)}</span></div><Bar v={T.cost} t={s.targets.budget} />
        </div>
        <div className="card"><h2 className="text-lg mb-3">Calories by meal</h2>
          {s.plan.map((m) => { const k = mealTotals(m, s.prices).kcal; return <div key={m.id} className="mb-2 text-sm"><div className="flex justify-between"><span>{m.slot}</span><span>{Math.round(k)} kcal</span></div><div className="h-2 bg-neutral-200 rounded"><div className="h-2 rounded bg-sage" style={{ width: (k / maxK) * 100 + '%' }} /></div></div> })}
        </div>
      </div>
      <div className="card"><h2 className="text-lg mb-2">Change since the last substitution</h2>
        {!h ? <p className="text-sm text-neutral-500">No substitution has been applied yet.</p> :
          <div className="grid grid-cols-5 gap-2 text-center text-sm">{[['Cost', T.cost - prev.cost, 2], ['Calories', T.kcal - prev.kcal, 0], ['Protein', T.p - prev.p, 1], ['Carbs', T.c - prev.c, 1], ['Fat', T.f - prev.f, 1]].map(([l, v, d]) => <div key={l} className="bg-ivory rounded py-2"><div className="text-xs text-neutral-500">{l}</div><b>{sg(v, d)}</b></div>)}</div>}
      </div>
    </div>
  )
}

function History({ s, restore }) {
  return (
    <div className="space-y-3"><h1 className="text-2xl">Meal plan history</h1>
      {!s.history.length && <div className="card text-sm text-neutral-500">No substitutions recorded yet. Accept a replacement and it will be logged here.</div>}
      {s.history.map((h) => <div key={h.id} className="card flex flex-wrap justify-between gap-3 items-center">
        <div className="text-sm"><div className="font-semibold">{h.from} ({h.fromG} g) → {h.to} ({h.toG} g)</div>
          <div className="text-neutral-600">{h.meal} · {h.reason} · {h.ts}</div>
          <div className="text-xs mt-1">Cost {sg(h.d.cost, 2)} $ · {sg(h.d.kcal)} kcal · P {sg(h.d.p, 1)} · C {sg(h.d.c, 1)} · F {sg(h.d.f, 1)}</div></div>
        <button className="btn2" onClick={() => restore(h)}>Restore plan before this change</button></div>)}
    </div>
  )
}

function Settings({ s, patch, say, reset }) {
  const setT = (k, v) => { const x = Number(v); if (!Number.isFinite(x) || x <= 0) return say('Enter a number greater than 0.', true); patch({ targets: { ...s.targets, [k]: x } }) }
  const toggle = (arr, id) => arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]
  return (
    <div className="space-y-4"><h1 className="text-2xl">Settings</h1>
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="card"><h2 className="text-lg mb-2">Nutritional requirements</h2>
          {[['kcal', 'Daily calories (kcal)'], ['p', 'Protein (g)'], ['c', 'Carbohydrates (g)'], ['f', 'Fat (g)'], ['budget', 'Daily meal budget ($)']].map(([k, l]) => <label key={k} className="block text-sm mb-2">{l}<input type="number" min="0.01" step="any" className="inp mt-0.5" value={s.targets[k]} onChange={(e) => setT(k, e.target.value)} /></label>)}
          <label className="block text-sm">Dietary preference<select className="inp mt-0.5" value={s.prefs} onChange={(e) => patch({ prefs: e.target.value })}><option>Non-vegetarian</option><option>Vegetarian</option></select></label>
        </div>
        <div className="card"><h2 className="text-lg mb-2">Restricted allergens</h2>
          <div className="grid grid-cols-2 gap-1.5">{ALLERGENS.map(([id, l]) => <label key={id} className="text-sm flex gap-2"><input type="checkbox" checked={s.restricted.includes(id)} onChange={() => patch({ restricted: toggle(s.restricted, id) })} />{l}</label>)}</div>
          <p className="text-xs text-neutral-500 mt-3">Blocked ingredients are never suggested. Ingredients with missing allergen data are labelled “unverified” and need explicit confirmation.</p>
          <button className="btn2 mt-4" onClick={reset}>Reset to sample data</button>
        </div>
      </div>
      <div className="card"><h2 className="text-lg mb-2">Ingredient prices and availability</h2>
        <p className="text-xs text-neutral-500 mb-2">Prices are per 100 g (demo values). Raise a price to simulate a spike, or mark an item unavailable.</p>
        <div className="overflow-x-auto max-h-96"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-neutral-500"><th>Ingredient</th><th>Base</th><th>Current ($/100 g)</th><th>Unavailable</th></tr></thead><tbody>
          {INGREDIENTS.map((i) => <tr key={i.id} className="border-t"><td className="py-1">{i.name}</td><td>{$(i.price)}</td>
            <td className="w-32"><input type="number" min="0" step="0.01" className="inp" value={price(i, s.prices)} onChange={(e) => { const v = Number(e.target.value); if (!Number.isFinite(v) || v < 0) return say('Price cannot be negative.', true); patch({ prices: { ...s.prices, [i.id]: v } }) }} /></td>
            <td><input type="checkbox" aria-label={`${i.name} unavailable`} checked={s.unavailable.includes(i.id)} onChange={() => patch({ unavailable: toggle(s.unavailable, i.id) })} /></td></tr>)}
        </tbody></table></div>
      </div>
    </div>
  )
}

