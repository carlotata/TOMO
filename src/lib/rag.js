// Offline recipe assistant. Everything runs in the browser:
// 1. retrieve: BM25-style keyword scoring over the 40 recipes plus intent
//    filters (time, diet, dish type, named ingredients) and the current pantry;
// 2. compose: short, grounded answers built only from the retrieved recipes.
// No network call is made, so it works offline in the browser and in the
// installed app (PWA).

import { RECIPES } from '../data/recipes.js';
import { INGREDIENT_MAP } from './ingredients.js';

const STOP = new Set(
  `a an the and or but with without for of to in on at i im we my me have has got some any what can cook make recipe recipes something anything want need like please do you your is it that this be are am how about using use up from add food meal meals dish dishes option options ideas idea give show find let lets tonight today now good great best really just if then get into out or also maybe quick fast`
    .split(' ')
    .filter((word) => word && word !== 'quick' && word !== 'fast')
);

const MEAT = new Set(['chicken', 'tuna']);
const ANIMAL = new Set([
  'egg',
  'milk',
  'butter',
  'cheese',
  'yogurt',
  'cream',
  'honey',
  'chicken',
  'tuna',
]);
const GLUTEN = new Set(['pasta', 'bread', 'tortilla', 'flour', 'oats']);

const ALIASES = {
  egg: ['egg', 'eggs'],
  tomato: ['tomato', 'tomatoes'],
  'bell pepper': ['bell pepper', 'bell peppers', 'pepper', 'peppers', 'capsicum'],
  'spring onion': ['spring onion', 'spring onions', 'scallion', 'scallions'],
  onion: ['onion', 'onions'],
  chilli: ['chilli', 'chillies', 'chili', 'chilies'],
  potato: ['potato', 'potatoes'],
  'sweet potato': ['sweet potato', 'sweet potatoes'],
  carrot: ['carrot', 'carrots'],
  mushroom: ['mushroom', 'mushrooms'],
  avocado: ['avocado', 'avocados'],
  spinach: ['spinach'],
  broccoli: ['broccoli'],
  cucumber: ['cucumber', 'cucumbers'],
  lemon: ['lemon', 'lemons'],
  banana: ['banana', 'bananas'],
  milk: ['milk'],
  butter: ['butter'],
  cheese: ['cheese', 'cheddar', 'mozzarella', 'parmesan'],
  yogurt: ['yogurt', 'yoghurt'],
  cream: ['cream'],
  chicken: ['chicken'],
  tuna: ['tuna'],
  rice: ['rice'],
  pasta: ['pasta', 'spaghetti', 'noodles', 'noodle', 'macaroni'],
  bread: ['bread', 'toast', 'toastie', 'toastie'],
  oats: ['oats', 'oat'],
  tortilla: ['tortilla', 'tortillas', 'wrap', 'wraps'],
  flour: ['flour'],
  bean: ['bean', 'beans'],
  chickpea: ['chickpea', 'chickpeas'],
  'coconut milk': ['coconut milk', 'coconut'],
  'peanut butter': ['peanut butter', 'peanut', 'peanuts'],
  honey: ['honey'],
  stock: ['stock', 'broth', 'bouillon'],
  parsley: ['parsley'],
  coriander: ['coriander', 'cilantro'],
  basil: ['basil'],
  paprika: ['paprika'],
  'curry powder': ['curry powder', 'curry'],
  oregano: ['oregano'],
  'soy sauce': ['soy sauce', 'soy', 'soya'],
  'olive oil': ['olive oil', 'oil'],
  'sesame oil': ['sesame oil', 'sesame'],
  mustard: ['mustard'],
};

const SUBSTITUTES = {
  cream: 'milk with a knob of butter, or yogurt stirred in off the heat',
  yogurt: 'cream, or a spoon of milk soured with a squeeze of lemon',
  butter: 'olive oil, using a little less',
  milk: 'water mixed with a spoon of yogurt or cream',
  lemon: 'a splash of vinegar, or lime if you have one',
  'soy sauce': 'a pinch of salt with a splash of stock',
  stock: 'water with a pinch of salt and a splash of soy sauce',
  cheese: 'a little butter with a pinch of salt',
  'coconut milk': 'cream loosened with a little water',
  honey: 'sugar dissolved in a little warm water',
  garlic: 'a pinch of garlic powder, or leave it out',
  onion: 'spring onion, or a pinch of onion powder',
  tomato: 'chopped tinned tomatoes, or a spoon of tomato purée loosened with water',
  egg: 'a spoon of yogurt whisked with a spoon of flour for binding',
  flour: 'cornflour, using about half as much',
  pasta: 'rice or noodles',
  rice: 'pasta or noodles',
  bread: 'a tortilla or pitta',
  'bell pepper': 'a little chilli for heat, or extra tomato',
  spinach: 'any leafy green, or frozen spinach',
  mustard: 'a pinch of turmeric with a splash of vinegar',
  'peanut butter': 'any nut or seed butter',
  'sesame oil': 'olive oil with a few toasted seeds',
  'olive oil': 'any neutral cooking oil',
  chicken: 'chickpeas or beans for a meat-free version',
  tuna: 'beans or chickpeas mashed with lemon',
  bean: 'chickpeas',
  chickpea: 'beans',
  potato: 'sweet potato',
  'sweet potato': 'potato',
};

