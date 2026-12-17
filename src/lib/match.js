// Matching logic: compare each recipe with the ingredients in the kitchen.

export function scoreRecipes(recipes, have) {
  return recipes.map((recipe, order) => {
    const missing = recipe.ingredients.filter((id) => !have.has(id));
    return {
      ...recipe,
      order,
      missing,
      haveCount: recipe.ingredients.length - missing.length,
      total: recipe.ingredients.length,
    };
  });
}

export function rankRecipes(scored, hasAnything) {
  if (!hasAnything) {
    return [...scored].sort((a, b) => a.order - b.order);
  }
  return [...scored].sort(
    (a, b) =>
      a.missing.length - b.missing.length ||
      b.haveCount - a.haveCount ||
      a.order - b.order
  );
}
