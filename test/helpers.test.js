// Node's built-in test runner covers the pure helpers with the most edge
// cases: answer and idea parsing, hidden LEARN recipes and recipe matching.
// Run with `npm test`. No framework, no DOM.

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  splitAnswer,
  extractLearned,
  extractMemories,
  parseIdeas,
  buildLocalMessages,
  forStorage,
} from '../src/lib/ai.js';
import { extractStepDurations } from '../src/lib/cookTimer.js';
import { normalizeLearnedRecipe } from '../src/lib/learn.js';
import { scoreRecipes } from '../src/lib/scoreRecipes.js';

test('splitAnswer keeps visible text and hides the LEARN line', () => {
  const raw =
    'Tomato Egg Skillet\n\nServes: 2\n\n1. Beat the eggs.\n2. Cook the tomato.\nLEARN: {"title":"Tomato Egg Skillet","steps":["Beat the eggs."]}\n';
  assert.deepEqual(splitAnswer(raw), [
    'Tomato Egg Skillet',
    'Serves: 2',
    '1. Beat the eggs.',
    '2. Cook the tomato.',
  ]);
});

test('splitAnswer hides LEARN written without a colon', () => {
  const raw = 'Rice bowl\nLEARN {"title":"Rice bowl"}';
  assert.deepEqual(splitAnswer(raw), ['Rice bowl']);
});

test('splitAnswer strips markdown, bullets and empty lines', () => {
  const raw = '**Heat** # the pan\n__add__ `oil`\n\n- stir\n• serve\n';
  assert.deepEqual(splitAnswer(raw), ['Heat  the pan', 'add oil', 'stir', 'serve']);
});

test('splitAnswer does not cut on the word learn in normal text', () => {
  assert.deepEqual(splitAnswer('I will learn what you like.'), ['I will learn what you like.']);
});

test('splitAnswer hides REMEMBER lines and extractMemories parses them', () => {
  const raw = 'Great, I will keep that in mind!\nREMEMBER: Has an air fryer\nREMEMBER: Dislikes cilantro\n';
  assert.deepEqual(splitAnswer(raw), ['Great, I will keep that in mind!']);
  assert.deepEqual(extractMemories(raw), ['Has an air fryer', 'Dislikes cilantro']);
});

test('extractStepDurations finds every duration in a multi-phase step', () => {
  const step = 'Heat oil for 1 minute, then saute garlic for 2 mins until fragrant.';
  assert.deepEqual(extractStepDurations(step), [
    { seconds: 60, label: '1 min' },
    { seconds: 120, label: '2 min' },
  ]);
  assert.deepEqual(extractStepDurations('Stir and serve immediately.'), []);
});

test('splitAnswer handles empty input and caps the line count', () => {
  assert.deepEqual(splitAnswer(''), []);
  assert.deepEqual(splitAnswer(null), []);
  const many = Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n');
  assert.equal(splitAnswer(many).length, 18);
  assert.equal(splitAnswer('x'.repeat(1400))[0].length, 1200);
});

test('buildLocalMessages keeps the system prompt stable and puts the kitchen in the user turn', () => {
  const base = {
    text: 'What can I cook?',
    country: 'Philippines',
    servings: 4,
    character: 'Pom',
  };
  const a = buildLocalMessages({ ...base, have: new Set(['egg', 'rice']) });
  const b = buildLocalMessages({ ...base, have: new Set(['egg', 'rice', 'tomato']) });
  assert.equal(a[0].role, 'system');
  assert.equal(a[0].content, b[0].content);
  assert.equal(a[0].content.includes('Kitchen:'), false);
  assert.match(a[a.length - 1].content, /Kitchen: Egg, Rice\./);
  assert.match(b[b.length - 1].content, /Kitchen: Egg, Rice, Tomato\./);
  assert.match(a[a.length - 1].content, /Cook: What can I cook\?/);
});