const WHAT_LABELS = {
  breakfast: 'breakfast',
  lunch: 'lunch',
  dinner: 'dinner',
  dessert: 'something sweet',
  soup: 'soup',
  pasta: 'pasta',
  rice: 'rice',
  curry: 'curry',
  taco: 'tacos and quesadillas',
  traybake: 'a traybake',
  nocook: 'a no-cook dish',
};

function ingredientName(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

function listNames(ids) {
  const names = ids.map(ingredientName);
  if (names.length <= 1) return names.join('');
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function findIngredients(text) {
  return findIngredientsImpl(text);
}

function findIngredientsImpl(text) {
  const padded = ` ${text.toLowerCase()} `;
  const found = [];
  for (const [id, aliases] of Object.entries(ALIASES)) {
    for (const alias of aliases) {
      const re = new RegExp(
        `(^|[^a-z])${escapeRegExp(alias)}([^a-z]|$)`
      );
      if (re.test(padded)) {
        if (!found.includes(id)) found.push(id);
        break;
      }
    }
  }
  return found;
}

function stem(token) {
  if (token.length > 4 && token.endsWith('ies')) return `${token.slice(0, -3)}y`;
  if (token.length > 4 && token.endsWith('oes')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('es')) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

function tokenize(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP.has(token))
    .map(stem);
}

function buildCorpus(baseRecipes) {
  const recipes = baseRecipes;
  const order = new Map(recipes.map((recipe, index) => [recipe.id, index]));
  const docs = recipes.map((recipe) => {
    const weights = new Map();
    const add = (tokens, weight) => {
      tokens.forEach((token) => {
        weights.set(token, (weights.get(token) || 0) + weight);
      });
    };
    add(tokenize(recipe.title), 3);
    add(tokenize(recipe.description), 1.2);
    add(tokenize(recipe.category), 1.6);
    add(tokenize(recipe.level), 0.6);
    recipe.ingredients.forEach((id) => {
      add(tokenize(id), 2.4);
      add(tokenize(INGREDIENT_MAP[id]?.name || ''), 2.4);
    });
    recipe.steps.forEach((step) => add(tokenize(step), 0.45));
    return { recipe, weights };
  });
  const df = new Map();
  docs.forEach(({ weights }) => {
    for (const term of weights.keys()) {
      df.set(term, (df.get(term) || 0) + 1);
    }
  });
  const totalDocs = docs.length;
  const idf = (term) =>
    Math.log(1 + (totalDocs + 1) / ((df.get(term) || 0) + 1));
  return { recipes, order, docs, df, totalDocs, idf };
}

let corpus = buildCorpus(RECIPES);

export function setLearnedRecipes(list) {
  corpus = buildCorpus([...RECIPES, ...(list || [])]);
}

const isVegetarian = (recipe) =>
  !recipe.ingredients.some((id) => MEAT.has(id));
const isVegan = (recipe) => !recipe.ingredients.some((id) => ANIMAL.has(id));
const isGlutenFree = (recipe) =>
  !recipe.ingredients.some((id) => GLUTEN.has(id));

function analyse(query) {
  const lower = query.toLowerCase();
  const found = findIngredientsImpl(lower);

  let maxTime = null;
  const timeMatch = lower.match(
    /(?:under|less than|below|within|max|below)?\s*(\d{1,3})\s*(?:min|mins|minutes|minute)\b/
  );
  if (timeMatch) maxTime = Number.parseInt(timeMatch[1], 10);
  if (/\b(quick|fast|speedy|hurry|hasty|rush)\b/.test(lower)) {
    maxTime = Math.min(maxTime ?? 20, 20);
  }
  if (/\b(super quick|really quick|very quick)\b/.test(lower)) {
    maxTime = Math.min(maxTime ?? 15, 15);
  }

  const what = {
    breakfast: /\b(breakfast|brunch|morning)\b/.test(lower),
    lunch: /\b(lunch|snack|light bite|sandwich|toastie)\b/.test(lower),
    dinner: /\b(dinner|supper|evening meal)\b/.test(lower),
    dessert: /\b(dessert|sweet|pudding|treat)\b/.test(lower),
    soup: /\b(soup|broth)\b/.test(lower),
    pasta: /\b(pasta|spaghetti|mac and cheese|mac & cheese)\b/.test(lower),
    rice: /\brice\b/.test(lower),
    curry: /\bcurry\b/.test(lower),
    taco: /\b(taco|tacos|quesadilla|quesadillas)\b/.test(lower),
    traybake: /\b(traybake|oven bake)\b/.test(lower),
    nocook: /\b(no[- ]?cook|no cooking)\b/.test(lower),
  };

  const tokens = [
    ...new Set(
      lower
        .replace(/[^a-z\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length > 1 && !STOP.has(token))
        .map(stem)
    ),
  ];

  return {
    lower,
    tokens,
    found,
    maxTime,
    vegetarian: /\b(vegetarian|meatless|meat[- ]free|no meat)\b/.test(lower),
    vegan: /\b(vegan|plant[- ]based)\b/.test(lower),
    glutenFree: /\b(gluten[- ]free|no gluten)\b/.test(lower),
    spicy: /\b(spicy|chilli heat|kick)\b/.test(lower),
    swap: /\b(swap|substitute|substitutes?|replace|replacement|instead of|alternative|alternatives)\b/.test(
      lower
    ),
    what,
  };
}

function passesWhat(recipe, what) {
  const active = Object.keys(what).filter((key) => what[key]);
  if (active.length === 0) return true;
  const cat = recipe.category.toLowerCase();
  const title = recipe.title.toLowerCase();
  const tests = {
    breakfast: () => /breakfast|brunch/.test(cat),
    lunch: () => /lunch|toastie|quick bite|handheld|taco/.test(cat),
    dinner: () =>
      /supper|pasta night|bowl|one-pot|soup|traybake|handheld|toastie|family|quick bite|comfort|sharing|taco/.test(
        cat
      ),
    dessert: () => /dessert/.test(cat),
    soup: () => /soup/.test(cat),
    pasta: () => /pasta/.test(cat) || /pasta|spaghetti|noodles/.test(title),
    rice: () => /rice/.test(title) || recipe.ingredients.includes('rice'),
    curry: () => /curry/.test(title),
    taco: () => /taco|quesadilla/.test(title),
    traybake: () => /traybake/.test(cat),
    nocook: () => /no-cook/.test(cat),
  };
  return active.some((key) => tests[key]());
}

function filterPool(a) {
  return corpus.recipes.filter((recipe) => {
    if (a.maxTime != null && recipe.time > a.maxTime) return false;
    if (a.vegetarian && !isVegetarian(recipe)) return false;
    if (a.vegan && !isVegan(recipe)) return false;
    if (a.glutenFree && !isGlutenFree(recipe)) return false;
    if (
      a.spicy &&
      !recipe.ingredients.includes('chilli') &&
      !recipe.ingredients.includes('paprika') &&
      !recipe.ingredients.includes('curry powder')
    ) {
      return false;
    }
    if (!passesWhat(recipe, a.what)) return false;
    return true;
  });
}

function scorePool(pool, a, have) {
  const docByRecipe = new Map(corpus.docs.map((doc) => [doc.recipe.id, doc]));
  return pool.map((recipe) => {
    const doc = docByRecipe.get(recipe.id);
    let text = 0;
    for (const term of a.tokens) {
      const weight = doc.weights.get(term);
      if (weight) text += weight * corpus.idf(term);
    }
    let ingBoost = 0;
    for (const id of a.found) {
      if (recipe.ingredients.includes(id)) ingBoost += 3.2;
    }
    const missing = recipe.ingredients.filter((id) => !have.has(id));
    const haveCount = recipe.ingredients.length - missing.length;
    const coverage = haveCount / recipe.ingredients.length;
    const pantry =
      have.size === 0
        ? 0
        : missing.length === 0
          ? 2.4
          : coverage * 1.2;
    return {
      recipe,
      missing,
      haveCount,
      total: recipe.ingredients.length,
      text,
      ingBoost,
      score: text + ingBoost + pantry,
    };
  });
}

function suggestionOf(scored) {
  return {
    recipe: scored.recipe,
    haveCount: scored.haveCount,
    total: scored.total,
    missing: scored.missing,
  };
}

function readySummary(have) {
  const ready = corpus.recipes.filter((recipe) =>
    recipe.ingredients.every((id) => have.has(id))
  ).sort((a, b) => a.time - b.time);
  if (ready.length === 0) return null;
  const names = ready.slice(0, 3).map((recipe) => recipe.title);
  const suffix = ready.length > 3 ? ` and ${ready.length - 3} more` : '';
  return `You can cook ${listNames(names)}${suffix} right now.`;
}

function swapAnswer(q, have) {
  if (q.found.length === 0) {
    return {
      paragraphs: [
        'Which ingredient do you want to swap? Name one, for example: cream, butter, egg, or soy sauce.',
      ],
      suggestions: [],
    };
  }
  const id = q.found[0];
  const name = ingredientName(id);
  const swappable = Object.keys(SUBSTITUTES).includes(id);
  const users = corpus.recipes.filter((recipe) => recipe.ingredients.includes(id))
    .map((recipe) => {
      const missing = recipe.ingredients.filter((item) => !have.has(item));
      return {
        recipe,
        missing,
        haveCount: recipe.ingredients.length - missing.length,
        total: recipe.ingredients.length,
      };
    })
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        corpus.order.get(a.recipe.id) - corpus.order.get(b.recipe.id)
    );

  const paragraphs = [
    swappable
      ? `For ${name.toLowerCase()}, try ${SUBSTITUTES[id]}. It works in most recipes here.`
      : `I do not have a special swap for ${name.toLowerCase()}. You can often leave it out, or use a little more of something similar you already have.`,
  ];
  if (users.length > 0) {
    paragraphs.push(
      users.length === 1
        ? 'It appears in one recipe here:'
        : `It appears in ${users.length} recipes here. The closest to your kitchen:`
    );
  }
  return { paragraphs, suggestions: users.slice(0, 2).map(suggestionOf) };
}

export function askNib(query, have) {
  const q0 = (query || '').trim();
  if (!q0) {
    return {
      paragraphs: [
        'Ask me what to cook, what to swap, or what fits the time you have.',
      ],
      suggestions: [],
    };
  }

  if (
    /^(hi|hello|hey|yo|hiya|howdy|morning|good (morning|evening|afternoon))[\s!.,]*$/i.test(
      q0
    )
  ) {
    const summary = readySummary(have);
    return {
      paragraphs: [
        `Hi, I am Nib. I look through all 40 Tomo recipes on this device — no internet needed. ${
          summary || 'Tell me what you have, or tick it in Kitchen.'
        }`,
      ],
      suggestions: [],
    };
  }

  const a = analyse(q0);

  if (a.swap) return swapAnswer(a, have);

  const hasPantry = have.size > 0;
  const activeWhat = Object.keys(a.what).filter((key) => a.what[key]);
  const hasFilter =
    a.maxTime != null ||
    a.vegetarian ||
    a.vegan ||
    a.glutenFree ||
    a.spicy ||
    activeWhat.length > 0;

  let relaxedTime = false;
  let pool = filterPool(a);
  if (pool.length === 0 && a.maxTime != null) {
    pool = filterPool({ ...a, maxTime: null });
    relaxedTime = true;
  }
  if (pool.length === 0) {
    pool = filterPool({ ...a, maxTime: null, vegetarian: false, vegan: false, glutenFree: false, spicy: false });
  }
  if (pool.length === 0) {
    pool = filterPool({ ...a, what: {} });
  }
  if (pool.length === 0) {
    return {
      paragraphs: [
        'I could not find a recipe that fits all of that. Try a longer time limit or one requirement fewer.',
      ],
      suggestions: [],
    };
  }

  const scored = scorePool(pool, a, have).sort(
    (x, y) =>
      y.score - x.score ||
      y.ingBoost - x.ingBoost ||
      x.recipe.time - y.recipe.time ||
      corpus.order.get(x.recipe.id) - corpus.order.get(y.recipe.id)
  );
  const bestText = Math.max(...scored.map((item) => item.text));
  const meaningful = a.found.length > 0 || bestText > 0.8;

  // Pantry mode: the question has no named ingredients or filters that map to
  // the recipe index ("what can I cook now?").
  if (!meaningful && !hasFilter && a.tokens.length === 0) {
    if (!hasPantry) {
      const quick = [...scored]
        .sort(
          (x, y) =>
            x.recipe.time - y.recipe.time ||
            corpus.order.get(x.recipe.id) - corpus.order.get(y.recipe.id)
        )
        .slice(0, 3);
      return {
        paragraphs: [
          'Tick what you have in Kitchen, or tell me what is in your fridge — for example: eggs, rice, tomato. Until then, here are three quick recipes.',
        ],
        suggestions: quick.map(suggestionOf),
      };
    }
    const ready = scored
      .filter((item) => item.missing.length === 0)
      .sort((x, y) => x.recipe.time - y.recipe.time);
    const near = scored
      .filter((item) => item.missing.length > 0)
      .sort(
        (x, y) =>
          x.missing.length - y.missing.length ||
          y.score - x.score ||
          corpus.order.get(x.recipe.id) - corpus.order.get(y.recipe.id)
      );
    const picked = [...ready.slice(0, 3)];
    for (const item of near) {
      if (picked.length >= 3) break;
      picked.push(item);
    }
    const paragraphs = [];
    if (ready.length > 0) {
      paragraphs.push(
        `You can cook ${ready.length === 1 ? 'one recipe' : `${Math.min(ready.length, 3)} of ${ready.length} recipes`} right now: ${listNames(
          ready.slice(0, 3).map((item) => item.recipe.title)
        )}${ready.length > 3 ? ', and more' : ''}.`
      );
      if (near.length > 0) {
        paragraphs.push(
          `Almost there: ${near[0].recipe.title} — just need ${listNames(near[0].missing)}.`
        );
      }
    } else {
      paragraphs.push(
        `Nothing is ready just yet. Closest is ${near[0].recipe.title} — you need ${listNames(near[0].missing)}.`
      );
    }
    return { paragraphs, suggestions: picked.map(suggestionOf) };
  }

  // Query mode: answer from the retrieved, filtered recipes.
  if (!meaningful && !hasFilter) {
    return {
      paragraphs: [
        'I only know the 40 recipes in Tomo, so I did not catch that. Try naming ingredients (eggs, rice, tomato), a time limit (under 20 minutes), or a style (vegetarian, pasta, soup).',
      ],
      suggestions: [],
    };
  }

  const relevant = meaningful
    ? scored.filter((item) => item.text > 0 || item.ingBoost > 0)
    : [];
  const candidates = relevant.length > 0 ? relevant : scored;
  const top = candidates.slice(0, 3);
  const descParts = [];
  if (a.maxTime != null && !relaxedTime) {
    descParts.push(`within ${a.maxTime} minutes`);
  }
  const tagList = [];
  if (a.vegan) tagList.push('vegan');
  else if (a.vegetarian) tagList.push('vegetarian');
  if (a.glutenFree) tagList.push('gluten-free');
  if (a.spicy) tagList.push('spicy');
  for (const key of activeWhat) {
    if (WHAT_LABELS[key]) tagList.push(WHAT_LABELS[key]);
  }
  if (tagList.length > 0) descParts.push(tagList.join(', '));
  if (a.found.length > 0) descParts.push(`using ${listNames(a.found)}`);

  const paragraphs = [];
  if (descParts.length > 0) {
    paragraphs.push(
      `${top.length === 1 ? 'One recipe fits' : `${top.length} recipes fit`}: ${descParts.join(' · ')}.`
    );
  } else {
    paragraphs.push('Here is what I would pick:');
  }

  const best = top[0];
  if (hasPantry) {
    if (best.missing.length === 0) {
      paragraphs.push(
        `Best match: ${best.recipe.title} — you already have everything for it.`
      );
    } else if (best.missing.length === 1) {
      paragraphs.push(
        `Best match: ${best.recipe.title} — you only need ${listNames(best.missing)}.`
      );
    } else if (best.missing.length <= 3) {
      paragraphs.push(
        `Best match: ${best.recipe.title} — you need ${listNames(best.missing)}.`
      );
    } else {
      paragraphs.push(
        `Best match: ${best.recipe.title} — you have ${best.haveCount} of ${best.total} ingredients.`
      );
    }
  } else {
    paragraphs.push(
      `Best match: ${best.recipe.title} — ${best.recipe.time} minutes, ${best.total} ingredients. Tick your kitchen to see what you already have.`
    );
  }

  if (relaxedTime) {
    paragraphs.push(
      `Nothing fits within ${a.maxTime} minutes, so I looked at all times.`
    );
  }

  return { paragraphs, suggestions: top.map(suggestionOf) };
}
