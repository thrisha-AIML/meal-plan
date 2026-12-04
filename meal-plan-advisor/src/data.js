// DEMONSTRATION DATA: approximate values per 100 g (cooked/ready-to-eat where noted). NOT verified clinical data.
// allergens: [] = none expected (demo), null = UNVERIFIED (treated as needing confirmation), never assumed safe.
export const ALLERGENS = [
  ['peanuts', 'Peanuts'], ['tree_nuts', 'Tree nuts'], ['milk', 'Milk'], ['eggs', 'Eggs'],
  ['soy', 'Soy'], ['wheat', 'Wheat/gluten'], ['fish', 'Fish'], ['shellfish', 'Shellfish'],
]
const I = (id, name, cat, veg, kcal, p, c, f, price, allergens) => ({ id, name, cat, veg, kcal, p, c, f, price, allergens })
export const INGREDIENTS = [
  I('chicken', 'Chicken breast', 'protein', false, 165, 31, 0, 3.6, 0.9, []),
  I('paneer', 'Paneer', 'protein', true, 265, 18, 1.2, 20, 1.1, ['milk']),
  I('tofu', 'Tofu (firm)', 'protein', true, 76, 8, 1.9, 4.8, 0.6, ['soy']),
  I('egg', 'Egg (boiled)', 'protein', true, 143, 13, 0.7, 9.5, 0.45, ['eggs']),
  I('tilapia', 'Tilapia', 'protein', false, 96, 20, 0, 1.7, 0.95, ['fish']),
  I('shrimp', 'Shrimp', 'protein', false, 99, 24, 0.2, 0.3, 1.6, ['shellfish']),
  I('soychunks', 'Soy chunks (cooked)', 'protein', true, 120, 18, 11, 0.2, 0.35, ['soy']),
  I('dal', 'Lentils (cooked)', 'protein', true, 116, 9, 20, 0.4, 0.25, []),
  I('chickpea', 'Chickpeas (cooked)', 'protein', true, 164, 8.9, 27, 2.6, 0.3, []),
  I('turkey', 'Turkey breast', 'protein', false, 135, 30, 0, 1.0, 1.0, []),
  I('rice', 'White rice (cooked)', 'grain', true, 130, 2.7, 28, 0.3, 0.15, []),
  I('brownrice', 'Brown rice (cooked)', 'grain', true, 112, 2.3, 23, 0.8, 0.2, []),
  I('quinoa', 'Quinoa (cooked)', 'grain', true, 120, 4.4, 21, 1.9, 0.55, []),
  I('oats', 'Rolled oats (dry)', 'grain', true, 389, 17, 66, 6.9, 0.35, null),
  I('ragi', 'Ragi / finger millet flour', 'grain', true, 328, 7.3, 72, 1.3, 0.3, null),
  I('bread', 'Whole wheat bread', 'grain', true, 247, 13, 41, 3.4, 0.4, ['wheat']),
  I('potato', 'Potato (boiled)', 'grain', true, 87, 1.9, 20, 0.1, 0.12, []),
  I('sweetpotato', 'Sweet potato (boiled)', 'grain', true, 86, 1.6, 20, 0.1, 0.18, []),
  I('spinach', 'Spinach', 'veg', true, 23, 2.9, 3.6, 0.4, 0.3, []),
  I('broccoli', 'Broccoli', 'veg', true, 34, 2.8, 7, 0.4, 0.35, []),
  I('carrot', 'Carrot', 'veg', true, 41, 0.9, 10, 0.2, 0.1, []),
  I('beans', 'Green beans', 'veg', true, 31, 1.8, 7, 0.2, 0.2, []),
  I('banana', 'Banana', 'fruit', true, 89, 1.1, 23, 0.3, 0.12, []),
  I('apple', 'Apple', 'fruit', true, 52, 0.3, 14, 0.2, 0.25, []),
  I('orange', 'Orange', 'fruit', true, 47, 0.9, 12, 0.1, 0.2, []),
  I('milk', 'Milk (whole)', 'dairy', true, 61, 3.2, 4.8, 3.3, 0.1, ['milk']),
  I('yogurt', 'Greek yogurt', 'dairy', true, 59, 10, 3.6, 0.4, 0.3, ['milk']),
  I('soymilk', 'Soy milk', 'dairy', true, 54, 3.3, 6, 1.8, 0.12, ['soy']),
  I('oatmilk', 'Oat milk', 'dairy', true, 48, 1, 7, 1.5, 0.14, null),
  I('almonds', 'Almonds', 'nuts', true, 579, 21, 22, 50, 1.2, ['tree_nuts']),
  I('peanuts', 'Peanuts', 'nuts', true, 567, 26, 16, 49, 0.5, ['peanuts']),
  I('pumpkinseeds', 'Pumpkin seeds', 'nuts', true, 559, 30, 11, 49, 0.9, []),
  I('oliveoil', 'Olive oil', 'fat', true, 884, 0, 0, 100, 0.8, []),
]
export const DB = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]))
export const REASONS = ['Ingredient unavailable', 'Price exceeds budget', 'Seasonal shortage', 'Patient preference']
const M = (id, slot, name, items) => ({ id, slot, name, items: items.map(([id, g]) => ({ id, g })) })
export const SAMPLE_PLAN = [
  M('m1', 'Breakfast', 'Oats & banana bowl', [['oats', 50], ['milk', 200], ['banana', 100], ['almonds', 15]]),
  M('m2', 'Morning Snack', 'Fruit & yogurt', [['yogurt', 150], ['apple', 150]]),
  M('m3', 'Lunch', 'Chicken, rice & vegetables', [['chicken', 150], ['rice', 200], ['broccoli', 100], ['carrot', 60], ['oliveoil', 8]]),
  M('m4', 'Evening Snack', 'Chickpea & seed mix', [['chickpea', 100], ['pumpkinseeds', 20]]),
  M('m5', 'Dinner', 'Lentil paneer bowl', [['paneer', 80], ['dal', 200], ['spinach', 100], ['brownrice', 150], ['oliveoil', 5]]),
]
export const DEFAULTS = {
  targets: { kcal: 2200, p: 130, c: 280, f: 70, budget: 6.5 },
  restricted: ['peanuts', 'shellfish'],
  prefs: 'Non-vegetarian',
  prices: { chicken: 1.45 }, // demo price spike (base 0.90)
  unavailable: [],
}
