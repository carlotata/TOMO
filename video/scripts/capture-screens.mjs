// Captures README screenshots from the running dev server with the Remotion
// headless browser. Start `npm run dev` first, then run this script.
import { mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "..", "docs", "assets", "screens");
mkdirSync(outDir, { recursive: true });

const BASE = process.env.TOMO_URL || "http://127.0.0.1:5175";
const CHROME =
  process.env.CHROME_PATH ||
  join(root, "node_modules", ".remotion", "chrome-headless-shell", "win64", "chrome-headless-shell-win64", "chrome-headless-shell.exe");

const PANTRY = [
  "garlic",
  "onion",
  "egg",
  "tomato",
  "soy sauce",
  "rice",
  "cooking oil",
  "black pepper",
  "salt",
  "chicken",
  "spring onion",
  "chilli",
];

const PREFS = {
  chatEngine: "online",
  modelTier: "lite",
  chatStyle: "bubble",
  kitchenStyle: "accordion",
  country: "Philippines",
  profileName: "Carlo",
  servings: 4,
  learnRecipes: true,
  mealReminders: false,
  onboarded: true,
  onboardingVersion: 3,
};

const now = new Date().toISOString();
const RECIPES = [
  {
    id: "learned-1",
    title: "Garlic Rice With Fried Egg",
    description: "Crisp garlic rice, a runny fried egg and quick pickled chilli on the side.",
    emoji: "",
    accent: "#ffe7da",
    category: "One-pan",
    time: 20,
    serves: 4,
    level: "Easy",
    ingredients: ["rice", "egg", "garlic", "soy sauce", "spring onion", "chilli"],
    steps: [
      "Cook the rice a day ahead and chill it.",
      "Fry the garlic in oil until pale gold.",
      "Add the rice and soy sauce and toss for 4 minutes.",
      "Fry the eggs on medium heat for 2 minutes.",
      "Top with spring onion and chilli.",
    ],
    learned: true,
    learnedAt: now,
    createdAt: now,
    source: "tomo",
  },
  {
    id: "learned-2",
    title: "Tomato Egg Drop Soup",
    description: "A light 15-minute soup with tomato, egg ribbons and black pepper.",
    emoji: "",
    accent: "#eaf3ec",
    category: "Soup",
    time: 15,
    serves: 4,
    level: "Easy",
    ingredients: ["tomato", "egg", "onion", "garlic", "cooking oil", "black pepper", "salt"],
    steps: [
      "Soften the onion and garlic in oil.",
      "Add the tomato and cook for 4 minutes.",
      "Pour in 600 ml water and simmer.",
      "Stream in the beaten egg and stir once.",
      "Season and serve hot.",
    ],
    learned: true,
    learnedAt: now,
    createdAt: now,
    source: "tomo",
  },
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--hide-scrollbars", "--force-device-scale-factor=2"],
});

const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

const settle = async (ms = 1200) => {
  await page.evaluate(() => document.fonts.ready);
  await wait(ms);
};

await page.goto(`${BASE}/landing`, { waitUntil: "networkidle0" });
await page.evaluate(() => window.scrollTo(0, 0));
await settle(1800);
await page.screenshot({ path: join(outDir, "web-landing.png") });
console.log("web-landing.png");

await page.goto(`${BASE}/app`, { waitUntil: "networkidle0" });
await page.evaluate(
  async (pantry, prefs, recipes) => {
    localStorage.setItem("tomo:entered-app", "1");
    localStorage.setItem("cook-from-what-you-have:pantry", JSON.stringify(pantry));
    const mod = await import("/src/lib/db.js");
    await mod.setSetting("prefs", prefs);
    for (const recipe of recipes) await mod.saveLearnedRecipe(recipe);
  },
  PANTRY,
  PREFS,
  RECIPES
);
await page.reload({ waitUntil: "networkidle0" });
await settle(2200);
await page.screenshot({ path: join(outDir, "web-workspace.png") });
console.log("web-workspace.png");

// Phone views at a crisp 2x scale.
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await page.reload({ waitUntil: "networkidle0" });
await settle(2200);
await page.screenshot({ path: join(outDir, "web-kitchen-phone.png") });
console.log("web-kitchen-phone.png");

const clickText = async (label, contains = false) => {
  const clicked = await page.evaluate(
    (text, useContains) => {
      const nodes = [...document.querySelectorAll("button, a")];
      const match = nodes.find((node) =>
        useContains
          ? node.textContent.trim().startsWith(text)
          : node.textContent.trim() === text
      );
      if (!match) return false;
      match.click();
      return true;
    },
    label,
    contains
  );
  if (!clicked) console.log(`could not find "${label}"`);
  await settle(1000);
};

await clickText("Recipes");
await clickText("AI recipes", true);
// A taller capture shows the saved rows under the tabs.
await page.setViewport({ width: 390, height: 1240, deviceScaleFactor: 2 });
await settle(900);
await page.screenshot({ path: join(outDir, "web-recipes-phone.png") });
console.log("web-recipes-phone.png");
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await settle(700);

await clickText("Ask Nib");
await settle(1000);
await page.screenshot({ path: join(outDir, "web-chat-phone.png") });
console.log("web-chat-phone.png");

await browser.close();
