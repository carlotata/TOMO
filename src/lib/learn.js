// Local recipe learning. New recipes that Nib writes in a chat answer are
// cleaned up, matched to the known ingredient list and saved on the device.
// They then join the local cookbook for matching and future answers.

import { INGREDIENT_MAP } from './ingredients.js';
import { newId } from './db.js';

const SYNONYMS = {
  egg: 'egg',
  eggs: 'egg',
  oil: 'cooking oil',
  'cooking oil': 'cooking oil',
  'vegetable oil': 'cooking oil',
  'sunflower oil': 'cooking oil',
  'canola oil': 'cooking oil',
  'any oil': 'cooking oil',
  salt: 'salt',
  water: null,
  pepper: 'black pepper',
  'black pepper': 'black pepper',
  vinegar: 'vinegar',
  'white vinegar': 'vinegar',
  'cane vinegar': 'vinegar',
  sugar: 'sugar',
  'white sugar': 'sugar',
  'brown sugar': 'sugar',
  bawang: 'garlic',
  'bawang bawang': 'garlic',
  sibuyas: 'onion',
  'bawang sibuyas': 'onion',
  'red onion': 'onion',
  'white onion': 'onion',
  'yellow onion': 'onion',
  'salt and pepper': null,
  'salt & pepper': null,
  'salt and oil': null,
  'salt & oil': null,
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
  sesame: 'sesame oil',
};

// Only tints already in the locked palette (see docs/DESIGN.md).
const ACCENTS = ['#ffe7da', '#eaf3ec', '#f2f4ef'];
const LEVELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

function lookupIngredient(raw) {
  const key = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!key) return null;
  if (Object.prototype.hasOwnProperty.call(SYNONYMS, key)) {
    return SYNONYMS[key];
  }
  if (INGREDIENT_MAP[key]) return key;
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

function titleCase(text) {
  return text
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}

// A step keeps its own dot: the dot ends a sentence, so it does not separate
// two steps. One line can hold several sentences, and numbering such as
// "1. Beat the eggs" or "2) Boil it" is dropped instead of split.
function sentenceParts(text) {
  const parts = text.split(/([.!?])\s+/);
  const out = [];
  for (let i = 0; i < parts.length; i += 2) {
    const sentence = parts[i] + (parts[i + 1] || '');
    if (sentence.trim()) out.push(sentence);
  }
  return out;
}

function splitSteps(value) {
  const lines = Array.isArray(value)
    ? value.map((line) => String(line == null ? '' : line))
    : String(value == null ? '' : value).split(/\r?\n/);
  const steps = [];
  for (const line of lines) {
    const number = line.trim().match(/^\d{1,2}[.)]\s+/);
    const body = number ? line.trim().slice(number[0].length) : line;
    const chunks = number
      ? body
          .split(/\s+(?=\d{1,2}[.)]\s+)/)
          .map((chunk) => chunk.replace(/^\d{1,2}[.)]\s+/, ''))
      : sentenceParts(body);
    for (const chunk of chunks) steps.push(chunk);
  }
  return steps;
}

// Turns one LEARN object into a recipe card stored in IndexedDB.
export function normalizeLearnedRecipe(parsed, order = 0) {
  if (!parsed || typeof parsed.title !== 'string') return null;
  const title = titleCase(cleanText(parsed.title, 60));
  if (!title) return null;

  const rawIngs = Array.isArray(parsed.ingredients)
    ? parsed.ingredients
    : String(parsed.ingredients || '').split(',');
  const ingredients = [];
  for (const item of rawIngs) {
    const id = lookupIngredient(item);
    if (id && !ingredients.includes(id)) ingredients.push(id);
    if (ingredients.length >= 30) break;
  }
  if (ingredients.length === 0) return null;

  const steps = splitSteps(parsed.steps)
    .map((step) => cleanText(step, 420))
    .filter(Boolean)
    .slice(0, 12);
  if (steps.length === 0) return null;

  const timeNum = Number.parseInt(parsed.time, 10);
  const servesNum = Number.parseInt(parsed.serves, 10);
  const now = new Date().toISOString();
  const levelKey = cleanText(parsed.level, 12).toLowerCase();
  return {
    id: `learned-${newId()}`,
    title,
    description:
      cleanText(parsed.description, 200) ||
      `A recipe Tomo learned from your kitchen with ${ingredients.length} ingredients.`,
    emoji: '',
    accent: ACCENTS[order % ACCENTS.length],
    category: cleanText(parsed.category, 24) || 'Learned recipe',
    time: Number.isFinite(timeNum) && timeNum > 0 ? Math.min(timeNum, 240) : 15,
    serves: Number.isFinite(servesNum) && servesNum > 0 ? Math.min(servesNum, 12) : 2,
    level: LEVELS[levelKey] || 'Easy',
    ingredients,
    steps,
    learned: true,
    learnedAt: now,
    createdAt: now,
    source: 'tomo',
  };
}

export function normalizeLearnedList(list) {
  const out = [];
  (Array.isArray(list) ? list : []).forEach((item, index) => {
    const recipe = normalizeLearnedRecipe(item, index);
    if (recipe) out.push(recipe);
  });
  return out.slice(0, 2);
}
