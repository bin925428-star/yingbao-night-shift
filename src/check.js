// Environment / connectivity check (skeleton, 2026-12-17).
// Scout/Fixer/Reporter agents are built with Tirion during the hackathon.
import { readFileSync } from "node:fs";
import { chatCompletionsModel } from "@future-agi/omega-core";

for (const pkg of ["omega", "omega-core", "omega-memory"]) {
  const meta = JSON.parse(
    readFileSync(new URL(`../node_modules/@future-agi/${pkg}/package.json`, import.meta.url), "utf8"),
  );
  console.log(`@future-agi/${pkg}@${meta.version} OK`);
}
console.log(`chatCompletionsModel: ${typeof chatCompletionsModel}`);
console.log(`node ${process.version}`);

const baseUrl = process.env.OMEGA_MODEL_BASE_URL;
const apiKey = process.env.FREELLMAPI_KEY ?? process.env.OMEGA_MODEL_API_KEY;
if (baseUrl && apiKey) {
  const res = await fetch(`${baseUrl.replace(/\/$/, "")}/models`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  console.log(`gateway /models -> HTTP ${res.status}`);
} else {
  console.log("gateway test pending: set OMEGA_MODEL_BASE_URL and FREELLMAPI_KEY");
}
