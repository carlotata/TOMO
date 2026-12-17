// Ingredient dictionary. Every id here is used by recipes in src/data/recipes.js.

export const INGREDIENTS = [
  // Vegetables
  { id: 'onion', name: 'Onion', group: 'vegetables' },
  { id: 'spring onion', name: 'Spring onion', group: 'vegetables' },
  { id: 'tomato', name: 'Tomato', group: 'vegetables' },
  { id: 'bell pepper', name: 'Bell pepper', group: 'vegetables' },
  { id: 'garlic', name: 'Garlic', group: 'vegetables' },
  { id: 'chilli', name: 'Chilli', group: 'vegetables' },
  { id: 'avocado', name: 'Avocado', group: 'vegetables' },
  { id: 'spinach', name: 'Spinach', group: 'vegetables' },
  { id: 'broccoli', name: 'Broccoli', group: 'vegetables' },
  { id: 'potato', name: 'Potato', group: 'vegetables' },
  { id: 'sweet potato', name: 'Sweet potato', group: 'vegetables' },
  { id: 'carrot', name: 'Carrot', group: 'vegetables' },
  { id: 'mushroom', name: 'Mushroom', group: 'vegetables' },
  { id: 'cucumber', name: 'Cucumber', group: 'vegetables' },

  // Fruit
  { id: 'lemon', name: 'Lemon', group: 'fruit' },
  { id: 'banana', name: 'Banana', group: 'fruit' },

  // Eggs & dairy
  { id: 'egg', name: 'Egg', group: 'dairy' },
  { id: 'milk', name: 'Milk', group: 'dairy' },
  { id: 'butter', name: 'Butter', group: 'dairy' },
  { id: 'cheese', name: 'Cheese', group: 'dairy' },
  { id: 'yogurt', name: 'Yogurt', group: 'dairy' },
  { id: 'cream', name: 'Cream', group: 'dairy' },

  // Meat & fish
  { id: 'chicken', name: 'Chicken', group: 'meat' },
  { id: 'tuna', name: 'Tuna', group: 'meat' },

  // Grains & bread
  { id: 'rice', name: 'Rice', group: 'grains' },
  { id: 'pasta', name: 'Pasta', group: 'grains' },
  { id: 'bread', name: 'Bread', group: 'grains' },
  { id: 'oats', name: 'Oats', group: 'grains' },
  { id: 'tortilla', name: 'Tortilla', group: 'grains' },
  { id: 'flour', name: 'Flour', group: 'grains' },

  // Tins & pantry
  { id: 'bean', name: 'Beans', group: 'pantry' },
  { id: 'chickpea', name: 'Chickpeas', group: 'pantry' },
  { id: 'coconut milk', name: 'Coconut milk', group: 'pantry' },
  { id: 'peanut butter', name: 'Peanut butter', group: 'pantry' },
  { id: 'honey', name: 'Honey', group: 'pantry' },
  { id: 'stock', name: 'Stock', group: 'pantry' },

  // Herbs & spices
  { id: 'parsley', name: 'Parsley', group: 'spices' },
  { id: 'coriander', name: 'Coriander', group: 'spices' },
  { id: 'basil', name: 'Basil', group: 'spices' },
  { id: 'paprika', name: 'Paprika', group: 'spices' },
  { id: 'curry powder', name: 'Curry powder', group: 'spices' },
  { id: 'oregano', name: 'Oregano', group: 'spices' },

  // Sauces & oils
  { id: 'soy sauce', name: 'Soy sauce', group: 'sauces' },
  { id: 'olive oil', name: 'Olive oil', group: 'sauces' },
  { id: 'sesame oil', name: 'Sesame oil', group: 'sauces' },
  { id: 'mustard', name: 'Mustard', group: 'sauces' },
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
].map((group) => ({
  ...group,
  items: INGREDIENTS.filter((item) => item.group === group.id),
}));

export const INGREDIENT_MAP = Object.fromEntries(
  INGREDIENTS.map((item) => [item.id, item])
);
