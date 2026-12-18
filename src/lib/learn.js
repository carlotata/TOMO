// Local recipe learning. New recipes that Nib writes in a chat answer are
// cleaned up, matched to the known ingredient list and saved on the device.
// They then join the local cookbook for matching and future answers.

import { INGREDIENT_MAP } from './ingredients.js';
import { newId } from './db.js';

const SYNONYMS = {
  egg: 'egg',
  eggs: 'egg',
  oil: 'olive oil',
  'cooking oil': 'olive oil',
  'vegetable oil': 'olive oil',
  'sunflower oil': 'olive oil',
  'canola oil': 'olive oil',
  'any oil': 'olive oil',
  salt: null,
  water: null,
  pepper: null,
  'black pepper': null,
  'salt and pepper': null,
  'salt & pepper': null,
  'salt and oil': null,
  'salt & oil': null,
  'olive oil': 'olive oil',
  tomatoes: 'tomato',
  'bell peppers': 'bell pepper',
  'sweet potatoes': 'sweet potato',
  scallion: 'spring onion',
  scallions: 'spring onion',
  chilies: 'chilli',
  chillies: 'chilli',
  chili: 'chilli',
  'cheddar cheese': 'cheese',
  mozzarella: 'cheese',
  parmesan: 'cheese',
  yoghurt: 'yogurt',
  spaghetti: 'pasta',
  noodles: 'pasta',
  macaroni: 'pasta',
  toast: 'bread',
  wraps: 'tortilla',
  beans: 'bean',
  chickpeas: 'chickpea',
  coconut: 'coconut milk',
  peanuts: 'peanut butter',
  broth: 'stock',
  bouillon: 'stock',
  cilantro: 'coriander',
  soya: 'soy sauce',
  'sesame': 'sesame oil',
};

const ACCENTS = ['#ffe7da', '#eaf3ec', '#f2f4ef', '#fff1c9', '#e8eef5'];

function lookupIngredient(raw) {
  const key = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!key) return null;
  if (Object.prototype.hasOwnProperty.call(SYNONYMS, key)) {
    return SYNONYMS[key];
  }
  if (INGREDIENT_MAP[key]) return key;
  // Try a simple singular form.
  if (key.length > 3 && key.endsWith('s')) {
    const singular = key.slice(0, -1);
    if (INGREDIENT_MAP[singular]) return singular;
  }
  for (const [id, item] of Object.entries(INGREDIENT_MAP)) {
    if (item.name.toLowerCase() === key) return id;
  }
  return null;
}

function cleanText(value, max) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

// Turns one LEARN object into a recipe card shaped like src/data/recipes.js.
export function normalizeLearnedRecipe(parsed, order = 0) {
  if (!parsed || typeof parsed.title !== 'string') return null;
  const title = cleanText(parsed.title, 60);
  if (!title) return null;

  const rawIngs = Array.isArray(parsed.ingredients)
    ? parsed.ingredients
    : String(parsed.ingredients || '').split(',');
  const ingredients = [];
  for (const item of rawIngs) {
    const id = lookupIngredient(item);
    if (id && !ingredients.includes(id)) ingredients.push(id);
  }
  if (ingredients.length === 0) return null;

  const rawSteps = Array.isArray(parsed.steps)
    ? parsed.steps
    : String(parsed.steps || '').split(/\n|\.\s+/);
  const steps = rawSteps
    .map((step) => cleanText(step, 220))
    .filter(Boolean)
    .slice(0, 8);
  if (steps.length === 0) return null;

  const timeNum = Number.parseInt(parsed.time, 10);
  const servesNum = Number.parseInt(parsed.serves, 10);
  const now = new Date().toISOString();
  return {
    id: `learned-${newId()}`,
    title: title
      .split(' ')
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' '),
    description:
      cleanText(parsed.description, 140) ||
      `A recipe Nib learned from your kitchen with ${ingredients.length} ingredients.`,
    emoji: '',
    accent: ACCENTS[order % ACCENTS.length],
    category: cleanText(parsed.category, 24) || 'Learned recipe',
    time: Number.isFinite(timeNum) && timeNum > 0 ? Math.min(timeNum, 240) : 15,
    serves: Number.isFinite(servesNum) && servesNum > 0 ? Math.min(servesNum, 12) : 2,
    level: cleanText(parsed.level, 12) || 'Easy',
    ingredients,
    steps,
    learned: true,
    learnedAt: now,
    createdAt: now,
  };
}

export function normalizeLearnedList(list) {
  const out = [];
  list.forEach((item, index) => {
    const recipe = normalizeLearnedRecipe(item, index);
    if (recipe) out.push(recipe);
  });
  return out;
}
