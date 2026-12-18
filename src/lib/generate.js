// Local, deterministic recipe formulation. Tomo uses this to build original
// recipes on the spot from whatever ingredients the cook names, so chat and
// the cooking view do not depend only on the 40 bundled recipes. The result
// has the same shape as a recipe in src/data/recipes.js and can be saved to
// the recipe book.
import { INGREDIENT_MAP } from './ingredients.js';
import { newId } from './db.js';

const ACCENTS = ['#ffe7da', '#eaf3ec', '#f2f4ef', '#fff1c9', '#e8eef5'];

function nameOf(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

function titleCase(text) {
  return String(text || '')
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

const METHODS = [
  { key: 'skillet', label: 'Skillet', category: 'Quick bite', time: 15 },
  { key: 'stirfry', label: 'Stir-fry', category: '15-minute supper', time: 15 },
  { key: 'bowl', label: 'Bowl', category: 'Rice bowl', time: 20 },
  { key: 'soup', label: 'Soup', category: 'Soup', time: 25 },
  { key: 'toast', label: 'Toast', category: 'Quick bite', time: 12 },
  { key: 'bake', label: 'Traybake', category: 'Traybake', time: 35 },
  { key: 'curry', label: 'Curry', category: 'One-pot', time: 25 },
  { key: 'salad', label: 'Salad', category: 'No-cook lunch', time: 10 },
];

function pickMethods(ingredients, count) {
  const ids = new Set(ingredients);
  const has = (id) => ids.has(id);
  const candidates = [];
  if (has('olive oil') || has('sesame oil') || has('butter')) candidates.push('skillet', 'stirfry');
  if (has('rice') || has('pasta')) candidates.push('bowl');
  if (has('stock') || has('tomato')) candidates.push('soup');
  if (has('bread') || has('tortilla')) candidates.push('toast');
  if (has('potato') || has('sweet potato') || has('chicken')) candidates.push('bake');
  if (has('curry powder') || has('coconut milk')) candidates.push('curry');
  if (has('cucumber') || has('avocado') || has('lemon')) candidates.push('salad');
  if (candidates.length === 0) candidates.push('skillet', 'bowl');
  // de-dupe while preserving order
  const unique = [...new Set(candidates)];
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push(unique[i % unique.length]);
  }
  // ensure variety: if only one method, rotate through all
  if (new Set(out).size === 1 && count > 1) {
    for (let i = 0; i < count; i += 1) out[i] = METHODS[i % METHODS.length].key;
  }
  return out;
}

function mainNames(ingredients) {
  const mains = ingredients.filter(
    (id) => id !== 'olive oil' && id !== 'sesame oil' && id !== 'salt' && id !== 'water'
  );
  const list = (mains.length > 0 ? mains : ingredients).slice(0, 2);
  return list.map(nameOf);
}

function stepsFor(method, ingredients, names) {
  const hasOil = ingredients.includes('olive oil') || ingredients.includes('sesame oil');
  const oilId = ingredients.includes('sesame oil') ? 'sesame oil' : 'olive oil';
  const eggish = ingredients.includes('egg');
  const riceish = ingredients.includes('rice');
  const steps = [];
  switch (method) {
    case 'skillet':
      steps.push(
        hasOil
          ? `Heat a little ${nameOf(oilId).toLowerCase()} in a pan over medium heat.`
          : 'Warm a non-stick pan over medium heat.'
      );
      if (eggish) steps.push('Crack the eggs into a bowl and beat them with a pinch of salt.');
      steps.push(
        `Add ${names.join(', ').toLowerCase()} to the pan and cook, stirring, until heated through.`
      );
      steps.push('Season to taste, then serve hot.');
      break;
    case 'stirfry':
      steps.push('Heat a wide pan or wok over high heat until smoking.');
      if (hasOil) steps.push(`Add a splash of ${nameOf(oilId).toLowerCase()} and swirl to coat.`);
      steps.push(`Toss in ${names.join(', ').toLowerCase()} and stir-fry for 4 to 5 minutes.`);
      steps.push('Season with soy sauce or salt, then serve straight away.');
      break;
    case 'bowl':
      if (riceish) steps.push('Cook the rice until tender, then let it cool slightly.');
      steps.push(`Warm ${names.join(', ').toLowerCase()} in a pan with a little oil.`);
      steps.push('Spoon over the rice or noodles and toss to combine.');
      steps.push('Finish with spring onion or herbs if you have them, then serve.');
      break;
    case 'soup':
      steps.push('Warm a little oil in a pot and soften any onion or garlic for 3 minutes.');
      steps.push(`Add ${names.join(', ').toLowerCase()} with enough stock or water to cover.`);
      steps.push('Simmer for 15 minutes until everything is tender.');
      steps.push('Season well and serve hot, with bread if you have it.');
      break;
    case 'toast':
      steps.push('Toast the bread until golden and crisp.');
      steps.push(`Top with ${names.join(', ').toLowerCase()} while still hot.`);
      if (ingredients.includes('cheese')) steps.push('Add cheese and grill for 2 minutes until melted.');
      steps.push('Season and serve straight away.');
      break;
    case 'bake':
      steps.push('Heat the oven to 200 C / 400 F.');
      steps.push(`Toss ${names.join(', ').toLowerCase()} with oil, salt and pepper on a tray.`);
      steps.push('Roast for 25 to 30 minutes, turning once, until golden.');
      steps.push('Serve hot, with a squeeze of lemon if you have it.');
      break;
    case 'curry':
      steps.push('Warm oil in a pot and cook onion and garlic for 4 minutes.');
      if (ingredients.includes('curry powder')) steps.push('Stir in the curry powder for 1 minute until fragrant.');
      steps.push(`Add ${names.join(', ').toLowerCase()} with coconut milk or stock.`);
      steps.push('Simmer for 15 minutes until thick, then serve over rice.');
      break;
    case 'salad':
      steps.push(`Chop ${names.join(', ').toLowerCase()} into bite-sized pieces.`);
      steps.push('Toss with a squeeze of lemon, a little oil and salt.');
      steps.push('Add any herbs or cheese you have, then serve fresh.');
      break;
    default:
      steps.push(`Cook ${names.join(', ').toLowerCase()} in a pan until heated through.`);
      steps.push('Season to taste and serve hot.');
  }
  if (riceish && method !== 'bowl') {
    steps.splice(1, 0, 'If using rice, make sure it is cooked before adding.');
  }
  return steps.slice(0, 8);
}

function buildRecipe(ingredients, methodKey, order) {
  const method = METHODS.find((m) => m.key === methodKey) || METHODS[0];
  const names = mainNames(ingredients);
  const title = titleCase(`${names.join(' ')} ${method.label}`);
  const steps = stepsFor(method.key, ingredients, names);
  const now = new Date().toISOString();
  return {
    id: `generated-${newId()}`,
    title,
    description: `A ${method.label.toLowerCase()} Nib put together from ${names.join(', ').toLowerCase()}.`,
    emoji: '',
    accent: ACCENTS[order % ACCENTS.length],
    category: method.category,
    time: method.time,
    serves: 2,
    level: 'Easy',
    ingredients: [...new Set(ingredients)],
    steps,
    learned: false,
    generated: true,
    generatedAt: now,
    createdAt: now,
  };
}

export function formulateRecipe(ingredientIds, order = 0, variant = 0) {
  const ids = [...new Set((ingredientIds || []).filter(Boolean))];
  if (ids.length === 0) return null;
  const methods = pickMethods(ids, 1);
  return buildRecipe(ids, methods[variant % methods.length], order);
}

export function formulateRecipePool(ingredientIds, count = 3) {
  const ids = [...new Set((ingredientIds || []).filter(Boolean))];
  if (ids.length === 0) return [];
  const methodKeys = pickMethods(ids, count);
  // expand to requested count with variety
  const keys = [];
  for (let i = 0; i < count; i += 1) {
    keys.push(methodKeys[i % methodKeys.length]);
  }
  // rotate to avoid duplicates
  const uniqueMethods = [...new Set(METHODS.map((m) => m.key))];
  let idx = 0;
  while (new Set(keys).size < Math.min(count, uniqueMethods.length) && idx < uniqueMethods.length) {
    if (!keys.includes(uniqueMethods[idx])) keys[keys.length - 1] = uniqueMethods[idx];
    idx += 1;
  }
  const out = [];
  keys.forEach((key, i) => {
    const recipe = buildRecipe(ids, key, i);
    if (recipe) out.push(recipe);
  });
  // de-dupe by title
  const seen = new Set();
  return out.filter((r) => {
    if (seen.has(r.title)) return false;
    seen.add(r.title);
    return true;
  });
}

export function formulateFromText(text) {
  const lower = String(text || '').toLowerCase();
  const found = [];
  for (const [id, item] of Object.entries(INGREDIENT_MAP)) {
    if (lower.includes(id) || lower.includes(item.name.toLowerCase())) {
      if (!found.includes(id)) found.push(id);
    }
  }
  if (/\\boil\\b/.test(lower) && !found.includes('olive oil')) found.push('olive oil');
  if (/\\beggs?\\b/.test(lower) && !found.includes('egg')) found.push('egg');
  return formulateRecipe(found);
}