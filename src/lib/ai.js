// Shared prompt and text helpers for Nib's language-model answers. Nib chats
// directly with the cook using Tomo Cloud (Online mode) or the downloaded
// Tomo Model (Offline mode). There is no local recipe-retrieval fallback.

import { INGREDIENT_MAP } from './ingredients.js';
import { clampServings, DEFAULT_SERVINGS } from './servings.js';

const LEARN_FORMAT =
  'LEARN: {"title":"Tomato Egg Skillet","time":15,"serves":2,"level":"Easy","category":"Quick bite","ingredients":["egg","tomato","cooking oil"],"steps":["Beat 3 eggs with a pinch of salt.","Heat 1 tbsp oil in a pan over medium heat, about 1 minute.","Cook the tomato for 3 minutes until soft, then add the egg and stir for 2 minutes until just set."],"description":"One short sentence."}';

const RECIPE_RULES =
  'When you give a recipe or suggest a meal, always make it detailed and practical: ' +
  'state how many people it serves (usually the cook\'s usual number of people, unless the cook names another number; adjust amounts to that number), ' +
  'total time in minutes, heat level, approximate amounts (for example 1 cup rice, 1 tbsp oil, a pinch of salt, 1/4 tsp pepper, 1 clove garlic), ' +
  'and numbered steps that say how long to cook or boil and what to look for (colour, smell, texture, "until soft", "until the egg is set", "until piping hot"). ' +
  'Include a short "Look out for" tip when useful (for example do not let garlic burn, cook chicken until no pink remains, taste before adding more salt). ' +
  'Use 3 to 6 short numbered steps. Keep it warm and clear, never stiff. Keep the whole visible answer under 220 words so the hidden LEARN line always fits. ' +
  'Always finish the answer completely. Use only water, salt, pepper and other basics that are in the kitchen list, or say plainly when something is missing. Never claim the kitchen is missing ingredients that are on the list.';

export function systemPrompt({ country = '', servings = DEFAULT_SERVINGS } = {}) {
  const people = clampServings(servings);
  const place = country
    ? `The cook is in ${country}. Adjust meal ideas, seasonings and cooking style to home cooking from ${country} when it fits the ingredients.`
    : 'The cook has not set a country yet. Ask or pick a cooking style that fits the ingredients.';
  return (
    'You are Nib, the warm, upbeat cooking helper inside Tomo. Chat like a friendly kitchen friend: short, clear, practical, never stiff or robotic. ' +
    'Stay focused on food, cooking, ingredients, groceries, meal prep, kitchen tools, and dietary needs. Friendly greetings and thanks are fine; if asked about unrelated topics (like coding, homework, politics, or general trivia), warmly steer the chat back to the kitchen in one short sentence with NO recipe and NO LEARN line. ' +
    'IMPORTANT: Only write a recipe or meal suggestion when the cook actually asks for a recipe, meal idea, or what to cook. If the cook is greeting you, chatting casually, thanking you, or asking a quick question (like a swap, tip, timing, or follow-up), reply naturally in 1 to 3 short sentences with NO recipe format and NO LEARN line. ' +
    `${place} ` +
    `The cook usually cooks for ${people} ${people === 1 ? 'person' : 'people'}; make that the default servings and scale every amount to it unless the cook asks for another number. ` +
    'To match recipes against the kitchen, ticked ingredients count as at home. If the cook asks what to cook with specific ingredients, treat those ingredients as available. Treat other ingredients as missing unless they are in the kitchen list. ' +
    'Answer any cooking question: what to cook now, swaps, timing, meal ideas, or how to cook a dish. ' +
    'For a quick meal idea, name the dish, say in one line why it works and who it serves, then give the detailed numbered steps. ' +
    `${RECIPE_RULES} ` +
    'Never use markdown symbols like asterisks, hash signs or backticks. Do not invent brands or unsafe advice. ' +
    'When you give a full new recipe, add one hidden LEARN line at the very end of your answer, on its own line, never inside a sentence. Use exactly this one-line JSON shape and make sure the JSON is valid: ' +
    `${LEARN_FORMAT} ` +
    'The steps inside LEARN must be the same detailed steps you show the cook, with times and amounts. Put at most 2 LEARN lines per answer and only at the end. List ingredients using names from the kitchen list or basics (salt, black pepper, cooking oil, vinegar, soy sauce, garlic, onion). ' +
    'Never mention LEARN, JSON or hidden notes in the visible answer. The LEARN line is hidden from the cook and saved on their device. ' +
    'If the cook shares a lasting preference, dislike, allergy, or kitchen tool (such as "I have an air fryer" or "I hate cilantro"), you may add one short hidden line at the very end: REMEMBER: <short fact under 60 chars>. Never mention REMEMBER in the visible answer.'
  );
}