test('buildLocalMessages replays the exact local user turn and keeps a steady history window', () => {
  const history = [];
  for (let i = 0; i < 7; i += 1) {
    history.push({
      role: 'user',
      text: `question ${i}`,
      modelText: `Kitchen: egg.\nCook: question ${i}`,
    });
    history.push({ role: 'assistant', text: 'answer', raw: `raw answer ${i}` });
  }
  const built = buildLocalMessages({
    text: 'next',
    have: new Set(['egg']),
    history,
  });
  // System + 4 kept turns (10 dropped from the 14) + new user turn.
  assert.equal(built.length, 6);
  assert.equal(built[1].role, 'user');
  assert.equal(built[1].content, 'Kitchen: egg.\nCook: question 5');
  assert.equal(built[2].content, 'raw answer 5');

  const stored = forStorage({
    id: 'u1',
    role: 'user',
    threadId: 'main',
    paragraphs: [],
    text: 'question',
    modelText: 'Kitchen: egg.\nCook: question',
    createdAt: '2026-01-01T00:00:00.000Z',
  });
  assert.equal(stored.modelText, 'Kitchen: egg.\nCook: question');
  assert.equal(stored.text, 'question');

  const storedAssistant = forStorage({
    id: 'a1',
    role: 'assistant',
    threadId: 'main',
    paragraphs: ['Cook eggs.'],
    source: 'local',
    variant: 'offline',
    createdAt: '2026-01-01T00:00:01.000Z',
  });
  assert.equal(storedAssistant.variant, 'offline');
});

test('buildLocalMessages includes LEARN JSON prompt for Pom', () => {
  const history = [
    { role: 'user', text: 'egg?', modelText: 'Kitchen: Egg.\nCook: egg?' },
    {
      role: 'assistant',
      paragraphs: ['Fried Egg', '1. Fry egg for 2 minutes.'],
      raw: 'Fried Egg\n1. Fry egg for 2 minutes.\nLEARN: {"title":"Fried Egg"}',
    },
  ];
  const built = buildLocalMessages({
    text: 'another?',
    have: new Set(['egg']),
    history,
    character: 'Pom',
  });
  assert.equal(built[0].content.includes('LEARN:'), true);
});

test('extractLearned reads inline and multi-line JSON', () => {
  const inline = 'Dish\nLEARN: {"title":"A","time":10}';
  assert.deepEqual(extractLearned(inline), [{ title: 'A', time: 10 }]);

  const wrapped = 'Dish\nLEARN:\n```json\n{\n  "title": "B",\n  "steps": ["one"]\n}\n```';
  assert.deepEqual(extractLearned(wrapped), [{ title: 'B', steps: ['one'] }]);
});

test('extractLearned ignores braces inside strings and finds the real end', () => {
  const raw = 'LEARN: {"title":"Braces } here","description":"still text"}';
  assert.deepEqual(extractLearned(raw), [
    { title: 'Braces } here', description: 'still text' },
  ]);
});

test('extractLearned keeps at most 2 recipes and skips broken JSON', () => {
  const raw =
    'LEARN: {"title":"A"} LEARN: {"title":"B"} LEARN: {"title":"C"}';
  assert.deepEqual(extractLearned(raw).map((item) => item.title), ['A', 'B']);

  const broken = 'LEARN: {"title":"A",} LEARN: {"title":"B"}';
  assert.deepEqual(extractLearned(broken).map((item) => item.title), ['B']);

  assert.deepEqual(extractLearned('no recipes here'), []);
  assert.deepEqual(extractLearned('LEARN: {"steps":["x"]}'), []);
});

test('parseIdeas reads a plain JSON array and fills defaults', () => {
  const raw = '[{"title":" Egg Rice ","why":"fast  dinner","time":15,"serves":2,"ingredients":["egg","rice"]}]';
  assert.deepEqual(parseIdeas(raw), [
    { title: 'Egg Rice', why: 'fast dinner', time: 15, serves: 2, ingredients: ['egg', 'rice'] },
  ]);
});

