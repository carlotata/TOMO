// Local, deterministic recipe formulation. Tomo uses this to build an original
// recipe on the spot from whatever ingredients the cook names, so chat and the
// cooking view do not depend only on the 40 bundled recipes. The result has
// the same shape as a recipe in src/data/recipes.js and can be saved to the
// recipe book.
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
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

// Build a simple, honest recipe from the named ingredients. Steps are generic
// but reference the real ingredients, so nothing is invented out of thin air.
export function formulateRecipe(ingredientIds, order = 0) {
  const ids = [...new Set((ingredientIds || []).filter(Boolean))];
  if (ids.length === 0) return null;

  const names = ids.map(nameOf);
  const title = `${names.map((name) => name.toUpperCase()).join(' + ')} FRY`.slice(0, 60);
  const hasOil = ids.includes('olive oil') || ids.includes('sesame oil');
  const oilId = ids.includes('sesame oil') ? 'sesame oil' : 'olive oil';
  const eggish = ids.includes('egg');

  const steps = [];
  if (hasOil || ids.includes('butter')) {
    steps.push(`Heat a little ${hasOil ? nameOf(oilId).toLowerCase() : 'oil'} in a pan over medium heat.`);
  } else {
    steps.push('Warm a non-stick pan over medium heat.');
  }
  if (eggish) {
    steps.push('Crack the eggs into a bowl and beat them with a pinch of salt.');
  }
  const mains = ids.filter((id) => id !== 'olive oil' && id !== 'sesame oil' && id !== 'salt');
  if (mains.length > 0) {
    steps.push(`Add ${names.filter((_, i) => ids[i] !== 'olive oil' && ids[i] !== 'sesame oil').join(', ').toLowerCase()} to the pan and cook, stirring, until heated through.`);
  }
  steps.push('Season to taste, then serve hot.');
  if (ids.includes('rice')) steps.splice(2, 0, 'If using rice, make sure it is cooked and cooled before frying.');

  const now = new Date().toISOString();
  return {
    id: `generated-${newId()}`,
    title: titleCase(title.toLowerCase()).toUpperCase(),
    description: `A quick dish Nib put together from ${names.join(', ').toLowerCase()}.`,
    emoji: '',
    accent: ACCENTS[order % ACCENTS.length],
    category: 'Learned recipe',
    time: 15,
    serves: 2,
    level: 'Easy',
    ingredients: ids,
    steps: steps.slice(0, 8),
    learned: false,
    generated: true,
    generatedAt: now,
    createdAt: now,
  };
}

export function formulateFromText(text) {
  const lower = String(text || '').toLowerCase();
  const found = [];
  // Reuse simple keyword matching against ingredient names.
  for (const [id, item] of Object.entries(INGREDIENT_MAP)) {
    if (lower.includes(id) || lower.includes(item.name.toLowerCase())) {
      if (!found.includes(id)) found.push(id);
    }
  }
  // Common aliases
  if (/\boil\b/.test(lower) && !found.includes('olive oil')) found.push('olive oil');
  if (/\beggs?\b/.test(lower) && !found.includes('egg')) found.push('egg');
  return formulateRecipe(found);
}
