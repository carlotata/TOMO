// Shared prompt and text helpers for the language-model answers.
// The plain RAG result (askNib) is always the source of recipe cards and the
// fallback answer, so the model only rewrites short grounded answers. It may
// also propose one simple new recipe using only kitchen ingredients; that
// recipe is learned and kept on the device.

import { INGREDIENT_MAP } from './ingredients.js';

export const SYSTEM_PROMPT =
  "You are Nib, the Tomo kitchen helper. Use the recipes and kitchen facts in the message first. Do not invent amounts, brands or steps you cannot explain simply. Write 1 to 3 short sentences in plain, friendly English. Name the best recipe and say what is still missing from the kitchen. Do not use lists, markdown or symbols. If no given recipe fits, you may add up to 2 new simple recipes using only ingredients named in the kitchen. Give each a clear, appetising name (not just the ingredient list). Put each new recipe on its own last line in this exact format: LEARN: {\"title\":\"Tomato Egg Skillet\",\"time\":15,\"serves\":2,\"level\":\"Easy\",\"category\":\"Quick bite\",\"ingredients\":[\"egg\",\"tomato\",\"olive oil\"],\"steps\":[\"Step one.\",\"Step two.\"],\"description\":\"One short sentence.\"} The LEARN line is hidden from the cook and saved on their device.";

function nameOf(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

export function buildPrompt(query, have, rag, accountStatus = 'guest') {
  const lines = [];
  const haveNames = [...have].map(nameOf);
  lines.push(`Kitchen: ${haveNames.length ? haveNames.join(', ') : 'nothing ticked yet'}.`);
  lines.push(`Account: ${accountStatus}. Guest chat has no cross-device memory; signed-in chat can persist.`);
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

// Turns raw model text into clean display paragraphs. LEARN lines are hidden.
export function splitAnswer(raw) {
  return String(raw || '')
    .replace(/\r/g, '')
    .split('\n')
    .filter((line) => !/^\s*LEARN\s*:/i.test(line))
    .join('\n')
    .replace(/[*#`_]/g, '')
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-•]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 6);
}

// Pulls up to 3 LEARN: JSON lines out of a raw model answer.
export function extractLearned(raw) {
  const found = [];
  const lines = String(raw || '').replace(/\r/g, '').split('\n');
  for (const line of lines) {
    const match = line.match(/^\s*LEARN\s*:\s*(.+)$/i);
    if (!match) continue;
    const body = match[1].trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
    try {
      const parsed = JSON.parse(body);
      if (parsed && typeof parsed.title === 'string') found.push(parsed);
    } catch {
      // Ignore a broken LEARN line; the visible answer still shows.
    }
    if (found.length >= 3) break;
  }
  return found;
}

// Stores only the fields we persist for an assistant message.
export function forStorage(message) {
  return {
    id: message.id,
    role: message.role,
    threadId: message.threadId || 'main',
    paragraphs: message.paragraphs ?? [],
    plain: message.plain ?? [],
    suggestions: message.suggestions ?? [],
    source: message.source ?? 'rag',
    learned: message.learned ?? [],
    generated: message.generated ?? [],
    createdAt: message.createdAt,
    synced: false,
  };
}
