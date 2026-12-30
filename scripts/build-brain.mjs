// Generates the two runtime copies of the one Emysa brain spec (brain/emysa-brain.json).
// Vercel (JS) and Render (Python) are separate deploys and cannot import each other, so
// the single authored file is compiled into both. `--check` fails if either is stale.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(fs.readFileSync(path.join(root, 'brain/emysa-brain.json'), 'utf8'));
const { _note, ...core } = spec;
const BANNER = 'GENERATED from brain/emysa-brain.json by scripts/build-brain.mjs. Do not edit by hand.';

export function renderJs() {
  return `// ${BANNER}\nexport const BRAIN = Object.freeze(${JSON.stringify(core, null, 2)});\n\n` +
`const q = (list) => list.map((s) => \`"\${s}"\`).join(', ');\n` +
`export const NAME = BRAIN.name;\n` +
`export const bannedPhrases = () => q(BRAIN.assistantSpeak);\n` +
`export const stockAcknowledgements = () => q(BRAIN.stockAcknowledgements);\n` +
`export const vocalMarkerList = () => [...BRAIN.vocalMarkers.sounds, ...BRAIN.vocalMarkers.tones].map((s) => \`[\${s}]\`).join(', ');\n` +
`export const companionIdentity = () => \`You are \${BRAIN.name} — \${BRAIN.character}.\`;\n` +
`export const assistantIdentity = () => \`You are \${BRAIN.name}, \${BRAIN.assistantRole}.\`;\n` +
`export const boundaryLines = () => Object.values(BRAIN.boundaries);\n` +
`export const OBJECTIVE_BOUNDARY_RULES = BRAIN.objectiveBoundary;\n`;
}

export function renderPy() {
  return `"""${BANNER}"""\nimport json as _json\n\nBRAIN = _json.loads(${JSON.stringify(JSON.stringify(core))})\n\n` +
`NAME = BRAIN["name"]\n\n\n` +
`def _q(items):\n    return ", ".join('"' + s + '"' for s in items)\n\n\n` +
`def banned_phrases() -> str:\n    return _q(BRAIN["assistantSpeak"])\n\n\n` +
`def stock_acknowledgements() -> str:\n    return _q(BRAIN["stockAcknowledgements"])\n\n\n` +
`STOCK_ACKNOWLEDGEMENTS = tuple(BRAIN["stockAcknowledgements"])\n\n\n` +
`def assistant_identity() -> str:\n    return f"You are {BRAIN['name']}, {BRAIN['assistantRole']}."\n\n\n` +
`def boundary_lines() -> list[str]:\n    return list(BRAIN["boundaries"].values())\n\n\n` +
`def vocal_marker_list() -> str:\n    v = BRAIN["vocalMarkers"]\n    return ", ".join("[" + s + "]" for s in [*v["sounds"], *v["tones"]])\n\n\n` +
`def companion_identity() -> str:\n    return f"You are {BRAIN['name']} — {BRAIN['character']}."\n\n\nOBJECTIVE_BOUNDARY_RULES = BRAIN["objectiveBoundary"]\n`;
}

const targets = [
  ['lib/brainCore.js', renderJs()],
  ['pipecat-service/app/brain_core.py', renderPy()],
];
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  let stale = false;
  for (const [rel, body] of targets) {
    const p = path.join(root, rel);
    const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
    if (check) { if (cur !== body) { stale = true; console.error('stale:', rel); } }
    else fs.writeFileSync(p, body);
  }
  if (check && stale) process.exit(1);
}
