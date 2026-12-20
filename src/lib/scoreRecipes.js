// Match rules for the Recipes page: rank by fewest missing first, then most
// ingredients in the kitchen, then the saved order. With nothing ticked the
// saved order is kept.

export function scoreRecipes(recipes, have) {
  const scored = recipes.map((recipe, order) => {
    const missing = recipe.ingredients.filter((id) => !have.has(id));
    return {
      ...recipe,
      order,
      missing,
      haveCount: recipe.ingredients.length - missing.length,
      total: recipe.ingredients.length,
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
