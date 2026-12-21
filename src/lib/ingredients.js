// Ingredient dictionary for the kitchen checklist and the image style.
// The `emoji` field is kept as a small fallback label; the UI uses the
// pictures in public/ingredients/ instead.

export const INGREDIENTS = [
  // Vegetables
  { id: 'onion', name: 'Onion', group: 'vegetables', emoji: '🧅' },
  { id: 'spring onion', name: 'Spring onion', group: 'vegetables', emoji: '🌿' },
  { id: 'tomato', name: 'Tomato', group: 'vegetables', emoji: '🍅' },
  { id: 'bell pepper', name: 'Bell pepper', group: 'vegetables', emoji: '🫑' },
  { id: 'garlic', name: 'Garlic', group: 'vegetables', emoji: '🧄' },
  { id: 'chilli', name: 'Chilli', group: 'vegetables', emoji: '🌶️' },
  { id: 'avocado', name: 'Avocado', group: 'vegetables', emoji: '🥑' },
  { id: 'spinach', name: 'Spinach', group: 'vegetables', emoji: '🥬' },
  { id: 'broccoli', name: 'Broccoli', group: 'vegetables', emoji: '🥦' },
  { id: 'potato', name: 'Potato', group: 'vegetables', emoji: '🥔' },
  { id: 'sweet potato', name: 'Sweet potato', group: 'vegetables', emoji: '🍠' },
  { id: 'carrot', name: 'Carrot', group: 'vegetables', emoji: '🥕' },
  { id: 'mushroom', name: 'Mushroom', group: 'vegetables', emoji: '🍄' },
  { id: 'cucumber', name: 'Cucumber', group: 'vegetables', emoji: '🥒' },
  { id: 'corn', name: 'Corn', group: 'vegetables', emoji: '🌽' },
  { id: 'peas', name: 'Peas', group: 'vegetables', emoji: '🫛' },
  { id: 'cabbage', name: 'Cabbage', group: 'vegetables', emoji: '🥬' },
  { id: 'green beans', name: 'Green beans', group: 'vegetables', emoji: '🫛' },
  { id: 'zucchini', name: 'Zucchini', group: 'vegetables', emoji: '🥒' },
  { id: 'celery', name: 'Celery', group: 'vegetables', emoji: '🌿' },
  { id: 'lettuce', name: 'Lettuce', group: 'vegetables', emoji: '🥬' },
  { id: 'ginger', name: 'Ginger', group: 'vegetables', emoji: '🫚' },

  // Fruit
  { id: 'lemon', name: 'Lemon', group: 'fruit', emoji: '🍋' },
  { id: 'banana', name: 'Banana', group: 'fruit', emoji: '🍌' },
  { id: 'apple', name: 'Apple', group: 'fruit', emoji: '🍎' },
  { id: 'orange', name: 'Orange', group: 'fruit', emoji: '🍊' },
  { id: 'mango', name: 'Mango', group: 'fruit', emoji: '🥭' },
  { id: 'strawberry', name: 'Strawberry', group: 'fruit', emoji: '🍓' },
  { id: 'lime', name: 'Lime', group: 'fruit', emoji: '🍋' },

  // Eggs & dairy
  { id: 'egg', name: 'Egg', group: 'dairy', emoji: '🥚' },
  { id: 'milk', name: 'Milk', group: 'dairy', emoji: '🥛' },
  { id: 'butter', name: 'Butter', group: 'dairy', emoji: '🧈' },
  { id: 'cheese', name: 'Cheese', group: 'dairy', emoji: '🧀' },
  { id: 'yogurt', name: 'Yogurt', group: 'dairy', emoji: '🥛' },
  { id: 'cream', name: 'Cream', group: 'dairy', emoji: '🥛' },

  // Meat & fish
  { id: 'chicken', name: 'Chicken', group: 'meat', emoji: '🍗' },
  { id: 'beef', name: 'Beef', group: 'meat', emoji: '🥩' },
  { id: 'pork', name: 'Pork', group: 'meat', emoji: '🥩' },
  { id: 'bacon', name: 'Bacon', group: 'meat', emoji: '🥓' },
  { id: 'sausage', name: 'Sausage', group: 'meat', emoji: '🌭' },
  { id: 'shrimp', name: 'Shrimp', group: 'meat', emoji: '🦐' },
  { id: 'tuna', name: 'Tuna', group: 'meat', emoji: '🐟' },
  { id: 'salmon', name: 'Salmon', group: 'meat', emoji: '🐟' },

  // Grains & bread
  { id: 'rice', name: 'Rice', group: 'grains', emoji: '🍚' },
  { id: 'pasta', name: 'Pasta', group: 'grains', emoji: '🍝' },
  { id: 'noodles', name: 'Noodles', group: 'grains', emoji: '🍜' },
  { id: 'bread', name: 'Bread', group: 'grains', emoji: '🍞' },
  { id: 'oats', name: 'Oats', group: 'grains', emoji: '🌾' },
  { id: 'tortilla', name: 'Tortilla', group: 'grains', emoji: '🌮' },
  { id: 'flour', name: 'Flour', group: 'grains', emoji: '🌾' },

  // Tins & pantry
  { id: 'bean', name: 'Beans', group: 'pantry', emoji: '🫘' },
  { id: 'chickpea', name: 'Chickpeas', group: 'pantry', emoji: '🫘' },
  { id: 'coconut milk', name: 'Coconut milk', group: 'pantry', emoji: '🥥' },
  { id: 'peanut butter', name: 'Peanut butter', group: 'pantry', emoji: '🥜' },
  { id: 'honey', name: 'Honey', group: 'pantry', emoji: '🍯' },
  { id: 'stock', name: 'Stock', group: 'pantry', emoji: '🍲' },
  { id: 'tofu', name: 'Tofu', group: 'pantry', emoji: '🧊' },
  { id: 'tomato paste', name: 'Tomato paste', group: 'pantry', emoji: '🥫' },

  // Herbs & spices
  { id: 'parsley', name: 'Parsley', group: 'spices', emoji: '🌿' },
  { id: 'coriander', name: 'Coriander', group: 'spices', emoji: '🌿' },
  { id: 'basil', name: 'Basil', group: 'spices', emoji: '🌿' },
  { id: 'paprika', name: 'Paprika', group: 'spices', emoji: '🌶️' },
  { id: 'curry powder', name: 'Curry powder', group: 'spices', emoji: '🌶️' },
  { id: 'oregano', name: 'Oregano', group: 'spices', emoji: '🌿' },
  { id: 'black pepper', name: 'Black pepper', group: 'spices', emoji: '🧂' },
  { id: 'cinnamon', name: 'Cinnamon', group: 'spices', emoji: '🪵' },
  { id: 'turmeric', name: 'Turmeric', group: 'spices', emoji: '🟡' },

  // Sauces & oils
  { id: 'soy sauce', name: 'Soy sauce', group: 'sauces', emoji: '🥫' },
  { id: 'olive oil', name: 'Olive oil', group: 'sauces', emoji: '🫒' },
  { id: 'sesame oil', name: 'Sesame oil', group: 'sauces', emoji: '🫒' },
  { id: 'cooking oil', name: 'Cooking oil', group: 'sauces', emoji: '🥫' },
  { id: 'vinegar', name: 'Vinegar', group: 'sauces', emoji: '🥫' },
  { id: 'mustard', name: 'Mustard', group: 'sauces', emoji: '🥫' },
  { id: 'mayonnaise', name: 'Mayonnaise', group: 'sauces', emoji: '🥫' },
  { id: 'ketchup', name: 'Ketchup', group: 'sauces', emoji: '🥫' },

  // Everyday basics
  { id: 'salt', name: 'Salt', group: 'basics', emoji: '🧂' },
  { id: 'sugar', name: 'Sugar', group: 'basics', emoji: '🍬' },
];

