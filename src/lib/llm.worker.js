// Runs the WebLLM engine off the main thread so chat scrolling and typing stay
// smooth while the on-device model generates.
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (message) => handler.onmessage(message);