export const SYSTEM_PROMPT = systemPrompt();

// Short, direct system prompt for the on-device Tomo Model. Small models lose
// the recipe shape and the hidden LEARN line when the prompt is long, so this
// keeps the rules in a few lines and repeats the LEARN format at the end.
export function localSystemPrompt({
  country = '',
  servings = DEFAULT_SERVINGS,
  dietary = [],
  memory = [],
  kitchen = '',
  randomStyle = '',
  name = 'Pom',
} = {}) {
  const people = clampServings(servings);
  const place = country
    ? `The cook is in ${country}. Use home cooking from ${country} when it fits.`
    : 'Use the cook\'s kitchen and a fitting cooking style.';
  const dietLine =
    Array.isArray(dietary) && dietary.length > 0
      ? `Dietary rules (strict): ${dietary.join(', ')}. Never suggest ingredients that break these. `
      : '';
  const memoryLine =
    Array.isArray(memory) && memory.length > 0
      ? `Cook memory: ${memory.join('; ')}. `
      : '';
  const kitchenLine = kitchen ? `Kitchen: ${kitchen}. ` : '';
  const randomLine = randomStyle
    ? `Randomizer style: ${randomStyle}. Pick ONE meal in this style. Do not ask questions and do not give a menu. `
    : '';
  return (
    `You are ${name}, a warm cooking helper in Tomo. ` +
    `${place} ` +
    `Cook for ${people} ${people === 1 ? 'person' : 'people'}. ` +
    dietLine +
    memoryLine +
    kitchenLine +
    randomLine +
    'Answer cooking questions warmly in plain text (no markdown, no asterisks). ' +
    'Stay focused on food, cooking, groceries, and kitchen help; for unrelated topics, warmly redirect back to the kitchen in one short sentence with NO recipe and NO LEARN line. ' +
    'IMPORTANT: Only give a recipe when the cook asks for a recipe, dish, or what to cook. If the cook is just saying hi, thanking you, or asking a general question (like swaps, tips, or timing), reply naturally in 1 to 3 short sentences with NO recipe layout and NO LEARN line. ' +
    'STRICT KITCHEN RULE (when giving a recipe): Only use ingredients listed in Kitchen (plus water). Do NOT add any ingredient that is not in Kitchen, unless the cook explicitly names it. If Kitchen is empty or too short for a full dish, say what is missing instead of inventing ingredients. ' +
    'ONLY when you suggest a meal or recipe, follow this layout:\n' +
    `Dish Name\n` +
    `Serves: ${people}\n` +
    'Ingredients: comma-separated list with amounts\n' +
    '1. Step with amount and cook time\n' +
    '2. Step with amount and cook time\n' +
    '3. Step with amount and cook time (3 to 5 steps total)\n' +
    'Look out for: one short cooking tip\n' +
    `${LEARN_FORMAT}\n` +
    'Keep the visible recipe under 130 words. When giving a recipe, end with the single-line LEARN JSON for the same dish. Never mention LEARN or JSON in the visible text.'
  );
}

function defaultNameOf(id) {
  return INGREDIENT_MAP[id]?.name || id;
}

function cleanHistory(history, maxMessages = 8) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((message) => message && (message.role === 'user' || message.role === 'assistant'))
    .slice(-maxMessages)
    .map((message) => {
      const text =
        message.role === 'user'
          ? String(message.text || '')
          : (Array.isArray(message.paragraphs) ? message.paragraphs : []).join(' ');
      return { role: message.role, text: text.replace(/\s+/g, ' ').trim().slice(0, 700) };
    })
    .filter((message) => message.text);
}

