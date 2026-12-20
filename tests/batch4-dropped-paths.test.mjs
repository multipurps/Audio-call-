import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (p) => readFileSync(p, 'utf8');

test('batch4: no live route selects classic/grok/fish/deepgram', () => {
  assert.equal(existsSync('pipecat-service/app/pipeline.py'), false);
  assert.equal(existsSync('pipecat-service/app/grok_realtime.py'), false);
  assert.equal(existsSync('pipecat-service/app/grok_conversation.py'), false);
  assert.equal(existsSync('pipecat-service/app/vocal.py'), false);
  const config = read('pipecat-service/app/config.py');
  assert.match(config, /CALL_ENGINES = \("auto", "live"\)/);
  assert.doesNotMatch(config, /return "classic"/);
  const conv = read('pipecat-service/app/conversation.py');
  assert.doesNotMatch(conv, /_fallback_to_classic|build_pipeline/);
  assert.match(conv, /gpt-live-start-failed/);
  const agent = read('pipecat-service/app/agent_conversation.py');
  assert.doesNotMatch(agent, /GrokRealtimeClient|api\.x\.ai/);
  assert.match(agent, /provider != "inworld"/);
  const route = read('lib/agentRoute.js');
  assert.doesNotMatch(route, /api\.x\.ai|LIVE_VOICES|provider: 'grok'/);
  const render = read('pipecat-service/render.yaml');
  assert.doesNotMatch(render, /value: fish|FISH_API_KEY/);
});

test('batch4: agent greeting held until answer; silence wired to max_silent_turns', () => {
  const agent = read('pipecat-service/app/agent_conversation.py');
  assert.match(agent, /async def note_call_active/);
  assert.match(agent, /_silence_watcher/);
  assert.match(agent, /max_silent_turns/);
});

test('batch4: avatar greeting delay is a short settle, anam prompt cached', () => {
  assert.match(read('wacalls-media-core.js'), /delayMs = 600/);
  assert.match(read('lib/anamLink.js'), /avatarPromptCache/);
});