export const GROUPS = [
  { id: 'vegetables', label: 'Vegetables' },
  { id: 'fruit', label: 'Fruit' },
  { id: 'dairy', label: 'Eggs & dairy' },
  { id: 'meat', label: 'Meat & fish' },
  { id: 'grains', label: 'Grains & bread' },
  { id: 'pantry', label: 'Tins & pantry' },
  { id: 'spices', label: 'Herbs & spices' },
  { id: 'sauces', label: 'Sauces & oils' },
  { id: 'basics', label: 'Everyday basics' },
].map((group) => ({
  ...group,
  items: INGREDIENTS.filter((item) => item.group === group.id),
}));

export const INGREDIENT_MAP = Object.fromEntries(
  INGREDIENTS.map((item) => [item.id, item])
);

export function ingredientSlug(id) {
  return String(id || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
}

// Locally stored picture for an ingredient. Each ingredient is its own SVG
// file so it works in <img> tags, in the offline cache and on every route.
export function ingredientImage(id) {
  return `/ingredients/${ingredientSlug(id)}.svg`;
}

// Home-country pantry staples shown under a clearly badged "Local staples"
// group in Kitchen when the cook picks that country.
export const COUNTRY_STAPLES = {
  Philippines: [
    { id: 'magic sarap', name: 'Magic Sarap' },
    { id: 'vetsin', name: 'Vetsin (MSG)' },
    { id: 'calamansi', name: 'Calamansi' },
    { id: 'patis', name: 'Patis (fish sauce)' },
    { id: 'knorr liquid seasoning', name: 'Liquid seasoning' },
    { id: 'sinigang mix', name: 'Sinigang mix' },
    { id: 'banana ketchup', name: 'Banana ketchup' },
    { id: 'oyster sauce', name: 'Oyster sauce' },
    { id: 'bagoong', name: 'Bagoong (shrimp paste)' },
    { id: 'bay leaves', name: 'Laurel (bay leaves)' },
    { id: 'liver spread', name: 'Liver spread' },
    { id: 'evaporated milk', name: 'Evaporated milk' },
  ],
  Japan: [
    { id: 'dashi', name: 'Dashi' },
    { id: 'miso', name: 'Miso paste' },
    { id: 'mirin', name: 'Mirin' },
    { id: 'cooking sake', name: 'Cooking sake' },
    { id: 'panko', name: 'Panko' },
    { id: 'nori', name: 'Nori' },
    { id: 'sesame oil', name: 'Sesame oil' },
    { id: 'furikake', name: 'Furikake' },
  ],
  'South Korea': [
    { id: 'gochujang', name: 'Gochujang' },
    { id: 'gochugaru', name: 'Gochugaru' },
    { id: 'doenjang', name: 'Doenjang' },
    { id: 'kimchi', name: 'Kimchi' },
    { id: 'sesame oil', name: 'Sesame oil' },
    { id: 'tteok', name: 'Rice cakes (tteok)' },
  ],
  India: [
    { id: 'garam masala', name: 'Garam masala' },
    { id: 'turmeric', name: 'Turmeric' },
    { id: 'cumin seeds', name: 'Cumin seeds' },
    { id: 'ghee', name: 'Ghee' },
    { id: 'curry leaves', name: 'Curry leaves' },
    { id: 'tamarind', name: 'Tamarind' },
  ],
  Thailand: [
    { id: 'fish sauce', name: 'Fish sauce' },
    { id: 'oyster sauce', name: 'Oyster sauce' },
    { id: 'lemongrass', name: 'Lemongrass' },
    { id: 'thai basil', name: 'Thai basil' },
    { id: 'curry paste', name: 'Curry paste' },
    { id: 'palm sugar', name: 'Palm sugar' },
  ],
  Vietnam: [
    { id: 'nuoc mam', name: 'Fish sauce (nuoc mam)' },
    { id: 'lemongrass', name: 'Lemongrass' },
    { id: 'hoisin sauce', name: 'Hoisin sauce' },
    { id: 'sriracha', name: 'Sriracha' },
    { id: 'star anise', name: 'Star anise' },
    { id: 'rice noodles', name: 'Rice noodles' },
  ],
  Indonesia: [
    { id: 'kecap manis', name: 'Kecap manis' },
    { id: 'sambal', name: 'Sambal' },
    { id: 'terasi', name: 'Terasi (shrimp paste)' },
    { id: 'shallots', name: 'Shallots' },
    { id: 'lemongrass', name: 'Lemongrass' },
    { id: 'candlenut', name: 'Candlenut' },
  ],
  Mexico: [
    { id: 'cumin', name: 'Cumin' },
    { id: 'chipotle', name: 'Chipotle' },
    { id: 'corn tortillas', name: 'Corn tortillas' },
    { id: 'cilantro', name: 'Cilantro' },
    { id: 'salsa verde', name: 'Salsa verde' },
    { id: 'queso fresco', name: 'Queso fresco' },
  ],
  Italy: [
    { id: 'parmesan', name: 'Parmesan' },
    { id: 'olive oil', name: 'Olive oil' },
    { id: 'balsamic vinegar', name: 'Balsamic vinegar' },
    { id: 'oregano', name: 'Oregano' },
    { id: 'basil', name: 'Basil' },
    { id: 'passata', name: 'Passata' },
  ],
  'United States': [
    { id: 'worcestershire sauce', name: 'Worcestershire sauce' },
    { id: 'mustard', name: 'Mustard' },
    { id: 'paprika', name: 'Paprika' },
    { id: 'hot sauce', name: 'Hot sauce' },
    { id: 'ketchup', name: 'Ketchup' },
    { id: 'bouillon cube', name: 'Bouillon cube' },
  ],
  'United Kingdom': [
    { id: 'worcestershire sauce', name: 'Worcestershire sauce' },
    { id: 'stock cube', name: 'Stock cube' },
    { id: 'english mustard', name: 'Mustard' },
    { id: 'marmite', name: 'Marmite' },
    { id: 'hp sauce', name: 'Brown sauce' },
    { id: 'baked beans', name: 'Baked beans' },
  ],
};

export function countryStaplesFor(country) {
  return (country && COUNTRY_STAPLES[country]) || [];
}

export const COUNTRY_STAPLE_MAP = Object.fromEntries(
  Object.values(COUNTRY_STAPLES)
    .flat()
    .map((item) => [item.id, item])
);