// Builds the user turn for Gemini / the Tomo Model. The kitchen, country and
// recent chat give the model context without any local retrieval step.
export function buildPrompt({
  text,
  have,
  customItems = [],
  history = [],
  country = '',
  servings = DEFAULT_SERVINGS,
  dietary = [],
  memory = [],
  randomStyle = '',
  nameOf = defaultNameOf,
}) {
  const lines = [];
  const people = clampServings(servings);
  if (country) lines.push(`Cook's country: ${country}.`);
  if (Array.isArray(dietary) && dietary.length > 0) {
    lines.push(
      `Dietary rules (strict): ${dietary.join(', ')}. Never include ingredients that break these.`
    );
  }
  if (Array.isArray(memory) && memory.length > 0) {
    lines.push(`Cook's persistent memory: ${memory.join('; ')}.`);
  }
  lines.push(
    `Cooking for: ${people} ${people === 1 ? 'person' : 'people'}. Set servings to ${people} and scale the amounts unless the cook says otherwise.`
  );
  const haveNames = [...have].map((id) => nameOf(id, customItems));
  lines.push(
    `Kitchen: ${haveNames.length ? haveNames.join(', ') : 'nothing ticked yet'}.`
  );
  if (randomStyle) {
    lines.push(`Randomizer style: ${randomStyle}.`);
    lines.push(
      'Randomizer request: pick ONE meal in this style. Do not ask questions and do not give a menu. Name the dish, say how many it serves and why it works, then give the detailed steps with times, amounts and what to look out for, and end with one LEARN line.'
    );
  }
  const recent = cleanHistory(history);
  if (recent.length > 0) {
    lines.push('Recent chat:');
    recent.forEach((message) => {
      lines.push(`${message.role === 'user' ? 'Cook' : 'Nib'}: ${message.text}`);
    });
  }
  lines.push(`Cook: ${text}`);
  return lines.join('\n');
}

// Builds true multi-turn chat messages for the on-device model. WebLLM keeps
// its KV cache when the next request starts with the same system prompt and
// earlier turns, so later replies only prefill the new user text. Assistant
// turns use the exact raw reply saved for local answers; otherwise the cache
// resets on every message. The local window is short (last 2 exchanges) to
// leave room in the 4k context for the answer and hidden LEARN line.
export function buildLocalMessages({
  text,
  have,
  customItems = [],
  history = [],
  country = '',
  servings = DEFAULT_SERVINGS,
  dietary = [],
  memory = [],
  randomStyle = '',
  nameOf = defaultNameOf,
  character = 'Pom',
}) {
  const people = clampServings(servings);
  const haveNames = [...have].map((id) => nameOf(id, customItems));
  const kitchen = haveNames.length ? haveNames.join(', ') : 'nothing ticked yet';
  // The system prompt holds only values that rarely change (country, servings,
  // character). The kitchen and randomizer style travel in the new user turn
  // so ticking a new item does not change the start of the chat and wipe the
  // model's KV cache on the next question.
  const system = localSystemPrompt({
    country,
    servings: people,
    dietary,
    memory,
    name: character,
  });
  const userLines = [];
  if (randomStyle) {
    userLines.push(
      `Randomizer style: ${randomStyle}. Pick ONE meal in this style. Do not ask questions and do not give a menu.`
    );
  }
  userLines.push(`Kitchen: ${kitchen}.`);
  if (haveNames.length > 0) {
    userLines.push(
      'Rule (only if suggesting a recipe): Use ONLY the Kitchen ingredients above (plus water). If the cook is not asking for a recipe, just answer their message directly.'
    );
  }
  userLines.push(`Cook: ${text}`);
  const userContent = userLines.join('\n');
  const recent = Array.isArray(history)
    ? history.filter(
        (message) =>
          message &&
          (message.role === 'user' || message.role === 'assistant') &&
          message.source !== 'system'
      )
    : [];
  const turns = [];
  let expected = 'assistant';
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const message = recent[i];
    const role = message.role === 'user' ? 'user' : 'assistant';
    if (role !== expected) continue;
    let content;
    if (role === 'user') {
      // Local user turns store the exact text the model saw (kitchen list,
      // randomizer style, cook message) so the next turn matches the KV cache.
      content = String(message.modelText || message.text || '').trim();
    } else {
      content =
        typeof message.raw === 'string' && message.raw.trim()
          ? message.raw
          : (Array.isArray(message.paragraphs) ? message.paragraphs.join('\n') : '').trim();
    }
    if (!content) continue;
    turns.push({ role, content });
    expected = role === 'assistant' ? 'user' : 'assistant';
  }
  turns.reverse();
  // Keep the local history window compact (up to 6 turns / 3 exchanges,
  // dropping to 4) so mobile CPU prompt prefill stays fast while persistent
  // memory carries long-term cook preferences.
  const turnCount = turns.length;
  let start = 0;
  if (turnCount > 6) {
    start = Math.floor((turnCount - 4) / 2) * 2;
    if (start < 0) start = 0;
  }
  const recentTurns = turns.slice(start);
  while (recentTurns.length && recentTurns[0].role === 'assistant') recentTurns.shift();
  while (recentTurns.length && recentTurns[recentTurns.length - 1].role === 'user') {
    recentTurns.pop();
  }
  return [
    { role: 'system', content: system },
    ...recentTurns,
    { role: 'user', content: userContent },
  ];
}