test('parseIdeas strips code fences and leading chatter', () => {
  const raw = 'Here you go:\n```json\n[{"title":"Soup"}]\n```';
  assert.deepEqual(parseIdeas(raw), [
    { title: 'Soup', why: '', time: 20, serves: 2, ingredients: [] },
  ]);
});

test('parseIdeas salvages complete objects from a cut-off array', () => {
  const raw = '[{"title":"Soup","time":10},{"title":"Stew","time":40},{"title":"Cu';
  assert.deepEqual(parseIdeas(raw).map((item) => item.title), ['Soup', 'Stew']);
});

test('parseIdeas clamps numbers, drops bad items and caps the list', () => {
  const raw = JSON.stringify([
    { title: '', time: 10 },
    { title: 'Ok', time: 999, serves: 99 },
    ...Array.from({ length: 8 }, (_, i) => ({ title: `Idea ${i}`, time: 0, serves: 0 })),
  ]);
  const ideas = parseIdeas(raw);
  assert.equal(ideas.length, 6);
  assert.deepEqual(ideas[0], { title: 'Ok', why: '', time: 240, serves: 12, ingredients: [] });
  assert.deepEqual(ideas[1], { title: 'Idea 0', why: '', time: 20, serves: 2, ingredients: [] });
  assert.deepEqual(parseIdeas('nothing'), []);
});

test('normalizeLearnedRecipe cleans a LEARN object for the cookbook', () => {
  const recipe = normalizeLearnedRecipe({
    title: '  tomato EGG   skillet ',
    description: 'Eggs  and tomato.',
    category: 'breakfast',
    time: 12,
    serves: 2,
    level: 'medium',
    ingredients: ['Eggs', 'tomatoes', 'salt & pepper', 'cooking oil', 'water', 'unicorn'],
    steps: ['  Beat the eggs. ', 'Cook the tomato.', '  ', 'Serve.'],
  });

  assert.equal(recipe.title, 'Tomato Egg Skillet');
  assert.equal(recipe.description, 'Eggs and tomato.');
  assert.equal(recipe.category, 'breakfast');
  assert.deepEqual(recipe.ingredients, ['egg', 'tomato', 'cooking oil']);
  assert.deepEqual(recipe.steps, ['Beat the eggs.', 'Cook the tomato.', 'Serve.']);
  assert.equal(recipe.time, 12);
  assert.equal(recipe.serves, 2);
  assert.equal(recipe.level, 'Medium');
  assert.equal(recipe.learned, true);
  assert.equal(recipe.source, 'tomo');
  assert.match(recipe.id, /^learned-/);
  assert.ok(!Number.isNaN(Date.parse(recipe.learnedAt)));
  assert.ok(!Number.isNaN(Date.parse(recipe.createdAt)));
  assert.equal(recipe.accent, '#ffe7da');
});

test('normalizeLearnedRecipe fills defaults and splits plain text fields', () => {
  const recipe = normalizeLearnedRecipe(
    {
      title: 'Rice bowl',
      ingredients: 'rice, Onion, salt',
      steps: 'Rinse the rice.\nBoil it.\nRest it.',
      time: '0',
      serves: 'x',
      level: 'legendary',
    },
    1
  );

  assert.deepEqual(recipe.ingredients, ['rice', 'onion', 'salt']);
  // A step keeps its dot: lines split the steps, the dot only ends a sentence.
  assert.deepEqual(recipe.steps, ['Rinse the rice.', 'Boil it.', 'Rest it.']);
  assert.equal(recipe.time, 15);
  assert.equal(recipe.serves, 2);
  assert.equal(recipe.level, 'Easy');
  assert.equal(recipe.accent, '#eaf3ec');
  assert.equal(recipe.category, 'Learned recipe');
  assert.equal(recipe.description, 'A recipe Nib learned from your kitchen with 3 ingredients.');
});

