import type {
  LanRequests,
  LanResponses,
  LanSnapshot,
  IntentInput,
  MapInput,
} from '#desktop/contracts';
import {
  elements,
  node,
  errorMessage,
  resolveActiveMap,
  abilityModifier,
  signedModifier,
  formatSheetKey,
  orderedAbilityEntries,
} from './dom.js';
import { markdownMessage } from './markdown.js';
import { rollCard } from './roll-cards.js';
import { DicePromptSound } from './dice-prompt-sound.js';
import { DictationController } from './dictation.js';
const dicePromptSound = new DicePromptSound();
document.addEventListener('pointerdown', () => dicePromptSound.unlock(), { capture: true });
document.addEventListener('keydown', () => dicePromptSound.unlock(), { capture: true });
const tags = {
  title: 'strong',
  status: 'span',
  notice: 'p',
  join: 'form',
  name: 'input',
  game: 'main',
  seats: 'section',
  characters: 'div',
  table: 'section',
  turn: 'p',
  transcript: 'div',
  'roll-prompt': 'section',
  'roll-prompt-title': 'h2',
  'roll-prompt-detail': 'p',
  'roll-prompt-help': 'p',
  'roll-inputs': 'div',
  'roll-error': 'p',
  'roll-submit': 'button',
  intentions: 'div',
  compose: 'form',
  dictation: 'button',
  'dictation-status': 'span',
  acting: 'label',
  text: 'textarea',
  save: 'button',
  confirm: 'button',
  pass: 'button',
  now: 'button',
  withdraw: 'button',
  retry: 'button',
  map: 'section',
  maps: 'select',
  left: 'button',
  up: 'button',
  down: 'button',
  right: 'button',
  fit: 'button',
  'map-size': 'select',
  'map-notice': 'p',
  'map-image': 'img',
  sheet: 'section',
  'sheet-select': 'select',
  'sheet-content': 'div',
  journal: 'div',
} as const;
const $ = elements(tags);
let localDictation: DictationController | undefined;
let dictationContext = '';
if (window.speechInput) {
  const dictation = (localDictation = new DictationController({
    api: window.speechInput,
    contextKey: () =>
      `${location.host}:${state?.campaign.id ?? ''}:${state?.self.characterId ?? ''}:${state?.gathering?.epoch ?? ''}`,
    append: (transcript) => {
      $('text').value =
        `${$('text').value.trimEnd()}${$('text').value.trim() ? ' ' : ''}${transcript}`;
      dirty = true;
    },
    onState: (next) => {
      $('dictation').textContent =
        next.status === 'recording'
          ? 'Stop recording'
          : next.status === 'transcribing'
            ? 'Transcribing…'
            : 'Record dictation';
      $('dictation').disabled = ['requesting', 'transcribing'].includes(next.status);
      $('dictation-status').textContent =
        next.error ??
        (next.status === 'recording'
          ? 'Recording (up to 2 minutes)'
          : next.status === 'transcribing'
            ? 'Sending audio to Google for transcription…'
            : '');
    },
  }));
  void window.speechInput.speechSettings().then((settings) => {
    $('dictation').hidden = !settings.available;
    if (!settings.available) void dictation.cancel();
  });
  window.speechInput.onSpeechChange((settings) => {
    $('dictation').hidden = !settings.available;
    if (!settings.available) void dictation.cancel();
  });
  window.speechInput.onRecordingChange(() => {});
  $('dictation').onclick = () =>
    void (dictation.getState().status === 'recording' ? dictation.stop() : dictation.start());
}
const key = `dm-lan:${location.host}`;
let invitation = location.hash.slice(1);
history.replaceState(null, '', '/');
let token: string | null | undefined = sessionStorage.getItem(key),
  state: LanSnapshot,
  busy = false,
  polling = false,
  dirty = false,
  pending: IntentInput | undefined,
  mapKey = '',
  selectedMap = '',
  lastSceneMap: string | undefined,
  lastPartyMap: string | undefined,
  inspectedCharacter: string | undefined,
  viewport: MapInput['viewport'];
