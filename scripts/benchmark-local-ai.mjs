#!/usr/bin/env node
// Reproducible benchmark harness definition for Tomo's local AI models.
// Runs identical cooking prompts and generation settings so real device runs
// can be compared honestly without fabricating numbers.
//
// Usage:
//   node scripts/benchmark-local-ai.mjs --list
//   node scripts/benchmark-local-ai.mjs --json

export const BENCHMARK_CONFIG = {
  temperature: 0.8,
  top_p: 0.95,
  frequency_penalty: 0.25,
  presence_penalty: 0.2,
  max_tokens: 900,
};

export const BENCHMARK_MODELS = [
  {
    tier: 'lite',
    id: 'SmolLM2-360M-Instruct-q4f16_1-MLC',
    altId: 'SmolLM2-360M-Instruct-q4f32_1-MLC',
    approxSize: '380 MB',
    quantization: 'q4f16_1 / q4f32_1',
  },
  {
    tier: 'balanced',
    id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC',
    altId: 'Qwen2.5-0.5B-Instruct-q4f32_1-MLC',
    approxSize: '640 MB',
    quantization: 'q4f16_1 / q4f32_1',
  },
  {
    tier: 'full',
    id: 'Qwen2.5-1.5B-Instruct-q4f16_1-MLC',
    altId: 'Qwen2.5-1.5B-Instruct-q4f32_1-MLC',
    approxSize: '1.6 GB',
    quantization: 'q4f16_1 / q4f32_1',
  },
];

export const BENCHMARK_PROMPTS = [
  {
    id: 'eggs-tomatoes-rice',
    prompt: 'Suggest a meal using eggs, tomatoes and rice.',
  },
  {
    id: 'chicken-adobo',
    prompt: 'Generate a complete Filipino chicken adobo recipe.',
  },
  {
    id: 'substitute-ingredient',
    prompt: 'What can I substitute for soy sauce if it is unavailable?',
  },
  {
    id: 'scale-servings',
    prompt: 'Adjust a 2-serving garlic fried rice recipe to serve 6 people.',
  },
  {
    id: 'cook-rice',
    prompt: 'Explain how to cook white rice properly on the stovetop.',
  },
  {
    id: 'limited-inventory',
    prompt: 'Generate a recipe using only salt, oil, garlic, onion, and pasta.',
  },
];

const args = process.argv.slice(2);
if (args.includes('--json')) {
  console.log(
    JSON.stringify(
      {
        config: BENCHMARK_CONFIG,
        models: BENCHMARK_MODELS,
        prompts: BENCHMARK_PROMPTS,
        recordedFields: [
          'modelId',
          'modelSize',
          'quantization',
          'deviceSpecs',
          'availableMemoryMB',
          'initDurationMs',
          'ttftMs',
          'tokensPerSecond',
          'totalDurationMs',
          'peakMemoryMB',
          'responseQualityNotes',
        ],
      },
      null,
      2
    )
  );
} else {
  console.log('Tomo Local AI Benchmark Suite');
  console.log('=============================');
  console.log('Models:', BENCHMARK_MODELS.map((m) => `${m.tier} (${m.id})`).join(', '));
  console.log(`Prompts: ${BENCHMARK_PROMPTS.length}`);
  console.log('Settings:', JSON.stringify(BENCHMARK_CONFIG));
  console.log('\nPrompts:');
  for (const item of BENCHMARK_PROMPTS) {
    console.log(`  - [${item.id}] ${item.prompt}`);
  }
  console.log('\nNote: Run inference measurements on target WebGPU/Android hardware to record real TTFT, tok/s and peak memory.');
}
