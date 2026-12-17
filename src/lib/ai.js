// Shared prompt and text helpers for the language-model answers.
// The plain RAG result (askNib) is always the source of recipe cards and the
// fallback answer, so the model only rewrites short grounded answers.

import { INGREDIENT_MAP } from './ingredients.js';

export const SYSTEM_PROMPT =
  "You are Nib, the Tomo kitchen helper. Use only the recipes and kitchen facts in the message. Do not invent recipes, amounts or ingredients. Write 1 to 3 short sentences in plain, friendly English. Name the best recipe and say what is still missing from the kitchen. Do not use lists, markdown or symbols.";

function nameOf(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

export function buildPrompt(query, have, rag) {
  const lines = [];
  const haveNames = [...have].map(nameOf);
  lines.push(`Kitchen: ${haveNames.length ? haveNames.join(', ') : 'nothing ticked yet'}.`);
  lines.push('Recipes:');
  const top = (rag.suggestions || []).slice(0, 3);
  if (top.length === 0) lines.push('(none matched the question)');
  top.forEach((item, index) => {
    const recipe = item.recipe;
    const missing = item.missing.map(nameOf).join(', ');
    lines.push(
      `${index + 1}. ${recipe.title} (${recipe.time} min, serves ${recipe.serves}, ${recipe.level}, ${recipe.category}): ${recipe.description} Kitchen has ${item.haveCount} of ${item.total}. ${
        item.missing.length ? `Missing: ${missing}.` : 'Nothing missing.'
      } Steps: ${recipe.steps.slice(0, 2).join(' ')}`
    );
  });
  lines.push(`Plain answer: ${(rag.paragraphs || []).join(' ')}`);
  lines.push(`Question: ${query}`);
  return lines.join('\n');
}

// Turns raw model text into clean display paragraphs.
export function splitAnswer(raw) {
  return String(raw || '')
    .replace(/\r/g, '')
    .replace(/[*#`_]/g, '')
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-•]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 6);
}

// Stores only the fields we persist for an assistant message.
export function forStorage(message) {
  return {
    id: message.id,
    role: message.role,
    paragraphs: message.paragraphs ?? [],
    plain: message.plain ?? [],
    suggestions: message.suggestions ?? [],
    source: message.source ?? 'rag',
    createdAt: message.createdAt,
    synced: false,
  };
}
