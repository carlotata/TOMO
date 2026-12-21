# AI Disclosure

Tomo uses two distinct AI modes:

- **TOMO OFFLINE (default):** Runs a compact open-weights instruction model locally on your device (`SmolLM2-360M-Instruct`, `Qwen2.5-0.5B-Instruct`, or `Qwen2.5-1.5B-Instruct` via WebLLM on WebGPU-compatible browsers). Responses are generated on your device without sending prompts to an external API.
- **TOMO ONLINE (optional):** Sends prompts through Tomo's server-side proxy (`/api/chat`) to the Google Gemini API.

## Limitations

- AI-generated recipes can hallucinate ingredients, omit steps, or misstate cooking times and temperatures.
- The animated thinking indicator (`Nib is thinking…`) is a visual activity indicator only; it does not represent hidden chain-of-thought reasoning.
- User prompts and model outputs are treated as untrusted text. Model output is rendered as plain text and is never executed as code or SQL.
