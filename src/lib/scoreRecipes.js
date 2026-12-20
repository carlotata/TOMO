// Match rules for the Recipes page. Each recipe is scored against the ticked
// kitchen, then ranked: fewest missing first, then most ingredients in the
// kitchen, then the order the cook saved them in. With nothing ticked the
// original order is kept.

export function scoreRecipes(recipes, haveIds) {
  const have = haveIds instanceof Set ? haveIds : new Set(haveIds || []);
  const scored = (Array.isArray(recipes) ? recipes : []).map((recipe, order) => {
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    const missing = ingredients.filter((id) => !have.has(id));
    return {
      ...recipe,
      order,
      missing,
      haveCount: ingredients.length - missing.length,
      total: ingredients.length,
    };
  });
  if (have.size === 0) return scored;
  return scored.sort(
    (a, b) =>
      a.missing.length - b.missing.length ||
      b.haveCount - a.haveCount ||
      a.order - b.order
  );
}
