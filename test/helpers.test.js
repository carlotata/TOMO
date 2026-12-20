// Node's built-in test runner covers the pure helpers with the most edge
// cases: answer and idea parsing, hidden LEARN recipes and recipe matching.
// Run with `npm test` (node --test test/). No framework, no DOM.

import test from 'node:test';
import assert from 'node:assert/strict';
import { splitAnswer, extractLearned, parseIdeas } from '../src/lib/ai.js';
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

test('splitAnswer handles empty input and caps the line count', () => {
  assert.deepEqual(splitAnswer(''), []);
  assert.deepEqual(splitAnswer(null), []);
  const many = Array.from({ length: 30 }, (_, i) => `line ${i}`).join('\n');
  assert.equal(splitAnswer(many).length, 18);
  assert.equal(splitAnswer('x'.repeat(1400))[0].length, 1200);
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

const recipes = [
  { id: 'a', title: 'A', ingredients: ['egg', 'rice'] },
  { id: 'b', title: 'B', ingredients: ['egg'] },
  { id: 'c', title: 'C', ingredients: ['egg', 'rice', 'onion'] },
  { id: 'd', title: 'D', ingredients: ['egg', 'rice'] },
];

test('scoreRecipes keeps the saved order when nothing is ticked', () => {
  const ranked = scoreRecipes(recipes, new Set());
  assert.deepEqual(ranked.map((r) => r.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(ranked.map((r) => r.order), [0, 1, 2, 3]);
  assert.deepEqual(ranked[1].missing, ['egg']);
  assert.equal(ranked[1].haveCount, 0);
  assert.equal(ranked[1].total, 1);
});

test('scoreRecipes ranks fewest missing, then most in the kitchen, then order', () => {
  const ranked = scoreRecipes(recipes, new Set(['egg', 'rice']));
  assert.deepEqual(ranked.map((r) => r.id), ['a', 'd', 'b', 'c']);
  assert.deepEqual(ranked[0].missing, []);
  assert.equal(ranked[0].haveCount, 2);
  assert.deepEqual(ranked[2].missing, []);
  assert.equal(ranked[2].haveCount, 1);
  assert.deepEqual(ranked[3].missing, ['onion']);
});

test('scoreRecipes accepts an array, does not mutate the input, and keeps extra fields', () => {
  const input = [{ id: 'a', title: 'A', ingredients: ['egg'], source: 'own' }];
  const ranked = scoreRecipes(input, ['egg']);
  assert.equal(ranked[0].source, 'own');
  assert.equal(ranked[0].missing.length, 0);
  assert.deepEqual(input[0], { id: 'a', title: 'A', ingredients: ['egg'], source: 'own' });
  assert.deepEqual(scoreRecipes(null, null), []);
  assert.deepEqual(scoreRecipes([{ id: 'x', title: 'X' }], ['egg'])[0].missing, []);
});