test('normalizeLearnedRecipe keeps dots, splits sentences and drops step numbers', () => {
  const oneLine = normalizeLearnedRecipe({
    title: 'One line',
    ingredients: ['egg'],
    steps: 'Heat the pan. Add the egg. Wait 3.5 min.',
  });
  assert.deepEqual(oneLine.steps, ['Heat the pan.', 'Add the egg.', 'Wait 3.5 min.']);

  const numbered = normalizeLearnedRecipe({
    title: 'Numbered',
    ingredients: ['egg'],
    steps: '1. Beat the eggs. 2) Boil it. 3. Serve.',
  });
  assert.deepEqual(numbered.steps, ['Beat the eggs.', 'Boil it.', 'Serve.']);

  const plain = normalizeLearnedRecipe({
    title: 'Plain',
    ingredients: ['egg'],
    steps: ['Boil it.', 42, null],
  });
  assert.deepEqual(plain.steps, ['Boil it.', '42']);
});

test('normalizeLearnedRecipe clamps numbers, caps steps and keeps accents in the palette', () => {
  const raw = {
    title: 'Big pot',
    ingredients: ['egg'],
    steps: Array.from({ length: 20 }, (_, i) => `Step ${i}`),
    time: 9999,
    serves: 99,
  };
  const recipe = normalizeLearnedRecipe(raw, 2);
  assert.equal(recipe.time, 240);
  assert.equal(recipe.serves, 12);
  assert.equal(recipe.steps.length, 12);
  assert.equal(recipe.steps[11], 'Step 11');
  assert.equal(recipe.accent, '#f2f4ef');
  assert.equal(normalizeLearnedRecipe({ ...raw, title: 'Next' }, 3).accent, '#ffe7da');
});

test('normalizeLearnedRecipe rejects a recipe it cannot clean', () => {
  assert.equal(normalizeLearnedRecipe(null), null);
  assert.equal(normalizeLearnedRecipe(undefined), null);
  assert.equal(normalizeLearnedRecipe({}), null);
  assert.equal(normalizeLearnedRecipe({ title: 42 }), null);
  assert.equal(normalizeLearnedRecipe({ title: '   ', ingredients: ['egg'], steps: ['x'] }), null);
  // No known ingredient is left after cleaning, so there is nothing to cook.
  assert.equal(
    normalizeLearnedRecipe({ title: 'Air', ingredients: ['water', 'unicorn'], steps: ['x'] }),
    null
  );
  assert.equal(normalizeLearnedRecipe({ title: 'Air', ingredients: ['egg'], steps: ['  '] }), null);
});

const recipes = [
  { id: 'a', title: 'A', ingredients: ['egg', 'rice'] },
  { id: 'b', title: 'B', ingredients: ['egg'] },
  { id: 'c', title: 'C', ingredients: ['egg', 'rice', 'onion'] },
  { id: 'd', title: 'D', ingredients: ['egg', 'rice'] },
];

test('scoreRecipes keeps the saved order and scores each recipe when nothing is ticked', () => {
  const ranked = scoreRecipes(recipes, new Set());
  assert.deepEqual(ranked.map((r) => r.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ranked[1].missing, ['egg']);
  assert.equal(ranked[1].haveCount, 0);
  assert.equal(ranked[1].total, 1);
});

test('scoreRecipes ranks fewest missing, then most in the kitchen, then order', () => {
  const input = [{ id: 'a', title: 'A', ingredients: ['egg'], source: 'own' }];
  const ranked = scoreRecipes(recipes, new Set(['egg', 'rice']));
  assert.deepEqual(ranked.map((r) => r.id), ['a', 'd', 'b', 'c']);
  assert.deepEqual(ranked[2].missing, []);
  assert.equal(ranked[2].haveCount, 1);
  assert.deepEqual(ranked[3].missing, ['onion']);

  // Extra recipe fields survive the copy, and the saved list is not changed.
  const own = scoreRecipes(input, new Set(['egg']));
  assert.equal(own[0].source, 'own');
  assert.deepEqual(input[0], { id: 'a', title: 'A', ingredients: ['egg'], source: 'own' });
});