let rollBusy = false;
let rollRequest: { id: string; dice?: number[] } | undefined;
try {
  const savedRoll: unknown = JSON.parse(sessionStorage.getItem(key + ':roll') ?? 'null');
  if (
    typeof savedRoll === 'object' &&
    savedRoll !== null &&
    'id' in savedRoll &&
    typeof savedRoll.id === 'string'
  )
    rollRequest = savedRoll as { id: string; dice?: number[] };
} catch {}
try {
  const saved: unknown = JSON.parse(sessionStorage.getItem(key + ':pending') ?? 'null');
  if (
    typeof saved === 'object' &&
    saved !== null &&
    'id' in saved &&
    typeof saved.id === 'string' &&
    'epoch' in saved &&
    typeof saved.epoch === 'number' &&
    Number.isSafeInteger(saved.epoch) &&
    saved.epoch >= 0 &&
    'text' in saved &&
    typeof saved.text === 'string' &&
    'confirmed' in saved &&
    typeof saved.confirmed === 'boolean' &&
    'pass' in saved &&
    typeof saved.pass === 'boolean' &&
    'sendNow' in saved &&
    typeof saved.sendNow === 'boolean'
  ) {
    pending = {
      id: saved.id,
      epoch: saved.epoch,
      text: saved.text,
      confirmed: saved.confirmed,
      pass: saved.pass,
      sendNow: saved.sendNow,
    };
  }
} catch {}
if (pending) {
  $('text').value = pending.text;
  dirty = true;
}
function clearPending() {
  pending = undefined;
  sessionStorage.removeItem(key + ':pending');
}
// getRandomValues works on LAN HTTP; randomUUID is restricted to secure contexts.
function uuid() {
  const a = crypto.getRandomValues(new Uint8Array(16));
  a[6] = (a[6] & 15) | 64;
  a[8] = (a[8] & 63) | 128;
  return [...a]
    .map((b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0'))
    .join('');
}
const el = node;
function error(e: unknown) {
  $('notice').textContent = errorMessage(e);
  $('notice').hidden = false;
}
async function api<K extends keyof LanRequests>(
  path: K,
  ...args: LanRequests[K] extends undefined ? [] : [data: LanRequests[K]]
): Promise<LanResponses[K]> {
  const data = args[0];
  const r = await fetch(`/api/${path}`, {
    method: data === undefined ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${token ?? ''}`,
      ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
  const result: unknown = await r.json();
  if (!r.ok) {
    if (r.status === 401) {
      token = undefined;
      clearPending();
      sessionStorage.removeItem(key);
      $('join').hidden = false;
      $('game').hidden = true;
    }
    throw new Error(
      typeof result === 'object' &&
        result !== null &&
        'error' in result &&
        typeof result.error === 'string'
        ? result.error
        : 'Invalid server response',
    );
  }
  // The same server implements LanResponses; assertions stay at this JSON transport boundary.
  return result as LanResponses[K];
}
$('join').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await api('join', { invitation, name: $('name').value });
    token = r.token;
    sessionStorage.setItem(key, token);
    await refresh();
  } catch (e) {
    error(e);
  }
});
$('roll-submit').addEventListener('click', () => void submitRoll());
const nameOf = (id: string) => state.party.members.find((p) => p.id === id)?.name ?? id;
function render() {
  const nextDictationContext = `${location.host}:${state.campaign.id}:${state.self.characterId ?? ''}:${state.gathering?.epoch ?? ''}`;
  if (dictationContext && dictationContext !== nextDictationContext) void localDictation?.cancel();
  dictationContext = nextDictationContext;
  $('join').hidden = true;
  $('game').hidden = false;
  $('title').textContent = state.campaign.name;
  $('status').textContent =
    state.stage === 'ready'
      ? 'DM ready'
      : state.stage === 'resolving'
        ? 'DM responding…'
        : 'Waiting for host to connect DM';
  const own = state.self.characterId,
    g = state.gathering;
  $('characters').replaceChildren();
  for (const p of state.party.members) {
    const owner = state.players.find((c) => c.characterId === p.id);
    const b = el(
      'button',
      `${p.name}${owner ? ` · ${owner.name}${owner.connected ? '' : ' (offline)'}` : ''}`,
    );
    b.disabled = !!owner || !!own;
    b.setAttribute('aria-pressed', String(own === p.id));
    b.onclick = () => api('claim', { characterId: p.id }).then(refresh).catch(error);
    $('characters').append(b);
  }
  $('turn').textContent = g?.request
    ? `${g.request.kind === 'reaction' ? 'Reaction' : 'Decision'}: ${g.request.prompt}\nWaiting for ${state.required.map(nameOf).join(', ')}`
    : state.encounter
      ? `Combat · round ${state.encounter.round} · ${state.required.length ? `${state.required.map(nameOf).join(', ')} to act` : 'Waiting for host to continue the NPC turn'}`
      : `Group submission · waiting for ${
          state.required
            .filter((id) => !g?.actions[id]?.confirmed)
            .map(nameOf)
            .join(', ') || 'players to claim characters'
        }`;
  const transcript = $('transcript');
  const atBottom = transcript.scrollHeight - transcript.scrollTop - transcript.clientHeight < 50;
  transcript.replaceChildren();
  const timeline: { revision: number; order: number; draw: () => void }[] = [];
  for (const t of state.table) {
    timeline.push({
      revision: t.revision,
      order: 0,
      draw: () => {
        const a = el('article');
        a.append(
          el(
            'small',
            { pending: 'DM responding…', completed: 'Resolved', interrupted: 'Interrupted' }[
              t.status
            ],
          ),
        );
        if (t.actions)
          for (const x of t.actions)
            a.append(
              el('strong', nameOf(x.characterId)),
              markdownMessage(x.pass ? 'Pass' : x.text),
            );
        else a.append(el('strong', t.speaker), markdownMessage(t.text));
        for (const m of t.messages)
          a.append(
            el(
              'strong',
              m.delivery === 'progress' ? 'Dungeon Master · in progress' : 'Dungeon Master',
            ),
            markdownMessage(m.text),
          );
        transcript.append(a);
      },
    });
  }
  for (const r of state.rollHistory ?? [])
    timeline.push({ revision: r.revision, order: 2, draw: () => transcript.append(rollCard(r)) });
  timeline.sort((a, b) => a.revision - b.revision || a.order - b.order);
  for (const row of timeline) row.draw();
  renderRollPrompt();
  if (atBottom) transcript.scrollTop = transcript.scrollHeight;
  $('intentions').replaceChildren();
  for (const id of g?.seats ?? []) {
    const a = g?.actions[id];
    const row = el('div');
    row.className = 'intent';
    row.append(
      el('strong', nameOf(id)),
      el('small', a?.confirmed ? ' · Confirmed' : ' · Draft'),
      el('p', a?.pass ? 'Pass' : a?.text || '—'),
    );
    $('intentions').append(row);
  }
  if (!dirty && !pending) $('text').value = (own ? g?.actions[own]?.text : '') ?? '';
  const allowed = !!own && (!g?.request || state.required.includes(own));
  $('text').disabled = !allowed || !!pending;
  $('retry').hidden = !pending;
  $('retry').disabled = busy;
  $('acting').textContent = own ? `Playing as ${nameOf(own)}` : 'Claim a character to play';
  for (const id of ['save', 'withdraw'] as const) $(id).disabled = !allowed || busy || !!pending;
  for (const id of ['confirm', 'pass'] as const)
    $(id).disabled =
      !allowed || busy || !!pending || state.stage !== 'ready' || !state.required.includes(own);
  $('now').disabled = $('confirm').disabled || !!g?.request;
  const maps = $('maps');
  if (
    JSON.stringify([...maps.options].map((o) => o.value)) !==
    JSON.stringify(state.maps.map((m) => m.id))
  ) {
    maps.replaceChildren(
      ...state.maps.map((m) => {
        const o = el('option', m.name);
        o.value = m.id;
        return o;
      }),
    );
  }
  const resolvedMap = resolveActiveMap(state, selectedMap, lastSceneMap, lastPartyMap);
  if (resolvedMap.selectedMap !== selectedMap) {
    selectedMap = resolvedMap.selectedMap;
    viewport = undefined;
  }
  lastSceneMap = resolvedMap.lastSceneMap;
  lastPartyMap = resolvedMap.lastPartyMap;
  maps.value = selectedMap;
  if (!state.sheets.some((s) => s.character.id === inspectedCharacter))
    inspectedCharacter = own ?? state.sheets[0]?.character.id;
  $('sheet-select').replaceChildren(
    ...state.sheets.map((s) => {
      const o = el('option', s.character.name);
      o.value = s.character.id;
      return o;
    }),
  );
  $('sheet-select').value = inspectedCharacter ?? '';
  const sheet = state.sheets.find((s) => s.character.id === inspectedCharacter);
  $('sheet-content').replaceChildren();
  if (sheet) {
    $('sheet-content').append(el('h2', sheet.character.name));
    const c = sheet.character.character;
    function section(title: string, entries: [string, string | number][]) {
      $('sheet-content').append(el('h2', title));
      const dl = el('dl');
      for (const [label, value] of entries) dl.append(el('dt', label), el('dd', String(value)));
      $('sheet-content').append(entries.length ? dl : el('p', 'None recorded'));
    }
    section('Vitals', [
      ['HP', `${c.hp} / ${c.maxHp}`],
      ['Temporary HP', c.tempHp],
      ['Armor class', c.ac],
      ['Proficiency', signedModifier(c.proficiency)],
      ['Death saves', `${c.deathSaves.successes} successes · ${c.deathSaves.failures} failures`],
    ]);
    section(
      'Abilities',
      orderedAbilityEntries(c.abilities).map(([k, v]) => [
        k.toUpperCase(),
        `${v} (${abilityModifier(v)})`,
      ]),
    );
    section(
      'Saving throws',
      orderedAbilityEntries(c.saves).map(([k, v]) => [formatSheetKey(k), signedModifier(v)]),
    );
    section(
      'Skills',
      Object.entries(c.skills)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [formatSheetKey(k), signedModifier(v)]),
    );
    section(
      'Conditions',
      c.conditions.map((cond) => [cond.name, cond.duration ?? 'Active']),
    );
    section(
      'Resources',
      Object.entries(c.resources).map(([k, v]) => [formatSheetKey(k), `${v.current} / ${v.max}`]),
    );
    $('sheet-content').append(el('h2', 'Spells, features & details'));
    $('sheet-content').append(
      sheet.character.description
        ? markdownMessage(sheet.character.description)
        : el('p', 'None recorded'),
    );
    section(
      'Inventory',
      sheet.inventory.map((i) => {
        const meta = [
          i.item.quantity === 0 ? 'Depleted (×0)' : `×${i.item.quantity}`,
          ...(i.item.equipped ? ['equipped'] : []),
          ...(i.item.charges ? [`charges ${i.item.charges.current}/${i.item.charges.max}`] : []),
          ...(i.status ? [i.status] : []),
        ].join(' · ');
        return [i.name, `${meta}${i.description ? ` — ${i.description}` : ''}`];
      }),
    );
    section(
      'Positions',
      sheet.placements.map((p) => [p.mapName, p.nodeLabel ?? `${p.position.x}, ${p.position.y}`]),
    );
  }
  $('journal').replaceChildren(el('p', state.scene?.summary ?? ''));
  for (const q of state.quests) $('journal').append(el('h2', q.name), el('p', q.description ?? ''));
}
function renderRollPrompt() {
  const prompt = state.pendingRolls?.[0];
  dicePromptSound.observe(state.campaign.id, prompt?.id);
  $('roll-prompt').hidden = !prompt;
  if (!prompt) {
    rollRequest = undefined;
    sessionStorage.removeItem(key + ':roll');
    sessionStorage.removeItem(key + ':roll-values');
    $('roll-error').hidden = true;
    return;
  }
  if (rollRequest && rollRequest.id !== prompt.id) {
    rollRequest = undefined;
    sessionStorage.removeItem(key + ':roll');
  }
  $('roll-prompt-title').textContent = `${prompt.characterName} · ${prompt.label}`;
  $('roll-prompt-detail').textContent = `${prompt.notation} · ${prompt.mode}`;
  const count = prompt.mode === 'normal' ? prompt.dieCount : Math.max(2, prompt.dieCount);
  $('roll-prompt-help').textContent =
    prompt.mode === 'advantage'
      ? `Enter raw d${prompt.dieSides} faces. The highest is used before the modifier.`
      : prompt.mode === 'disadvantage'
        ? `Enter raw d${prompt.dieSides} faces. The lowest is used before the modifier.`
        : `Enter ${prompt.dieCount} raw d${prompt.dieSides} face${prompt.dieCount === 1 ? '' : 's'} before the modifier, or roll digitally.`;
  if (state.stage === 'attention' || state.stage === 'disconnected')
    $('roll-prompt-help').textContent +=
      ' This saved roll can be submitted during recovery; it will not restart the DM.';
  const inputs = $('roll-inputs');
  let saved: string[] = [];
  if (inputs.dataset.promptId && inputs.dataset.promptId !== prompt.id) {
    sessionStorage.removeItem(key + ':roll-values');
    $('roll-error').hidden = true;
  }
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(key + ':roll-values') ?? 'null');
    if (
      typeof v === 'object' &&
      v !== null &&
      'promptId' in v &&
      v.promptId === prompt.id &&
      'values' in v &&
      Array.isArray(v.values)
    )
      saved = v.values as string[];
  } catch {}
  if (inputs.dataset.promptId !== prompt.id || inputs.childElementCount !== count) {
    inputs.replaceChildren();
    inputs.dataset.promptId = prompt.id;
    for (let i = 0; i < count; i++) {
      const label = document.createElement('label');
      label.textContent = `Die ${i + 1} face (1–${prompt.dieSides})`;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '1';
      input.max = String(prompt.dieSides);
      input.step = '1';
      input.inputMode = 'numeric';
      input.setAttribute('aria-label', `Die ${i + 1} face, from 1 to ${prompt.dieSides}`);
      input.value = String(saved[i] ?? '');
      input.addEventListener('input', () => {
        sessionStorage.setItem(
          key + ':roll-values',
          JSON.stringify({
            promptId: prompt.id,
            values: [...inputs.querySelectorAll('input')].map((x) => (x as HTMLInputElement).value),
          }),
        );
        $('roll-error').hidden = true;
        $('roll-submit').textContent = [...inputs.querySelectorAll('input')].some(
          (x) => (x as HTMLInputElement).value,
        )
          ? 'Submit physical dice'
          : 'Roll dice';
      });
      label.append(input);
      inputs.append(label);
    }
  }
  for (const input of inputs.querySelectorAll('input'))
    (input as HTMLInputElement).disabled = !!rollRequest || rollBusy;
  $('roll-submit').textContent = rollBusy
    ? 'Submitting…'
    : rollRequest
      ? 'Retry same roll'
      : saved.some(Boolean)
        ? 'Submit physical dice'
        : 'Roll dice';
  $('roll-submit').disabled = rollBusy;
}
async function submitRoll() {
  const prompt = state.pendingRolls?.[0];
  if (!prompt || rollBusy) return;
  const values = [...$('roll-inputs').querySelectorAll('input')].map((x) =>
    (x as HTMLInputElement).value.trim(),
  );
  const supplied = values.some(Boolean);
  let dice: number[] | undefined;
  if (supplied) {
    if (values.some((v) => !v)) {
      $('roll-error').textContent = 'Enter every die face, or clear all fields to roll digitally.';
      $('roll-error').hidden = false;
      return;
    }
    dice = values.map(Number);
    if (dice.some((n) => !Number.isInteger(n) || n < 1 || n > prompt.dieSides)) {
      $('roll-error').textContent = `Each face must be from 1 to ${prompt.dieSides}.`;
      $('roll-error').hidden = false;
      return;
    }
  }
  if (!rollRequest) {
    rollRequest = { id: prompt.id, ...(dice ? { dice } : {}) };
    sessionStorage.setItem(key + ':roll', JSON.stringify(rollRequest));
  }
  rollBusy = true;
  renderRollPrompt();
  try {
    await api('roll', rollRequest);
    rollRequest = undefined;
    sessionStorage.removeItem(key + ':roll');
    sessionStorage.removeItem(key + ':roll-values');
    $('roll-error').hidden = true;
    await refresh();
  } catch (e) {
    $('roll-error').textContent =
      e instanceof TypeError
        ? 'Connection lost. Retry this exact roll to recover its saved result.'
        : errorMessage(e);
    $('roll-error').hidden = false;
  } finally {
    rollBusy = false;
    renderRollPrompt();
  }
}
async function refresh() {
  if (!token || polling) return;
  polling = true;
  try {
    state = await api('state');
    render();
    if (!$('map').hidden) await map();
  } catch (e) {
    error(e);
  } finally {
    polling = false;
  }
}
async function send(confirmed: boolean, pass = false, sendNow = false, withdraw = false) {
  if (busy) return;
  busy = true;
  render();
  try {
    const payload = {
      id: uuid(),
      epoch: state.gathering?.epoch ?? 0,
      text: withdraw ? '' : $('text').value,
      confirmed,
      pass,
      sendNow,
    };
    // Preserve the exact operation on uncertain network failure. Changed input requires refresh/new confirmation.
    pending ??= payload;
    sessionStorage.setItem(key + ':pending', JSON.stringify(pending));
    await api('intent', pending);
    clearPending();
    dirty = false;
    $('notice').hidden = true;
  } catch (e) {
    if (e instanceof TypeError)
      error(new Error('Connection lost. Retry the same action to recover its saved result.'));
    else {
      clearPending();
      error(e);
    }
  } finally {
    busy = false;
    await refresh();
  }
}
$('text').oninput = () => {
  dirty = true;
};
$('compose').onsubmit = (e) => {
  e.preventDefault();
  void send(true);
};
$('retry').onclick = () => send(false);
$('save').onclick = () => send(false);
$('pass').onclick = () => send(true, true);
$('now').onclick = () => send(true, false, true);
$('withdraw').onclick = () => send(false, false, false, true);
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-tab]'))
  b.onclick = () => {
    for (const v of ['table', 'map', 'sheet'] as const) $(v).hidden = v !== b.dataset.tab;
    for (const n of document.querySelectorAll<HTMLButtonElement>('[data-tab]'))
      n.setAttribute('aria-pressed', String(n === b));
    void refresh();
  };
$('maps').onchange = () => {
  selectedMap = $('maps').value;
  viewport = undefined;
  void map().catch(error);
};
function fit() {
  const b = state.maps.find((m) => m.id === selectedMap)?.bounds;
  return b
    ? { x: 0, y: 0, width: Math.min(40, b.width), height: Math.min(40, b.height) }
    : { x: 0, y: 0, width: 20, height: 20 };
}
async function map() {
  if (!selectedMap) {
    $('map-image').removeAttribute('src');
    return;
  }
  viewport ??= fit();
  const request = { mapId: selectedMap, revision: state.revision, viewport, details: false };
  const k = JSON.stringify(request);
  if (k === mapKey) return;
  const r = await api('map', request);
  if (
    r.stale ||
    r.busy ||
    request.revision !== state.revision ||
    request.mapId !== selectedMap ||
    JSON.stringify(request.viewport) !== JSON.stringify(viewport)
  )
    return;
  mapKey = k;
  $('map-image').src = r.image;
  $('map-notice').textContent = (r.warnings ?? []).join(' ');
}
for (const [id, x, y] of [
  ['left', -5, 0],
  ['right', 5, 0],
  ['up', 0, -5],
  ['down', 0, 5],
] as const)
  $(id).onclick = () => {
    viewport ??= fit();
    viewport = { ...viewport, x: viewport.x + x, y: viewport.y + y };
    void map().catch(error);
  };
$('fit').onclick = () => {
  viewport = fit();
  void map().catch(error);
};
setInterval(() => {
  if (!document.hidden) void refresh();
}, 2000);
void refresh();

$('map-size').onchange = () => {
  viewport ??= fit();
  const size = Number($('map-size').value);
  viewport = { ...viewport, width: size, height: size };
  void map().catch(error);
};

$('sheet-select').onchange = () => {
  inspectedCharacter = $('sheet-select').value;
  render();
};