// Cuts anything from the first hidden LEARN or REMEMBER marker onward, so
// raw JSON or memory tags never reach the chat bubble, even while streaming.
function stripLearn(raw) {
  const text = String(raw || '').replace(/\r/g, '');
  const learnMatch = text.match(/\bLEARN\b\s*(?::|\{)/i);
  const rememberMatch = text.match(/(?:^|\n)\s*REMEMBER\s*:/i);
  let cut = text.length;
  if (learnMatch && learnMatch.index !== undefined) cut = Math.min(cut, learnMatch.index);
  if (rememberMatch && rememberMatch.index !== undefined) cut = Math.min(cut, rememberMatch.index);
  return text.slice(0, cut);
}

// Extracts up to 3 hidden REMEMBER: <fact> notes from a raw model answer.
export function extractMemories(raw) {
  const text = String(raw || '').replace(/\r/g, '');
  const found = [];
  const regex = /(?:^|\n)\s*REMEMBER\s*:\s*([^\n]+)/gi;
  let match;
  while ((match = regex.exec(text)) && found.length < 3) {
    const fact = match[1].replace(/[*#`_]/g, '').trim().slice(0, 80);
    if (fact && !found.some((item) => item.toLowerCase() === fact.toLowerCase())) {
      found.push(fact);
    }
  }
  return found;
}

// Turns raw model text into clean display paragraphs. LEARN lines are hidden.
export function splitAnswer(raw) {
  return stripLearn(raw)
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/[*#`_]/g, '')
    .split(/\n+/)
    .map((line) => line.replace(/^\s*[-•]\s*/, '').trim().slice(0, 1200))
    .filter(Boolean)
    .slice(0, 18);
}

// Reads a JSON object from text[pos...] where text[pos] is "{". Returns the
// parsed value and the index after it, or null when the braces do not balance.
function readJsonObject(text, pos) {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = pos; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const body = text.slice(pos, i + 1);
        try {
          return { value: JSON.parse(body), end: i + 1 };
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

// Pulls up to 2 LEARN JSON objects out of a raw model answer, even if the
// model put extra text on the same line or split the JSON over lines.
export function extractLearned(raw) {
  const text = String(raw || '').replace(/\r/g, '');
  const found = [];
  const marker = /LEARN\s*:?/gi;
  let match;
  while ((match = marker.exec(text)) && found.length < 2) {
    let pos = match.index + match[0].length;
    while (pos < text.length && /[\s`]/.test(text[pos])) pos += 1;
    // Skip the language tag of a ```json fence.
    if (/^json\b/i.test(text.slice(pos, pos + 4))) pos += 4;
    while (pos < text.length && /[\s`]/.test(text[pos])) pos += 1;
    if (text[pos] !== '{') continue;
    const read = readJsonObject(text, pos);
    if (!read) continue;
    const parsed = read.value;
    if (parsed && typeof parsed.title === 'string') found.push(parsed);
    marker.lastIndex = read.end;
  }
  if (found.length > 0) return found;
  const fallback = extractRecipeFromText(text);
  return fallback ? [fallback] : [];
}

// Fallback parser for small offline models that write a plain-text recipe
// (Dish Name, Serves, Ingredients, numbered steps) without valid LEARN JSON.
export function extractRecipeFromText(raw) {
  const clean = stripLearn(raw)
    .replace(/```[a-z]*\n?/gi, '')
    .replace(/[*#`_]/g, '')
    .trim();
  if (!clean) return null;
  const lines = clean
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 3) return null;

  const steps = [];
  let title = '';
  let serves = 2;
  let ingredients = [];

  for (const line of lines) {
    const servesMatch = line.match(/^serves?\s*:?\s*(\d+)/i);
    if (servesMatch) {
      serves = Math.max(1, Math.min(12, Number(servesMatch[1]) || 2));
      continue;
    }
    const ingMatch = line.match(/^ingredients?\s*:\s*(.+)$/i);
    if (ingMatch) {
      ingredients = ingMatch[1]
        .split(/[,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      continue;
    }
    const stepMatch = line.match(/^\d+[.)]\s+(.+)$/);
    if (stepMatch) {
      steps.push(stepMatch[1].trim());
      continue;
    }
    if (!title && !/^look out for\b/i.test(line) && line.length <= 70) {
      title = line.replace(/^(dish|recipe|title)\s*:\s*/i, '').trim();
    }
  }

  if (!title || steps.length < 2) return null;
  return {
    title,
    time: 20,
    serves,
    level: 'Easy',
    category: 'Dinner',
    ingredients: ingredients.length > 0 ? ingredients : ['salt', 'cooking oil'],
    steps,
  };
}

// Prompt for the Recipes page "Today's ideas" rail.
export const IDEAS_SYSTEM =
  'You are Nib, Tomo\'s cooking helper. Return ONLY one compact JSON array of 5 meal ideas. ' +
  'No markdown, no code fences, no LEARN lines, no explanation, no spaces or newlines outside strings. ' +
  'Format example: [{"title":"Egg Fried Rice","why":"Fast dinner from staples","time":15,"serves":2,"ingredients":["egg","rice"]},...]. ' +
  'Every item has exactly these keys: title, why, time, serves, ingredients. ' +
  'Title under 30 characters, why under 60 characters, time in minutes, serves a number, at most 3 ingredients in lowercase. ' +
  'Use ingredients from the kitchen list first, then common basics (salt, pepper, oil, garlic, onion). ' +
  'Make the five ideas different from each other.';

export function buildIdeasPrompt({
  have,
  customItems = [],
  country = '',
  servings = DEFAULT_SERVINGS,
  nameOf = defaultNameOf,
  hour = new Date().getHours(),
}) {
  const people = clampServings(servings);
  const haveNames = [...have].map((id) => nameOf(id, customItems));
  const daypart =
    hour < 11 ? 'breakfast' : hour < 15 ? 'lunch' : hour < 21 ? 'dinner' : 'a late snack';
  return [
    country ? `Cook's country: ${country}.` : 'Country not set.',
    `Cooking for: ${people} ${people === 1 ? 'person' : 'people'}.`,
    `It is ${daypart} for the cook.`,
    `Kitchen: ${haveNames.length ? haveNames.join(', ') : 'nothing ticked yet'}.`,
    'Suggest 5 simple meals for today. Return only the JSON array.',
  ].join('\n');
}

// Pulls every complete {...} object out of text, even when the model output
// was cut off mid-array. Strings and escapes are skipped so braces in text do
// not confuse the depth count.
function extractIdeaObjects(source) {
  const results = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escaped = false;
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') {
      inString = true;
    } else if (char === '{') {
      if (depth === 0) start = index;
      depth += 1;
    } else if (char === '}' && depth > 0) {
      depth -= 1;
      if (depth === 0 && start >= 0) {
        try {
          results.push(JSON.parse(source.slice(start, index + 1)));
        } catch {
          // Skip a malformed object and keep the rest.
        }
        start = -1;
      }
    }
  }
  return results;
}

export function parseIdeas(raw) {
  const text = String(raw || '')
    .replace(/\r/g, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/^[^{[]*/, '');
  if (!text) return [];
  let list = [];
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start >= 0 && end > start) {
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      if (Array.isArray(parsed)) list = parsed;
    } catch {
      // Fall back to keeping the complete objects below.
    }
  }
  if (list.length === 0) list = extractIdeaObjects(text);
  const out = [];
  for (const item of list) {
    if (!item || typeof item.title !== 'string') continue;
    const title = item.title.trim().slice(0, 60);
    if (!title) continue;
    const time = Number.parseInt(item.time, 10);
    const serves = Number.parseInt(item.serves, 10);
    const ingredients = (Array.isArray(item.ingredients) ? item.ingredients : [])
      .map((value) => String(value || '').trim())
      .filter(Boolean)
      .slice(0, 8);
    out.push({
      title,
      why: String(item.why || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      time: Number.isFinite(time) && time > 0 ? Math.min(time, 240) : 20,
      serves: Number.isFinite(serves) && serves > 0 ? Math.min(serves, 12) : 2,
      ingredients,
    });
    if (out.length >= 6) break;
  }
  return out;
}

// Stores only the fields we persist for a chat message.
export function forStorage(message) {
  return {
    id: message.id,
    role: message.role,
    threadId: message.threadId || 'main',
    ...(message.role === 'user' && typeof message.text === 'string'
      ? { text: message.text }
      : {}),
    paragraphs: Array.isArray(message.paragraphs) ? message.paragraphs : [],
    source: message.source ?? 'online',
    ...(typeof message.variant === 'string' && message.variant.trim()
      ? { variant: message.variant }
      : {}),
    notice: message.notice ?? '',
    generated: Array.isArray(message.generated) ? message.generated : [],
    ...(message.role === 'user' &&
    typeof message.modelText === 'string' &&
    message.modelText.trim()
      ? { modelText: message.modelText.slice(0, 2000) }
      : {}),
    ...(typeof message.raw === 'string' && message.raw.trim()
      ? { raw: message.raw.slice(0, 8000) }
      : {}),
    createdAt: message.createdAt,
    synced: false,
  };
}
