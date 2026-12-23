import type {
  CampaignSnapshot,
  DesktopSnapshot,
  DesktopEvent,
  SubmitInput,
  MapInput,
  PlayerView,
  LanStatus,
  LocalSettings,
  ModelCatalog,
  Provider,
  SpeechSettingsState,
  SpeechVoice,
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
import { markerBadge } from './markers.js';
import {
  NarrationController,
  type NarrationMessage,
  type NarrationSnapshot,
  type NarrationVoice,
} from './narration.js';
import { NarrationAudio } from './narration-audio.js';
import { DiceFeedback } from './dice-feedback.js';
import { rollCard } from './roll-cards.js';
import { DicePromptSound } from './dice-prompt-sound.js';
import { DictationController } from './dictation.js';
import { SPEECH_VOICES } from './speech-voices.js';
const tags = {
  'campaign-heading': 'div',
  revision: 'span',
  'lan-host': 'button',
  'lan-join': 'button',
  campaigns: 'button',
  connection: 'button',
  stop: 'button',
  'speech-settings': 'button',
  'speech-dialog': 'dialog',
  'speech-help-link': 'button',
  'speech-keys-link': 'button',
  'speech-key': 'input',
  'speech-key-state': 'p',
  'speech-autoplay': 'input',
  'speech-voice': 'select',
  'speech-status': 'p',
  'speech-save': 'button',
  'speech-test': 'button',
  'speech-remove': 'button',
  'speech-skip': 'button',
  dictation: 'button',
  'dictation-status': 'span',
  'model-dialog': 'dialog',
  'model-current': 'p',
  'switch-model': 'select',
  'switch-referee-row': 'div',
  'switch-referee-model': 'select',
  'model-dialog-status': 'p',
  'model-apply': 'button',
  'model-cancel': 'button',
  'change-model': 'button',
  'lan-dialog': 'dialog',
  'lan-help': 'p',
  'lan-qr': 'img',
  'lan-links': 'select',
  'lan-copy': 'button',
  'lan-play': 'button',
  'lan-rotate': 'button',
  'lan-players': 'div',
  'lan-required': 'div',
  'lan-resolve': 'button',
  'lan-continue': 'button',
  'lan-stop': 'button',
  'lan-close': 'button',
  'join-dialog': 'dialog',
  'join-link': 'input',
  'join-open': 'button',
  'join-close': 'button',
  'sheet-dialog': 'dialog',
  'sheet-dialog-title': 'h2',
  'sheet-dialog-select': 'select',
  'sheet-dialog-close': 'button',
  'sheet-dialog-body': 'div',
  welcome: 'main',
  'provider-status': 'span',
  provider: 'select',
  'provider-command': 'code',
  'provider-help': 'p',
  'hosted-model-settings': 'div',
  'provider-model': 'select',
  'provider-referee-model': 'select',
  'refresh-models': 'button',
  'models-status': 'span',
  'local-settings': 'div',
  'local-endpoint': 'input',
  'local-model': 'input',
  'local-models': 'datalist',
  'local-context': 'input',
  'local-check': 'button',
  'local-save': 'button',
  'local-hardware': 'p',
  'local-suggestions': 'ul',
  'local-status': 'p',
  'check-provider': 'button',
  'choose-cli': 'button',
  'open-campaign': 'button',
  recent: 'button',
  'new-tab': 'h2',
  'create-form': 'form',
  name: 'input',
  slug: 'input',
  edition: 'select',
  'choose-parent': 'button',
  create: 'button',
  play: 'main',
  'party-count': 'span',
  party: 'div',
  'table-seat': 'button',
  pass: 'button',
  'sheet-tab': 'button',
  'quest-tab': 'button',
  sheet: 'div',
  quests: 'div',
  'map-select': 'select',
  'map-legend': 'section',
  'map-legend-types': 'div',
  'map-legend-items': 'ul',
  'scene-details': 'details',
  'scene-title': 'summary',
  'scene-summary': 'p',
  'map-surface': 'div',
  'map-empty': 'div',
  'map-image': 'img',
  'pan-left': 'button',
  'pan-up': 'button',
  'pan-down': 'button',
  'pan-right': 'button',
  'center-map': 'button',
  'map-size': 'select',
  'map-details': 'button',
  'map-status': 'span',
  'review-mode': 'span',
  encounter: 'div',
  transcript: 'div',
  'roll-prompt': 'section',
  'roll-prompt-title': 'h2',
  'roll-prompt-detail': 'p',
  'roll-prompt-help': 'p',
  'roll-inputs': 'div',
  'roll-error': 'p',
  'roll-submit': 'button',
  'narration-controls': 'div',
  'narration-mute': 'button',
  'narration-skip': 'button',
  'narration-status': 'span',
  'conversation-label': 'span',
  'setup-guide': 'div',
  'setup-progress': 'p',
  'setup-activity': 'div',
  'setup-activity-detail': 'p',
  'session-status': 'div',
  'active-turn': 'div',
  'active-turn-phase': 'span',
  'active-turn-elapsed': 'time',
  'dice-feedback': 'section',
  'dice-label': 'div',
  'dice-notation': 'div',
  'dice-total': 'div',
  'dice-breakdown': 'div',
  'dice-announcement': 'div',
  'dice-dismiss': 'button',
  'status-dot': 'span',
  'status-text': 'span',
  'status-resume': 'button',
  recovery: 'div',
  'resume-turn': 'button',
  reconnect: 'button',
  fresh: 'button',
  'action-form': 'form',
  'acting-as': 'label',
  action: 'textarea',
  send: 'button',
  notice: 'div',
  'notice-text': 'span',
  dismiss: 'button',
} as const;
const $ = elements(tags);
const api = window.table;
const dicePromptSound = new DicePromptSound();
document.addEventListener('pointerdown', () => dicePromptSound.unlock(), { capture: true });
document.addEventListener('keydown', () => dicePromptSound.unlock(), { capture: true });
const diceFeedback = new DiceFeedback(
  {
    panel: $('dice-feedback'),
    label: $('dice-label'),
    notation: $('dice-notation'),
    total: $('dice-total'),
    breakdown: $('dice-breakdown'),
    announcement: $('dice-announcement'),
    dismiss: $('dice-dismiss'),
  },
  () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
);
let state: CampaignSnapshot,
  selected: string | undefined,
  chosenParent: string | undefined,
  recent: string | undefined,
  shownRevision = -1,
  transcriptKey = '',
  mapKey = '',
  legendKey = '',
  selectedMap = '',
  lastSceneMap: string | undefined,
  lastPartyMap: string | undefined,
  mapDetails = false,
  offset = { x: 0, y: 0 },
  polling = false,
  submitting = false,
  pendingSubmission: SubmitInput | undefined;
let modelRequest = 0;
let manualRollValues = new Map<string, string[]>();
let rollSubmission: { id: string; dice?: number[] } | undefined;
let rollSubmitting = false;
let renderedRollPromptId: string | undefined;
let modelSaving: Promise<void> = Promise.resolve();
let dialogModel: string | undefined;
let dialogRefereeModel: string | undefined;
let dialogProvider: Provider = 'antigravity';
let modelSwitching = false;
let dialogRequest = 0;
let viewGeneration = 0;
let updateSequence = 0;
let refreshQueued = false;
let updateRefreshTimer: number | undefined;
let mapRetryTimer: number | undefined;
let sheetModalCharacterId: string | undefined;
interface TranscriptItem {
  key: string;
  revision: number;
  order: number;
  create: () => HTMLElement;
}
let transcriptItems: TranscriptItem[] = [];
const transcriptNodes = new Map<string, HTMLElement>();
const transcriptHeights = new Map<string, number>();
let transcriptWidth = 0;
let renderedRange = { start: -1, end: -1, key: '' };
const TRANSCRIPT_ESTIMATED_HEIGHT = 96;
function scheduleRefresh() {
  if (updateRefreshTimer !== undefined) return;
  updateRefreshTimer = window.setTimeout(() => {
    updateRefreshTimer = undefined;
    if (!$('play').hidden) void refresh();
  }, 30);
}
function receiveUpdate(update: DesktopEvent) {
  if (
    !state ||
    $('play').hidden ||
    update.root !== state.root ||
    update.campaignId !== state.campaign.id ||
    update.sequence <= updateSequence
  )
    return;
  updateSequence = update.sequence;
  state = {
    ...state,
    stage: update.stage,
    detail: update.detail,
    activitySequence: update.sequence,
    ...(update.kind === 'activity' && update.activity ? { activity: update.activity } : {}),
  };
  renderState();
  scheduleRefresh();
}
const unsubscribeUpdates = api.onUpdate(receiveUpdate);
const narrationStorageKey = 'dungeon-master.narration.v2';
function savedNarration(): { enabled: boolean; voice: NarrationVoice } {
  try {
    const saved = JSON.parse(
      localStorage.getItem(narrationStorageKey) ??
        localStorage.getItem('dungeon-master.narration.v1') ??
        'null',
    );
    if (saved && typeof saved.enabled === 'boolean')
      return {
        enabled: saved.enabled,
        voice: SPEECH_VOICES.includes(saved.voice) ? saved.voice : 'Kore',
      };
  } catch {
    /* Missing or inaccessible storage uses the documented defaults. */
  }
  return { enabled: false, voice: 'Kore' };
}
const narrationAudio = new NarrationAudio();
let speechSettings: SpeechSettingsState | undefined;
let speechSaving = false;
let speechTesting = false;
let initialSpeechPromptShown = false;
let dictationObservedContext = '';
let previewGeneration = 0;
let recordingActive = false;
let resolvingSince: number | undefined;
const narration = new NarrationController(
  {
    synthesize: (message, voice, part) => {
      if (!speechSettings?.available)
        return Promise.reject(new Error('Add a Google AI Studio API key in Speech settings.'));
      return api.speech({
        campaignId: message.campaignId,
        turnId: message.turnId,
        revision: message.revision,
        voice,
        part,
      });
    },
    cancelSynthesis: () => api.cancelSpeech(),
    play: (audio) => narrationAudio.play(audio),
    stopAudio: () => narrationAudio.stop(),
    onChange: () => renderNarration(),
  },
  savedNarration(),
);
for (const voice of SPEECH_VOICES)
  $('speech-voice').add(new Option(`${voice}${voice === 'Kore' ? ' (default)' : ''}`, voice));
const dictation = new DictationController({
  api,
  contextKey: () => `${state?.root ?? ''}:${state?.campaign?.id ?? ''}:${selected ?? ''}`,
  append: (text) => {
    const draft = $('action');
    draft.value = `${draft.value.trimEnd()}${draft.value.trim() ? ' ' : ''}${text}`;
    draft.focus();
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
});
api.onSpeechChange((next) => {
  speechSettings = next;
  if (!next.available) {
    previewGeneration += 1;
    narrationAudio.stop();
    narration.setSuspended(true);
    void dictation.cancel();
  } else narration.setSuspended(recordingActive);
  renderNarration();
  updateSpeechSettingsDialog();
});
api.onRecordingChange((recording) => {
  recordingActive = recording;
  if (recording) {
    ++previewGeneration;
    narrationAudio.stop();
  }
  narration.setSuspended(recording || !speechSettings?.available);
  renderNarration();
  renderSpeechTestButton();
});
function saveNarration() {
  const { enabled, voice } = narration.getState();
  try {
    localStorage.setItem(narrationStorageKey, JSON.stringify({ enabled, voice }));
  } catch {
    notice('Your narration preference could not be saved on this computer.');
  }
}
function narrationSnapshot(snapshot: CampaignSnapshot): NarrationSnapshot {
  const eligible = new Set(snapshot.speechEligibleRevisions ?? []);
  return {
    campaignKey: `${snapshot.root}:${snapshot.campaign.id}`,
    active: snapshot.reviewMode !== 'setup' && !$('play').hidden,
    messages: snapshot.table.flatMap((turn) =>
      turn.messages.map((message) => ({
        id: `${turn.id}:${message.revision}`,
        campaignId: snapshot.campaign.id,
        turnId: turn.id,
        revision: message.revision,
        eligible: speechSettings?.available === true && eligible.has(message.revision),
      })),
    ),
  };
}
function renderNarration() {
  const context = `${state?.campaign?.id ?? ''}:${selected ?? ''}`;
  if (dictationObservedContext && context !== dictationObservedContext) void dictation.cancel();
  dictationObservedContext = context;
  $('dictation').disabled =
    !speechSettings?.available ||
    ['requesting', 'transcribing'].includes(dictation.getState().status);
  const current = narration.getState();
  const active = !!state?.campaign && state.reviewMode !== 'setup' && !$('play').hidden;
  $('narration-controls').hidden = !active;
  $('narration-mute').textContent = current.enabled ? 'Mute narration' : 'Enable narration';
  $('narration-mute').setAttribute('aria-pressed', String(!current.enabled));
  $('narration-skip').disabled = !['preparing', 'reading'].includes(current.activity);
  $('narration-status').textContent =
    current.activity === 'error'
      ? errorMessage(current.error).replace(/^Error invoking remote method '[^']+': Error: /, '')
      : current.activity === 'preparing'
        ? `Preparing ${current.voice}…`
        : current.activity === 'reading'
          ? `Reading · ${current.voice}${current.enabled ? '' : ' · Automatic narration muted'}`
          : !current.enabled
            ? 'Automatic narration muted'
            : !speechSettings?.available
              ? 'Add a Google AI Studio API key in Speech settings.'
              : `New DM messages will be read by ${current.voice}.`;
  for (const button of document.querySelectorAll<HTMLButtonElement>('.message-read')) {
    const reading =
      button.dataset.messageId === current.currentId &&
      ['preparing', 'reading'].includes(current.activity);
    button.textContent = reading ? 'Stop reading' : 'Read aloud';
    button.setAttribute(
      'aria-label',
      reading ? 'Stop reading this message' : `Read this message aloud with ${current.voice}`,
    );
    button.setAttribute('aria-pressed', String(reading));
    button.disabled = !speechSettings?.available || recordingActive;
  }
}
async function checkNarration() {
  try {
    speechSettings = await api.speechSettings();
  } catch {
    speechSettings = { configured: false, available: false, tested: false, detail: '' };
  }
  updateSpeechSettingsDialog();
  renderNarration();
  if (!initialSpeechPromptShown) {
    initialSpeechPromptShown = true;
    if (!speechSettings?.configured) $('speech-dialog').showModal();
  }
}
function updateSpeechSettingsDialog() {
  $('speech-key-state').textContent = speechSettings?.configured
    ? 'An API key is saved. It is stored securely and never shown here.'
    : 'No API key is saved.';
  $('speech-remove').hidden = !speechSettings?.configured;
  $('speech-save').disabled = speechSaving || !$('speech-key').value.trim();
  $('speech-save').textContent = speechSettings?.configured ? 'Replace key' : 'Save key';
  renderSpeechTestButton();
  $('speech-status').textContent = speechSettings?.detail ?? '';
  $('speech-voice').value = narration.getState().voice;
  $('speech-autoplay').checked = narration.getState().enabled;
}
function renderSpeechTestButton() {
  $('speech-test').disabled = speechTesting || !speechSettings?.available || recordingActive;
  $('speech-test').textContent = speechTesting ? 'Testing…' : 'Test voice';
}
async function showSpeechSetup() {
  $('speech-key').value = '';
  await checkNarration();
  $('speech-dialog').showModal();
}
function skipSpeechSetup() {
  $('speech-key').value = '';
  $('speech-dialog').close();
}
async function saveSpeechKey() {
  const key = $('speech-key').value.trim();
  if (!key || speechSaving) return;
  speechSaving = true;
  $('speech-key').value = '';
  let failure: string | undefined;
  try {
    speechSettings = await api.saveSpeechKey({ key });
  } catch (error) {
    failure = errorMessage(error);
  } finally {
    speechSaving = false;
    $('speech-key').value = '';
    updateSpeechSettingsDialog();
    if (failure) $('speech-status').textContent = failure;
    renderNarration();
  }
}
async function removeSpeechKey() {
  speechSettings = await api.removeSpeechKey();
  narrationAudio.stop();
  narration.skip();
  await dictation.cancel();
  updateSpeechSettingsDialog();
  renderNarration();
}
async function testSpeechVoice() {
  if (speechTesting || !speechSettings?.available || recordingActive) return;
  const generation = ++previewGeneration;
  speechTesting = true;
  renderSpeechTestButton();
  narrationAudio.stop();
  try {
    let result;
    try {
      result = await api.previewSpeech({ voice: narration.getState().voice as SpeechVoice });
    } finally {
      speechTesting = false;
      renderSpeechTestButton();
    }
    if (generation === previewGeneration) await narrationAudio.play(result.audio);
  } catch (error) {
    if (generation === previewGeneration) $('speech-status').textContent = errorMessage(error);
  }
}
function notice(error: unknown) {
  $('notice-text').textContent = errorMessage(error).replace(
    /^Error invoking remote method '[^']+': Error: /,
    '',
  );
  $('notice').hidden = false;
}
function on(id: keyof typeof tags, fn: () => unknown) {
  $(id).addEventListener('click', () => Promise.resolve().then(fn).catch(notice));
}
function row(label: string, value: string | number) {
  const e = node('div', undefined, 'sheet-row');
  e.append(node('span', label), node('small', value));
  return e;
}
function section(title: string, container: HTMLElement, content: (element: HTMLElement) => void) {
  const e = node('section', undefined, `sheet-section${title === 'Abilities' ? ' abilities' : ''}`);
  e.append(node('h3', title));
  content(e);
  container.append(e);
}
function members() {
  return state?.party?.members ?? [];
}
function seat(id: string | undefined) {
  selected = state.reviewMode === 'setup' ? undefined : id;
  renderParty();
  renderSheet();
  $('acting-as').textContent = selected
    ? `Playing as ${members().find((p) => p.id === selected)?.name ?? 'character'}`
    : state.reviewMode === 'setup'
      ? 'Your campaign preferences'
      : 'Table';
}
function renderParty() {
  const party = $('party');
  party.replaceChildren();
  $('party-count').textContent = String(members().length);
  if (!members().length) party.append(node('p', 'Ask the DM to add characters.', 'help'));
  for (const p of members()) {
    const wrapper = node('div', undefined, 'party-member');
    const card = node('button', undefined, `party-card${p.id === selected ? ' selected' : ''}`);
    card.setAttribute('aria-pressed', String(p.id === selected));
    const avatar = markerBadge(p.marker, 'party-avatar');
    card.append(avatar);
    card.append(node('strong', p.name));
    const stats = node('div', undefined, 'party-stats');
    stats.append(
      node('span', `${p.hp} / ${p.maxHp} HP${p.tempHp ? ` +${p.tempHp}` : ''}`),
      node('span', `AC ${p.ac ?? '—'}`),
    );
    const track = node('div', undefined, 'hp-track');
    const fill = node('div', undefined, 'hp-fill');
    fill.style.width = `${Math.min(100, (100 * p.hp) / p.maxHp)}%`;
    track.append(fill);
    card.append(stats, track);
    card.addEventListener('click', () => seat(p.id));
    const sheetBtn = node('button', undefined, 'quiet party-sheet-button');
    sheetBtn.type = 'button';
    sheetBtn.setAttribute('aria-label', `Open ${p.name} character sheet`);
    sheetBtn.append(
      node('span', 'Sheet'),
      node('small', `${p.inventoryEntries} ${p.inventoryEntries === 1 ? 'item' : 'items'}`),
    );
    sheetBtn.addEventListener('click', () => openCharacterSheet(p.id));
    wrapper.append(card, sheetBtn);
    party.append(wrapper);
  }
  $('pass').disabled = !members().length;
  $('table-seat').setAttribute('aria-pressed', String(!selected));
  $('table-seat').title = 'Speak for the whole table';
}
type SheetSnapshot = PlayerView['sheets'][number];
function itemMetaText(item: SheetSnapshot['inventory'][number]): string {
  const parts = [item.item.quantity === 0 ? 'Depleted (×0)' : `×${item.item.quantity}`];
  if (item.item.equipped) parts.push('equipped');
  if (item.item.charges)
    parts.push(`${item.item.charges.current}/${item.item.charges.max} charges`);
  if (item.status) parts.push(item.status);
  return parts.join(' · ');
}
function renderSheet() {
  const container = $('sheet');
  container.replaceChildren();
  const sheet = state?.sheets?.find((s) => s.character.id === selected) ?? state?.sheets?.[0];
  if (!sheet) {
    container.append(node('p', 'Select a character to view their sheet.', 'help'));
    return;
  }
  const c = sheet.character.character;
  const header = node('div', undefined, 'sheet-sidebar-header');
  header.append(node('div', sheet.character.name, 'sheet-sidebar-name'));
  const openBtn = node('button', 'Open full sheet', 'secondary wide');
  openBtn.id = 'open-sheet-modal';
  openBtn.type = 'button';
  openBtn.addEventListener('click', () => openCharacterSheet(sheet.character.id));
  header.append(openBtn);
  container.append(header);
  section('Conditions', container, (e) =>
    e.append(
      node(
        'p',
        c.conditions.length
          ? c.conditions.map((x) => x.name + (x.duration ? ` · ${x.duration}` : '')).join(', ')
          : 'None',
      ),
    ),
  );
  section('Abilities', container, (e) => {
    for (const [key, value] of orderedAbilityEntries(c.abilities)) {
      const tile = row(key.toUpperCase(), value);
      tile.append(node('em', abilityModifier(value), 'ability-mod'));
      e.append(tile);
    }
    if (!Object.keys(c.abilities).length) e.append(node('p', 'Not recorded'));
  });
  const saves = orderedAbilityEntries(c.saves);
  if (saves.length) {
    section('Saving throws', container, (e) => {
      for (const [key, value] of saves) e.append(row(formatSheetKey(key), signedModifier(value)));
    });
  }
  const skills = Object.entries(c.skills).sort(([a], [b]) => a.localeCompare(b));
  if (skills.length) {
    section('Skills', container, (e) => {
      for (const [key, value] of skills) e.append(row(formatSheetKey(key), signedModifier(value)));
    });
  }
  section('Resources', container, (e) => {
    for (const [key, value] of Object.entries(c.resources))
      e.append(row(formatSheetKey(key), `${value.current} / ${value.max}`));
    if (!Object.keys(c.resources).length) e.append(node('p', 'None recorded'));
  });
  section('Inventory', container, (e) => {
    for (const item of sheet.inventory) {
      e.append(row(item.name, itemMetaText(item)));
      if (item.description) e.append(node('div', item.description, 'sheet-item-note'));
    }
    if (!sheet.inventory.length) e.append(node('p', 'Empty'));
  });
  if (sheet.character.description) {
    section('Spells & features', container, (e) => {
      const details = markdownMessage(sheet.character.description);
      details.classList.add('sheet-description');
      e.append(details);
    });
  }
  section('Position', container, (e) => {
    for (const place of sheet.placements)
      e.append(
        node(
          'p',
          `${place.mapName}: ${place.nodeLabel ?? `${place.position.x}, ${place.position.y}`}`,
        ),
      );
    if (!sheet.placements.length) e.append(node('p', 'Not placed'));
  });
}
function modalCard(title: string, content: (card: HTMLElement) => void): HTMLElement {
  const card = node('section', undefined, 'sheet-modal-card');
  card.append(node('h3', title));
  content(card);
  return card;
}
function vitalCard(label: string, value: string | number, detail?: string): HTMLElement {
  const card = node('div', undefined, 'sheet-vital-card');
  card.append(node('span', label), node('strong', value));
  if (detail) card.append(node('small', detail));
  return card;
}
function kvGrid(entries: [string, string][], emptyText: string): HTMLElement {
  if (!entries.length) return node('p', emptyText, 'sheet-empty');
  const grid = node('div', undefined, 'sheet-kv-grid');
  for (const [label, value] of entries) {
    const entry = node('div', undefined, 'sheet-kv-row');
    entry.append(node('span', label), node('strong', value));
    grid.append(entry);
  }
  return grid;
}
function openCharacterSheet(characterId?: string) {
  const sheets = state?.sheets ?? [];
  if (!sheets.length) return;
  const fallback =
    sheets.find((s) => s.character.id === selected)?.character.id ?? sheets[0].character.id;
  sheetModalCharacterId =
    characterId && sheets.some((s) => s.character.id === characterId) ? characterId : fallback;
  renderCharacterSheetModal();
  if (!$('sheet-dialog').open) $('sheet-dialog').showModal();
}
function renderCharacterSheetModal() {
  const sheets = state?.sheets ?? [];
  const select = $('sheet-dialog-select');
  select.replaceChildren(
    ...sheets.map((s) => {
      const option = node('option', s.character.name);
      option.value = s.character.id;
      return option;
    }),
  );
  if (!sheets.length) {
    $('sheet-dialog-title').textContent = 'Character sheet';
    $('sheet-dialog-body').replaceChildren(
      node('p', 'No characters have been saved in this campaign yet.', 'sheet-empty'),
    );
    return;
  }
  const sheet =
    sheets.find((s) => s.character.id === sheetModalCharacterId) ??
    sheets.find((s) => s.character.id === selected) ??
    sheets[0];
  sheetModalCharacterId = sheet.character.id;
  select.value = sheet.character.id;
  $('sheet-dialog-title').textContent = sheet.character.name;

  const c = sheet.character.character;
  const body = $('sheet-dialog-body');
  body.replaceChildren();

  const vitals = node('div', undefined, 'sheet-vitals-grid');
  vitals.append(
    vitalCard(
      'Hit points',
      `${c.hp} / ${c.maxHp}`,
      c.tempHp ? `+${c.tempHp} temporary HP` : undefined,
    ),
    vitalCard('Armor class', c.ac),
    vitalCard('Proficiency', signedModifier(c.proficiency)),
    vitalCard(
      'Death saves',
      `${c.deathSaves.successes}/3 · ${c.deathSaves.failures}/3`,
      'Successes · Failures',
    ),
  );
  body.append(vitals);

  body.append(
    modalCard('Conditions', (card) => {
      const chips = node('div', undefined, 'sheet-chip-row');
      if (c.conditions.length) {
        for (const cond of c.conditions) {
          chips.append(
            node(
              'span',
              cond.name + (cond.duration ? ` · ${cond.duration}` : ''),
              'sheet-chip accent',
            ),
          );
        }
      } else {
        chips.append(node('span', 'No active conditions', 'sheet-chip muted'));
      }
      card.append(chips);
    }),
  );

  body.append(
    modalCard('Abilities', (card) => {
      const entries = orderedAbilityEntries(c.abilities);
      if (!entries.length) {
        card.append(node('p', 'No ability scores recorded.', 'sheet-empty'));
        return;
      }
      const grid = node('div', undefined, 'sheet-modal-abilities');
      for (const [key, value] of entries) {
        const tile = node('div', undefined, 'sheet-ability-tile');
        tile.append(
          node('span', key.toUpperCase()),
          node('strong', value),
          node('em', abilityModifier(value)),
        );
        grid.append(tile);
      }
      card.append(grid);
    }),
  );

  const columns = node('div', undefined, 'sheet-modal-columns');
  columns.append(
    modalCard('Saving throws', (card) =>
      card.append(
        kvGrid(
          orderedAbilityEntries(c.saves).map(([k, v]) => [formatSheetKey(k), signedModifier(v)]),
          'No saving throws recorded.',
        ),
      ),
    ),
    modalCard('Skills', (card) =>
      card.append(
        kvGrid(
          Object.entries(c.skills)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([k, v]) => [formatSheetKey(k), signedModifier(v)]),
          'No skills recorded.',
        ),
      ),
    ),
  );
  body.append(columns);

  body.append(
    modalCard('Resources & spell slots', (card) =>
      card.append(
        kvGrid(
          Object.entries(c.resources).map(([k, v]) => [
            formatSheetKey(k),
            `${v.current} / ${v.max}`,
          ]),
          'No resources or spell slots recorded.',
        ),
      ),
    ),
  );

  body.append(
    modalCard('Spells, features & character details', (card) => {
      if (sheet.character.description) {
        const details = markdownMessage(sheet.character.description);
        details.classList.add('sheet-description');
        card.append(details);
      } else {
        card.append(
          node('p', 'No spells, features, or character details recorded.', 'sheet-empty'),
        );
      }
    }),
  );

  body.append(
    modalCard(`Inventory (${sheet.inventory.length})`, (card) => {
      if (!sheet.inventory.length) {
        card.append(node('p', 'No items in inventory.', 'sheet-empty'));
        return;
      }
      const list = node('div', undefined, 'sheet-inventory-list');
      for (const item of sheet.inventory) {
        const entry = node(
          'div',
          undefined,
          `sheet-inventory-item${item.item.quantity === 0 ? ' depleted' : ''}`,
        );
        const head = node('div', undefined, 'sheet-inventory-head');
        head.append(node('strong', item.name));
        const tagsRow = node('div', undefined, 'sheet-inventory-tags');
        tagsRow.append(
          node(
            'span',
            item.item.quantity === 0 ? 'Depleted (×0)' : `×${item.item.quantity}`,
            `sheet-chip${item.item.quantity === 0 ? ' muted' : ''}`,
          ),
        );
        if (item.item.equipped) tagsRow.append(node('span', 'Equipped', 'sheet-chip accent'));
        if (item.item.charges) {
          tagsRow.append(
            node(
              'span',
              `Charges ${item.item.charges.current}/${item.item.charges.max}`,
              'sheet-chip',
            ),
          );
        }
        if (item.status) tagsRow.append(node('span', item.status, 'sheet-chip muted'));
        head.append(tagsRow);
        entry.append(head);
        if (item.description) {
          const desc = markdownMessage(item.description);
          desc.classList.add('sheet-inventory-desc');
          entry.append(desc);
        }
        list.append(entry);
      }
      card.append(list);
    }),
  );

  const footerCols = node('div', undefined, 'sheet-modal-columns');
  footerCols.append(
    modalCard('Positions', (card) => {
      if (!sheet.placements.length) {
        card.append(node('p', 'No visible saved placement.', 'sheet-empty'));
        return;
      }
      const list = node('div', undefined, 'sheet-inventory-list');
      for (const place of sheet.placements) {
        const where = place.nodeLabel ?? `${place.position.x ?? 0}, ${place.position.y ?? 0}`;
        const line = `${place.mapName} (${place.level}): ${where}${place.location && place.location.name !== place.nodeLabel ? ` · ${place.location.name}` : ''}`;
        list.append(node('p', line, 'sheet-status-line'));
      }
      card.append(list);
    }),
  );
  if (sheet.character.relationships.length) {
    footerCols.append(
      modalCard('Relationships', (card) => {
        const nameById = new Map(sheets.map((s) => [s.character.id, s.character.name]));
        card.append(
          kvGrid(
            sheet.character.relationships.map((rel) => [
              nameById.get(rel.target) ?? rel.target,
              rel.description,
            ]),
            'None recorded.',
          ),
        );
      }),
    );
  }
  body.append(footerCols);
}
function renderQuests() {
  const container = $('quests');
  container.replaceChildren();
  const objective = state.focus?.primaryObjective;
  if (objective) section('Objective', container, (e) => e.append(node('p', objective)));
  for (const q of state.quests ?? [])
    section(q.name, container, (e) => {
      e.append(node('p', q.quest.objective));
      for (const lead of q.quest.leads) e.append(node('p', `• ${lead}`));
    });
  if (!container.children.length)
    container.append(node('p', 'Objectives and active quests will appear here.', 'help'));
}
function resumableTurn() {
  return [...(state?.table ?? [])]
    .reverse()
    .find(
      (turn) =>
        turn.status === 'interrupted' && !turn.messages.some((m) => m.delivery !== 'progress'),
    );
}
function measureOuterHeight(element: HTMLElement): number {
  const style = getComputedStyle(element);
  return (
    element.getBoundingClientRect().height +
    (parseFloat(style.marginTop) || 0) +
    (parseFloat(style.marginBottom) || 0)
  );
}
function getOrCreateTranscriptNode(item: TranscriptItem): HTMLElement {
  let element = transcriptNodes.get(item.key);
  if (!element) {
    element = item.create();
    transcriptNodes.set(item.key, element);
  }
  return element;
}
function totalTranscriptHeight(): number {
  let total = 0;
  for (const item of transcriptItems) {
    total += transcriptHeights.get(item.key) ?? TRANSCRIPT_ESTIMATED_HEIGHT;
  }
  return total;
}
function setTranscriptScrollTop(log: HTMLElement, top: number) {
  log.style.scrollBehavior = 'auto';
  log.scrollTop = top;
  log.style.scrollBehavior = '';
}
function measureUnmeasuredTranscriptItems(log: HTMLElement) {
  if (log.clientWidth <= 0 || log.clientHeight <= 0) return;
  const unmeasured = transcriptItems.filter((item) => !transcriptHeights.has(item.key));
  if (!unmeasured.length) return;
  const elementsToMeasure = unmeasured.map(getOrCreateTranscriptNode);
  log.append(...elementsToMeasure);
  for (let i = 0; i < unmeasured.length; i++) {
    transcriptHeights.set(unmeasured[i].key, measureOuterHeight(elementsToMeasure[i]));
  }
}
function updateTranscriptViewport(force = false, stickToBottom = false) {
  if (!transcriptItems.length) return;
  const log = $('transcript');
  const viewportHeight = log.clientHeight || 400;
  const overscan = Math.max(600, viewportHeight * 1.5);
  const previousScrollTop = log.scrollTop;
  const anchorTop = stickToBottom
    ? Math.max(0, totalTranscriptHeight() - viewportHeight)
    : previousScrollTop;
  const viewTop = Math.max(0, anchorTop - overscan);
  const viewBottom = anchorTop + viewportHeight + overscan;

  let cursor = 0;
  let start = -1;
  let end = transcriptItems.length;
  let topSpacerHeight = 0;
  for (let i = 0; i < transcriptItems.length; i++) {
    const height = transcriptHeights.get(transcriptItems[i].key) ?? TRANSCRIPT_ESTIMATED_HEIGHT;
    const next = cursor + height;
    if (start === -1 && next >= viewTop) {
      start = i;
      topSpacerHeight = cursor;
    }
    if (start !== -1 && cursor > viewBottom) {
      end = i;
      break;
    }
    cursor = next;
  }
  if (start === -1) {
    start = transcriptItems.length - 1;
    const lastHeight =
      transcriptHeights.get(transcriptItems[start].key) ?? TRANSCRIPT_ESTIMATED_HEIGHT;
    topSpacerHeight = Math.max(0, cursor - lastHeight);
  }
  let bottomSpacerHeight = 0;
  for (let i = end; i < transcriptItems.length; i++) {
    bottomSpacerHeight +=
      transcriptHeights.get(transcriptItems[i].key) ?? TRANSCRIPT_ESTIMATED_HEIGHT;
  }

  if (
    !force &&
    renderedRange.start === start &&
    renderedRange.end === end &&
    renderedRange.key === transcriptKey
  ) {
    if (stickToBottom) setTranscriptScrollTop(log, log.scrollHeight);
    return;
  }

  renderedRange = { start, end, key: transcriptKey };
  const children: HTMLElement[] = [];
  if (topSpacerHeight > 0) {
    const topSpacer = node('div', undefined, 'transcript-spacer');
    topSpacer.dataset.spacer = 'top';
    topSpacer.setAttribute('aria-hidden', 'true');
    topSpacer.style.height = `${topSpacerHeight}px`;
    children.push(topSpacer);
  }
  for (let i = start; i < end; i++) {
    children.push(getOrCreateTranscriptNode(transcriptItems[i]));
  }
  if (bottomSpacerHeight > 0) {
    const bottomSpacer = node('div', undefined, 'transcript-spacer');
    bottomSpacer.dataset.spacer = 'bottom';
    bottomSpacer.setAttribute('aria-hidden', 'true');
    bottomSpacer.style.height = `${bottomSpacerHeight}px`;
    children.push(bottomSpacer);
  }
  log.replaceChildren(...children);
  renderNarration();
  setTranscriptScrollTop(log, stickToBottom ? log.scrollHeight : previousScrollTop);
}
function scrollTranscriptToBottom() {
  const log = $('transcript');
  if (!transcriptItems.length) {
    log.scrollTop = log.scrollHeight;
    return;
  }
  updateTranscriptViewport(false, true);
}
function renderTranscript() {
  const key = JSON.stringify([
    state.reviewMode,
    state.table,
    state.rollHistory,
    state.stage,
    submitting,
  ]);
  if (key === transcriptKey) return;
  transcriptKey = key;
  const log = $('transcript');
  if (!state.table?.length && !state.rollHistory?.length) {
    transcriptItems = [];
    transcriptNodes.clear();
    transcriptHeights.clear();
    renderedRange = { start: -1, end: -1, key: transcriptKey };
    log.replaceChildren(
      node(
        'p',
        state.reviewMode === 'setup'
          ? 'The DM will guide you through the adventure, party, and opening scene. Connect to begin.'
          : 'Describe your party or send an action.',
        'conversation-empty',
      ),
    );
    return;
  }
  const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 100;
  function message(speaker: string, text: string, revision: number, player = false) {
    const article = node('article', undefined, `message${player ? ' player' : ''}`);
    const label = node('div', undefined, 'message-label');
    label.append(node('span', speaker.toUpperCase()), node('small', `r${revision}`));
    const body = markdownMessage(text);
    body.classList.add('message-text');
    article.append(label, body);
    return article;
  }
  const items: TranscriptItem[] = [];
  const busy = submitting || state.stage === 'connecting' || state.stage === 'resolving';
  const modeKey = state.reviewMode === 'setup' ? 'setup' : 'play';
  for (const turn of state.table) {
    items.push({
      key: `turn:${turn.id}:player:${turn.revision}:${turn.speaker}:${turn.text.length}`,
      revision: turn.revision,
      order: 0,
      create: () => message(turn.speaker, turn.text, turn.revision, true),
    });
    for (const m of turn.messages)
      items.push({
        key: `turn:${turn.id}:msg:${m.revision}:${m.delivery ?? 'response'}:${modeKey}:${m.text.length}`,
        revision: m.revision,
        order: 1,
        create: () => {
          const article = message(
            m.delivery === 'progress' ? 'Dungeon Master · in progress' : 'Dungeon Master',
            m.text,
            m.revision,
          );
          if (state.reviewMode !== 'setup') {
            const ref: NarrationMessage = {
              id: `${turn.id}:${m.revision}`,
              campaignId: state.campaign.id,
              turnId: turn.id,
              revision: m.revision,
              eligible: true,
            };
            const button = node('button', 'Read aloud', 'quiet message-read');
            button.type = 'button';
            button.dataset.messageId = ref.id;
            button.addEventListener('click', () => {
              const current = narration.getState();
              if (
                current.currentId === ref.id &&
                ['preparing', 'reading'].includes(current.activity)
              )
                narration.skip();
              else narration.replay(ref);
            });
            article.append(button);
          }
          return article;
        },
      });
    if (turn.status === 'interrupted') {
      const resumable = !turn.messages.some((m) => m.delivery !== 'progress');
      items.push({
        key: `turn:${turn.id}:interrupted:${turn.revision}:${resumable ? 'resumable' : 'plain'}:${busy ? 'busy' : 'idle'}`,
        revision: turn.revision,
        order: 2,
        create: () => {
          const row = node(
            'p',
            'Turn interrupted · Check saved outcomes before continuing.',
            'interrupted',
          );
          if (resumable) {
            const btn = node('button', 'Resume turn', 'secondary resume-turn-button');
            btn.type = 'button';
            btn.dataset.requestId = turn.id;
            btn.disabled = busy;
            btn.addEventListener('click', () => void resumeTurn(turn.id));
            row.append(' ', btn);
          }
          return row;
        },
      });
    }
  }
  for (const roll of state.rollHistory ?? [])
    items.push({
      key: `roll:${roll.id}:${roll.revision}`,
      revision: roll.revision,
      order: 3,
      create: () => rollCard(roll),
    });
  items.sort((a, b) => a.revision - b.revision || a.order - b.order);

  const activeKeys = new Set(items.map((item) => item.key));
  for (const cachedKey of transcriptNodes.keys()) {
    if (!activeKeys.has(cachedKey)) transcriptNodes.delete(cachedKey);
  }
  for (const cachedKey of transcriptHeights.keys()) {
    if (!activeKeys.has(cachedKey)) transcriptHeights.delete(cachedKey);
  }
  transcriptItems = items;
  if (log.clientWidth > 0 && log.clientWidth !== transcriptWidth) {
    transcriptHeights.clear();
    transcriptWidth = log.clientWidth;
  }
  measureUnmeasuredTranscriptItems(log);
  updateTranscriptViewport(true, nearBottom);
}
function mapDimensions(map?: PlayerView['maps'][number]) {
  const size = $('map-size').value;
  return size === 'auto'
    ? {
        width: Math.min(40, map?.bounds?.width ?? 20),
        height: Math.min(40, map?.bounds?.height ?? 20),
      }
    : { width: Number(size), height: Number(size) };
}
function renderMapLegend(map?: PlayerView['maps'][number]) {
  const key = JSON.stringify([map?.id, map?.legend, members().map((member) => member.id)]);
  if (key === legendKey) return;
  legendKey = key;
  $('map-legend').hidden = !map;
  const items = $('map-legend-items');
  items.replaceChildren();
  if (!map) return;
  const types = $('map-legend-types');
  types.replaceChildren();
  const npc = markerBadge({
    kind: 'npc',
    label: '',
    color: '#64748b',
    shape: 'circle',
    dotted: true,
  });
  const object = markerBadge({
    kind: 'object',
    label: '',
    color: '#64748b',
    shape: 'triangle',
    dotted: false,
  });
  for (const [icon, label] of [
    [npc, 'NPC'],
    [object, 'Objects / landmarks'],
  ] as const) {
    const key = node('span');
    key.append(icon);
    if (icon === object) {
      key.append(
        markerBadge({
          kind: 'object',
          label: '',
          color: '#64748b',
          shape: 'diamond',
          dotted: false,
        }),
      );
    }
    key.append(node('span', label));
    types.append(key);
  }
  if (map.legend.some((entry) => entry.appearance.shape === 'square')) {
    const key = node('span');
    key.append(
      markerBadge({ kind: 'terrain', shape: 'square', dotted: false }),
      node('span', 'Terrain / obstacle'),
    );
    types.append(key);
  }
  const partyIds = new Set(members().map((member) => member.id));
  for (const entry of map.legend) {
    if (entry.kind === 'entity' && partyIds.has(entry.id)) continue;
    const item = node('li');
    item.dataset.markerId = entry.id;
    item.setAttribute(
      'aria-label',
      `${entry.appearance.kind}, ${entry.label}, ${entry.position}${'label' in entry.appearance && entry.appearance.label ? `, marker ${entry.appearance.label}` : ''}`,
    );
    const icon = markerBadge(entry.appearance);
    const label = node('span', undefined, 'legend-label');
    label.append(node('span', entry.label), node('small', entry.position));
    item.append(icon, label);
    items.append(item);
  }
  if (!items.children.length) items.append(node('li', 'No other revealed markers.', 'help'));
}
async function renderMap() {
  const generation = viewGeneration;
  const m = state?.maps?.find((m) => m.id === selectedMap);
  renderMapLegend(m);
  $('map-empty').hidden = !!m;
  $('map-image').hidden = !m;
  for (const id of [
    'pan-left',
    'pan-up',
    'pan-down',
    'pan-right',
    'center-map',
    'map-size',
  ] as const)
    $(id).disabled = !m || m.kind !== 'grid';
  if (!m) {
    $('map-image').removeAttribute('src');
    $('map-status').textContent = '';
    $('map-details').disabled = true;
    return;
  }
  $('center-map').disabled =
    m.kind !== 'grid' ||
    !state.sheets
      .find((s) => s.character.id === selected)
      ?.placements.some((p) => p.mapId === m.id && p.position.x !== undefined);
  $('map-size').options[0].textContent =
    m.bounds && m.bounds.width <= 40 && m.bounds.height <= 40 ? 'Fit map' : 'Auto';
  $('map-details').disabled = !m;
  const input: MapInput = { mapId: m.id, revision: state.revision, details: mapDetails };
  if (m.kind === 'grid')
    input.viewport = {
      ...offset,
      ...mapDimensions(m),
    };
  const key = JSON.stringify(input);
  if (key === mapKey) return;
  mapKey = key;
  $('map-status').textContent = 'Updating map…';
  $('map-image').hidden = true;
  try {
    const result = await api.map(input);
    if (generation !== viewGeneration || key !== mapKey || state.revision !== input.revision)
      return;
    if (result.stale || result.busy) {
      mapKey = '';
      // A temporarily busy map should not wait for the 15-second recovery snapshot.
      if (mapRetryTimer !== undefined) window.clearTimeout(mapRetryTimer);
      mapRetryTimer = window.setTimeout(() => {
        mapRetryTimer = undefined;
        if (generation !== viewGeneration || $('play').hidden) return;
        if (result.stale) scheduleRefresh();
        else void renderMap();
      }, 250);
      return;
    }
    $('map-image').src = result.image;
    $('map-image').hidden = false;
    $('map-status').textContent =
      `r${result.revision}${m.kind === 'grid' ? ` · ${offset.x}, ${offset.y}` : ''}${result.warnings?.length ? ` · ${result.warnings.join(' ')}` : ''}`;
  } catch (e) {
    if (generation !== viewGeneration) return;
    mapKey = '';
    $('map-status').textContent = 'Map unavailable; retrying';
  }
}
function renderElapsed() {
  if (resolvingSince === undefined) return;
  const elapsed = Math.floor((Date.now() - resolvingSince) / 1000);
  $('active-turn-elapsed').textContent =
    `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
}
function renderState() {
  if (!state.campaign) return;
  const resolving = state.stage === 'resolving';
  if (resolving && resolvingSince === undefined) resolvingSince = Date.now();
  if (!resolving) resolvingSince = undefined;
  $('active-turn').hidden = !resolving;
  $('session-status').hidden = resolving && !state.lanHosted;
  if (resolving) {
    $('active-turn-phase').textContent = state.pendingRolls?.length
      ? 'Waiting for player dice'
      : state.activity?.phase || 'The DM is thinking';
    renderElapsed();
  }
  diceFeedback.observe(state.activity?.rolls ?? [], resolving);
  const settingUp = state.reviewMode === 'setup';
  const generating = settingUp && state.stage === 'resolving';
  $('setup-activity').hidden = !generating;
  if (generating) {
    const partySaved = members().length > 0;
    const mapSaved = state.maps.length > 0;
    const openingSaved = !!(state.scene && state.focus?.primaryObjective);
    $('setup-activity-detail').textContent =
      partySaved && mapSaved && openingSaved
        ? 'Your party, map, and opening are saved. The DM is checking the details and preparing your briefing.'
        : partySaved && mapSaved
          ? 'Your party and map are saved. The DM is preparing the opening scene and your first decision.'
          : partySaved
            ? 'Your party is saved. The DM is working on the starting map and opening adventure.'
            : mapSaved
              ? 'The starting map is saved. The DM is working on your characters and their place in the adventure.'
              : 'Turning your ideas into characters, places, and the opening adventure.';
  }
  $('play').classList.toggle('setup-flow', settingUp);
  renderRollPrompt();
  $('setup-guide').hidden = !settingUp;
  $('conversation-label').textContent = settingUp ? 'Campaign creation' : 'Chat';
  $('action').placeholder = settingUp
    ? 'Describe your idea, answer the DM, or ask for suggestions…'
    : 'Describe an action…';
  if (settingUp) {
    $('setup-progress').textContent = [
      members().length ? `Party saved · ${members().length} characters` : 'Party to create',
      state.maps.length ? 'Map saved' : 'Map to create',
      state.scene && state.focus?.primaryObjective ? 'Opening saved' : 'Opening to create',
    ].join('  /  ');
  }
  $('campaign-heading').textContent = state.campaign.name;
  $('revision').textContent = `Saved · r${state.revision}`;
  $('connection').hidden = false;
  $('campaigns').hidden = false;
  $('lan-host').hidden = false;
  $('lan-host').disabled = settingUp;
  $('lan-host').title = settingUp ? 'Finish campaign setup before inviting players.' : '';
  const busy = state.stage === 'connecting' || state.stage === 'resolving';
  $('stop').hidden = state.stage !== 'resolving' && state.stage !== 'ready';
  $('campaigns').disabled = busy;
  $('connection').disabled = busy;
  $('connection').title = state.model
    ? `Current model: ${state.model}`
    : 'Current model: CLI default';
  $('connection').textContent =
    state.stage === 'ready'
      ? 'DM model…'
      : state.stage === 'connecting'
        ? 'Connecting…'
        : 'Connect DM';
  $('send').disabled = state.stage !== 'ready' || submitting || state.lanHosted;
  $('lan-host').textContent = state.lanHosted ? 'LAN game' : 'Host LAN game';
  $('status-text').textContent = state.lanHosted
    ? 'Use LAN game → Open player seat to play.'
    : state.stage === 'ready'
      ? settingUp
        ? 'DM connected · Build your campaign together.'
        : 'DM connected'
      : state.stage === 'disconnected'
        ? 'Connect DM to send an action.'
        : state.detail;
  $('status-text').title = state.detail;
  $('status-dot').className =
    `small-dot${busy ? ' busy' : state.stage === 'attention' ? ' warning' : ''}`;
  const resumable = resumableTurn();
  $('recovery').hidden = state.stage !== 'attention';
  $('resume-turn').hidden = !resumable;
  $('resume-turn').disabled = busy || submitting;
  $('status-resume').hidden = !resumable || state.stage === 'attention' || busy;
  $('status-resume').disabled = busy || submitting;
  $('review-mode').textContent =
    state.reviewMode === 'reviewed'
      ? 'Reviewed play'
      : state.reviewMode === 'setup'
        ? 'Campaign setup'
        : 'Legacy play';
  if (shownRevision !== state.revision) {
    shownRevision = state.revision;
    if (selected && !members().some((m) => m.id === selected)) selected = undefined;
    seat(selected);
    renderQuests();
    $('scene-title').textContent = state.scene?.title ?? 'Scene';
    $('scene-summary').textContent = state.scene?.summary ?? '';
    $('scene-details').hidden = !state.scene?.summary;
    const resolvedMap = resolveActiveMap(state, selectedMap, lastSceneMap, lastPartyMap);
    if (resolvedMap.selectedMap !== selectedMap) {
      selectedMap = resolvedMap.selectedMap;
      offset = { x: 0, y: 0 };
    }
    lastSceneMap = resolvedMap.lastSceneMap;
    lastPartyMap = resolvedMap.lastPartyMap;
    $('map-select').replaceChildren(
      ...state.maps.map((m) => {
        const option = node('option', m.name);
        option.value = m.id;
        return option;
      }),
    );
    $('map-select').value = selectedMap;
    $('map-select').hidden = !state.maps.length;
    const encounter = $('encounter');
    encounter.replaceChildren();
    if (state.encounter) {
      encounter.append(node('span', `Round ${state.encounter.round}`, 'turn-chip'));
      for (const p of state.encounter.participants)
        encounter.append(
          node(
            'span',
            `${p.name} · ${p.initiative}`,
            `turn-chip${p.id === state.encounter.activeId ? ' active' : ''}`,
          ),
        );
    }
    if ($('sheet-dialog').open) renderCharacterSheetModal();
  }
  renderTranscript();
  narration.observe(narrationSnapshot(state));
  renderNarration();
  void renderMap();
}
function renderRollPrompt() {
  const prompts = state.pendingRolls ?? [];
  const prompt = state.lanHosted ? undefined : prompts[0];
  dicePromptSound.observe(state.campaign.id, prompt?.id);
  const panel = $('roll-prompt');
  panel.hidden = !prompt;
  if (!prompt) {
    rollSubmission = undefined;
    renderedRollPromptId = undefined;
    return;
  }
  if (renderedRollPromptId !== prompt.id) {
    $('roll-error').hidden = true;
    renderedRollPromptId = prompt.id;
  }
  if (rollSubmission && rollSubmission.id !== prompt.id) rollSubmission = undefined;
  $('roll-prompt-title').textContent = `${prompt.characterName} · ${prompt.label}`;
  $('roll-prompt-detail').textContent = `${prompt.notation} · ${prompt.mode}`;
  const count = prompt.mode === 'normal' ? prompt.dieCount : Math.max(2, prompt.dieCount);
  $('roll-prompt-help').textContent =
    prompt.mode === 'advantage'
      ? `Enter ${count} raw d${prompt.dieSides} face${count === 1 ? '' : 's'}. The highest face is used before the modifier.`
      : prompt.mode === 'disadvantage'
        ? `Enter ${count} raw d${prompt.dieSides} faces. The lowest face is used before the modifier.`
        : `Enter ${prompt.dieCount} raw d${prompt.dieSides} face${prompt.dieCount === 1 ? '' : 's'} before the modifier, or roll digitally.`;
  if (state.stage === 'attention' || state.stage === 'disconnected')
    $('roll-prompt-help').textContent +=
      ' This saved roll can be submitted during recovery; it will not restart the DM.';
  const inputs = $('roll-inputs');
  const prior = manualRollValues.get(prompt.id) ?? [];
  if (inputs.childElementCount !== count || inputs.dataset.promptId !== prompt.id) {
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
      input.value = prior[i] ?? '';
      input.addEventListener('input', () => {
        const values = [...inputs.querySelectorAll('input')].map(
          (el) => (el as HTMLInputElement).value,
        );
        manualRollValues.set(prompt.id, values);
        $('roll-error').hidden = true;
        $('roll-submit').textContent = values.some(Boolean) ? 'Submit physical dice' : 'Roll dice';
      });
      label.append(input);
      inputs.append(label);
    }
  }
  for (const [i, input] of [...inputs.querySelectorAll('input')].entries()) {
    (input as HTMLInputElement).value = prior[i] ?? '';
    (input as HTMLInputElement).disabled = !!rollSubmission || rollSubmitting;
  }
  $('roll-submit').textContent = rollSubmitting
    ? 'Submitting…'
    : rollSubmission
      ? 'Retry same roll'
      : prior.some(Boolean)
        ? 'Submit physical dice'
        : 'Roll dice';
  $('roll-submit').disabled = rollSubmitting;
}
async function submitRequestedRoll() {
  const prompt = state.pendingRolls?.[0];
  if (!prompt || state.lanHosted || rollSubmitting) return;
  const values = [...$('roll-inputs').querySelectorAll('input')].map((el) =>
    (el as HTMLInputElement).value.trim(),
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
  rollSubmission ??= { id: prompt.id, ...(dice ? { dice } : {}) };
  rollSubmitting = true;
  renderRollPrompt();
  try {
    await api.submitRoll(rollSubmission);
    manualRollValues.delete(prompt.id);
    rollSubmission = undefined;
    $('roll-error').hidden = true;
    await refresh();
  } catch (e) {
    $('roll-error').textContent = errorMessage(
      e instanceof TypeError
        ? new Error('Connection lost. Retry this exact roll to recover its saved result.')
        : e,
    );
    $('roll-error').hidden = false;
  } finally {
    rollSubmitting = false;
    renderRollPrompt();
  }
}
async function refresh() {
  if (polling) {
    refreshQueued = true;
    return;
  }
  polling = true;
  const view = viewGeneration;
  try {
    const snapshot = await api.snapshot();
    if (view !== viewGeneration || $('play').hidden) return;
    if (snapshot.campaign) {
      if (snapshot.root !== state.root || snapshot.revision < state.revision) return;
      // A snapshot started before a push must not erase newer roll or lifecycle feedback.
      const sequence = snapshot.activitySequence ?? 0;
      state =
        sequence < updateSequence
          ? {
              ...snapshot,
              stage: state.stage,
              detail: state.detail,
              activity: state.activity,
              activitySequence: updateSequence,
            }
          : snapshot;
      updateSequence = Math.max(updateSequence, sequence);
      renderState();
    }
  } catch (e) {
    notice(e);
  } finally {
    polling = false;
    if (refreshQueued) {
      refreshQueued = false;
      scheduleRefresh();
    }
  }
}
async function connect(fresh = false) {
  await modelSaving;
  if ($('provider').value === 'ollama') await api.configureLocal(localSettings());
  const promise = api.connect(fresh);
  void refresh();
  try {
    await promise;
    await api.beginSetup();
  } finally {
    await refresh();
  }
}
export function showCampaign(snapshot: DesktopSnapshot) {
  if (!snapshot.campaign) throw new Error('No campaign is open');
  ++viewGeneration;
  updateSequence = snapshot.activitySequence ?? 0;
  refreshQueued = false;
  resolvingSince = snapshot.stage === 'resolving' ? Date.now() : undefined;
  diceFeedback.reset(snapshot.activity?.rolls ?? []);
  state = snapshot;
  selected = undefined;
  sheetModalCharacterId = undefined;
  if ($('sheet-dialog').open) $('sheet-dialog').close();
  shownRevision = -1;
  transcriptKey = '';
  transcriptItems = [];
  transcriptNodes.clear();
  transcriptHeights.clear();
  transcriptWidth = 0;
  renderedRange = { start: -1, end: -1, key: '' };
  mapKey = '';
  selectedMap = '';
  lastSceneMap = undefined;
  lastPartyMap = undefined;
  mapDetails = false;
  $('map-details').setAttribute('aria-pressed', 'false');
  $('map-size').value = 'auto';
  pendingSubmission = undefined;
  $('welcome').hidden = true;
  $('play').hidden = false;
  narration.reset(narrationSnapshot(snapshot));
  void checkNarration();
  $('action').value = '';
  $('acting-as').textContent = 'Table';
  $('notice').hidden = true;
  $('transcript').replaceChildren(
    node('p', 'Describe your party or send an action.', 'conversation-empty'),
  );
  renderState();
}
async function enter(snapshot: DesktopSnapshot) {
  showCampaign(snapshot);
  await connect();
}
async function checkProvider(path?: string) {
  $('provider-status').textContent = 'Checking installation…';
  try {
    const found = await api.detect(path);
    $('provider-status').textContent = `Detected · ${found.version}`;
    await loadModels();
  } catch (e) {
    $('provider-status').textContent = 'Not ready · Install or choose the selected CLI below';
    throw e;
  }
}
on('dismiss', () => {
  $('notice').hidden = true;
});
on('speech-settings', showSpeechSetup);
on('speech-skip', skipSpeechSetup);
on('speech-save', saveSpeechKey);
on('speech-remove', removeSpeechKey);
on('speech-test', testSpeechVoice);
on('speech-help-link', () => api.openSpeechLink('help'));
on('speech-keys-link', () => api.openSpeechLink('keys'));
$('speech-key').addEventListener('input', updateSpeechSettingsDialog);
$('speech-voice').addEventListener('change', () => {
  narration.setVoice($('speech-voice').value as NarrationVoice);
  saveNarration();
});
$('speech-autoplay').addEventListener('change', () => {
  narration.setEnabled($('speech-autoplay').checked);
  saveNarration();
});
$('speech-dialog').addEventListener('cancel', () => {
  $('speech-key').value = '';
});
$('dictation').addEventListener(
  'click',
  () => void (dictation.getState().status === 'recording' ? dictation.stop() : dictation.start()),
);
$('provider').onchange = () => {
  void (async () => {
    $('provider').disabled = true;
    const provider =
      $('provider').value === 'ollama'
        ? 'ollama'
        : $('provider').value === 'codex'
          ? 'codex'
          : 'antigravity';
    try {
      await modelSaving;
      await api.selectProvider(provider);
      showProvider();
      await checkProvider();
    } finally {
      $('provider').disabled = false;
    }
  })().catch(notice);
};
function localSettings(): LocalSettings {
  return {
    endpoint: $('local-endpoint').value.trim(),
    model: $('local-model').value.trim(),
    contextTokens: Number($('local-context').value),
  };
}
function showProvider() {
  const local = $('provider').value === 'ollama';
  $('local-settings').hidden = !local;
  $('provider-help').hidden = local;
  $('hosted-model-settings').hidden = local;
  $('provider-command').textContent = $('provider').value === 'codex' ? 'codex login' : 'agy';
}
const ANTIGRAVITY_REFEREE_CATALOG: ModelCatalog = {
  models: [
    { id: 'flash', name: 'Flash', isDefault: true },
    { id: 'flash_lite', name: 'Flash Lite' },
    { id: 'inherit', name: 'Inherit primary model' },
    { id: 'pro', name: 'Pro' },
  ],
  defaultModel: 'flash',
};
function defaultPrimaryModel(provider: Provider, catalog: ModelCatalog): string | undefined {
  if (provider === 'antigravity') {
    return catalog.models.some((m) => m.id === 'gemini-4-argon-medium')
      ? 'gemini-4-argon-medium'
      : undefined;
  }
  if (provider === 'codex') {
    for (const candidate of ['gpt-6.1-sol:high', 'gpt-6-sol:high', 'gpt-5.6-sol:high']) {
      if (catalog.models.some((m) => m.id === candidate)) return candidate;
    }
    return catalog.models.find((m) => /^gpt-[0-9.]+-sol:high$/i.test(m.id))?.id;
  }
  return undefined;
}
function defaultRefereeModel(provider: Provider, catalog: ModelCatalog): string | undefined {
  if (provider === 'antigravity') return 'flash';
  if (provider === 'codex') {
    for (const candidate of ['gpt-6-luna:medium', 'gpt-5.6-luna:medium']) {
      if (catalog.models.some((m) => m.id === candidate)) return candidate;
    }
    return catalog.models.find((m) => /^gpt-[0-9.]+-luna:medium$/i.test(m.id))?.id;
  }
  return undefined;
}
function fillModels(
  select: HTMLSelectElement,
  catalog: ModelCatalog,
  selected?: string,
  local = false,
) {
  select.replaceChildren();
  if (!local) {
    const option = node('option', 'CLI default');
    option.value = '';
    select.append(option);
  }
  for (const model of catalog.models) {
    const option = node('option', model.name);
    option.value = model.id;
    select.append(option);
  }
  if (selected && !catalog.models.some((model) => model.id === selected)) {
    const option = node('option', `${selected} (saved selection)`);
    option.value = selected;
    option.disabled = true;
    select.append(option);
  }
  select.value = selected ?? '';
}
function fillRefereeModels(
  select: HTMLSelectElement,
  provider: Provider,
  catalog: ModelCatalog,
  selected?: string,
) {
  select.replaceChildren();
  const effectiveCatalog = provider === 'antigravity' ? ANTIGRAVITY_REFEREE_CATALOG : catalog;
  if (provider !== 'antigravity') {
    const option = node('option', 'Inherit primary model');
    option.value = '';
    select.append(option);
  }
  for (const model of effectiveCatalog.models) {
    const option = node('option', model.name);
    option.value = model.id;
    select.append(option);
  }
  const normalizedSelected =
    provider !== 'antigravity' && selected === 'inherit' ? undefined : selected;
  if (
    normalizedSelected &&
    !effectiveCatalog.models.some((model) => model.id === normalizedSelected)
  ) {
    const option = node('option', `${normalizedSelected} (saved selection)`);
    option.value = normalizedSelected;
    option.disabled = true;
    select.append(option);
  }
  select.value = normalizedSelected ?? (provider === 'antigravity' ? 'flash' : '');
}
async function loadModels() {
  const request = ++modelRequest;
  const provider = $('provider').value as Provider;
  if (provider === 'ollama') return;
  $('provider-model').disabled = true;
  $('provider-referee-model').disabled = true;
  $('models-status').textContent = 'Loading available models…';
  const prefs = await api.preferences();
  const savedPrimary = prefs.models?.[provider];
  const savedReferee = prefs.refereeModels?.[provider];
  fillModels($('provider-model'), { models: [] }, savedPrimary);
  fillRefereeModels($('provider-referee-model'), provider, { models: [] }, savedReferee);
  try {
    const catalog = await api.models();
    if (request !== modelRequest || $('provider').value !== provider) return;
    const selected = savedPrimary ?? defaultPrimaryModel(provider, catalog);
    const selectedReferee = savedReferee ?? defaultRefereeModel(provider, catalog);
    fillModels($('provider-model'), catalog, selected);
    fillRefereeModels($('provider-referee-model'), provider, catalog, selectedReferee);
    if (savedPrimary === undefined && selected !== undefined) {
      await api.selectModel(selected);
    }
    if (savedReferee === undefined && selectedReferee !== undefined) {
      await api.selectRefereeModel(selectedReferee);
    }
    const primaryUnavailable = selected && !catalog.models.some((model) => model.id === selected);
    const refereeCatalog = provider === 'antigravity' ? ANTIGRAVITY_REFEREE_CATALOG : catalog;
    const refereeUnavailable =
      selectedReferee &&
      selectedReferee !== 'inherit' &&
      !refereeCatalog.models.some((model) => model.id === selectedReferee);
    $('models-status').textContent =
      primaryUnavailable || refereeUnavailable
        ? 'Saved model is unavailable. Choose another model or CLI default.'
        : `${catalog.models.length} models available`;
  } catch {
    if (request !== modelRequest || $('provider').value !== provider) return;
    $('models-status').textContent = 'Could not load models. Check CLI sign-in, then Refresh.';
  } finally {
    if (request === modelRequest) {
      $('provider-model').disabled = false;
      $('provider-referee-model').disabled = false;
    }
  }
}
on('refresh-models', loadModels);
$('provider-model').onchange = () => {
  $('provider-model').disabled = true;
  $('models-status').textContent = 'Saving model choice…';
  modelSaving = (async () => {
    await api.selectModel($('provider-model').value || undefined);
    $('models-status').textContent = 'Model selected for this provider.';
  })()
    .catch(async (error) => {
      notice(error);
      await loadModels();
    })
    .finally(() => {
      $('provider-model').disabled = false;
    });
};
$('provider-referee-model').onchange = () => {
  $('provider-referee-model').disabled = true;
  $('models-status').textContent = 'Saving adjudicator model choice…';
  modelSaving = (async () => {
    const provider = $('provider').value as Provider;
    const value = $('provider-referee-model').value;
    await api.selectRefereeModel(value || (provider === 'antigravity' ? 'flash' : 'inherit'));
    $('models-status').textContent = 'Adjudicator model selected for this provider.';
  })()
    .catch(async (error) => {
      notice(error);
      await loadModels();
    })
    .finally(() => {
      $('provider-referee-model').disabled = false;
    });
};
function updateModelDialogApplyState() {
  const nextModel = $('switch-model').value || undefined;
  const nextReferee =
    dialogProvider === 'ollama' ? undefined : $('switch-referee-model').value || undefined;
  $('model-apply').disabled =
    modelSwitching || (nextModel === dialogModel && nextReferee === dialogRefereeModel);
}
async function showModelDialog() {
  if (modelSwitching || state.stage === 'connecting' || state.stage === 'resolving') return;
  const request = ++dialogRequest;
  $('model-dialog').showModal();
  $('model-dialog-status').textContent = 'Loading available models…';
  $('model-apply').disabled = true;
  $('switch-model').disabled = true;
  $('switch-referee-model').disabled = true;
  $('switch-model').replaceChildren();
  $('switch-referee-model').replaceChildren();
  const prefs = await api.preferences();
  const provider = prefs.provider ?? 'antigravity';
  dialogProvider = provider;
  $('switch-referee-row').hidden = provider === 'ollama';
  const savedModel = provider === 'ollama' ? prefs.local?.model : prefs.models?.[provider];
  const savedReferee = provider === 'ollama' ? undefined : prefs.refereeModels?.[provider];
  dialogModel = state.provider === provider ? (state.model ?? savedModel) : savedModel;
  const rawReferee =
    provider === 'ollama'
      ? undefined
      : ((state.provider === provider ? (state.refereeModel ?? savedReferee) : savedReferee) ??
        (provider === 'antigravity' ? 'flash' : undefined));
  dialogRefereeModel =
    provider !== 'antigravity' && rawReferee === 'inherit' ? undefined : rawReferee;
  $('model-current').textContent =
    provider === 'ollama'
      ? `Current: ${dialogModel ?? 'CLI default'}`
      : `Current: ${dialogModel ?? 'CLI default'} · Adjudicator: ${dialogRefereeModel ?? 'Inherit primary model'}`;
  try {
    const catalog = await api.models();
    if (request !== dialogRequest || !$('model-dialog').open) return;
    fillModels($('switch-model'), catalog, dialogModel, provider === 'ollama');
    if (provider !== 'ollama') {
      fillRefereeModels($('switch-referee-model'), provider, catalog, dialogRefereeModel);
      $('switch-referee-model').disabled = false;
    }
    $('switch-model').disabled = false;
    $('model-dialog-status').textContent = 'Choose a model to start fresh DM context.';
  } catch (error) {
    if (request === dialogRequest) $('model-dialog-status').textContent = errorMessage(error);
  }
}
$('switch-model').onchange = updateModelDialogApplyState;
$('switch-referee-model').onchange = updateModelDialogApplyState;
on('model-cancel', () => {
  if (modelSwitching) return;
  ++dialogRequest;
  $('model-dialog').close();
});
$('model-dialog').addEventListener('cancel', (event) => {
  if (modelSwitching) event.preventDefault();
  else ++dialogRequest;
});
on('model-apply', async () => {
  if (modelSwitching) return;
  modelSwitching = true;
  $('model-apply').disabled = true;
  $('model-cancel').disabled = true;
  $('switch-model').disabled = true;
  $('switch-referee-model').disabled = true;
  $('model-dialog-status').textContent = 'Starting fresh DM context with the selected model…';
  try {
    const nextModel = $('switch-model').value || undefined;
    const nextReferee =
      dialogProvider === 'ollama' ? undefined : $('switch-referee-model').value || undefined;
    const pending =
      dialogProvider !== 'ollama' && nextReferee !== dialogRefereeModel
        ? api.switchModel(nextModel, nextReferee ?? 'inherit')
        : api.switchModel(nextModel);
    void refresh();
    await pending;
    await api.beginSetup();
    $('model-dialog').close();
  } catch (error) {
    $('model-dialog-status').textContent = errorMessage(error);
  } finally {
    modelSwitching = false;
    $('model-cancel').disabled = false;
    $('switch-model').disabled = false;
    if (dialogProvider !== 'ollama') $('switch-referee-model').disabled = false;
    await refresh();
    updateModelDialogApplyState();
  }
});
on('change-model', showModelDialog);
on('local-check', async () => {
  $('local-status').textContent = 'Inspecting local models…';
  const report = await api.localModels(localSettings());
  const h = report.hardware;
  $('local-hardware').textContent =
    `${h.ramGiB} GiB RAM · ${h.gpu ? `${h.gpu} (${h.vramGiB} GiB)` : h.unifiedMemory ? 'Apple unified memory' : 'GPU memory not detected'}`;
  $('local-models').replaceChildren(
    ...report.models.map((m) => {
      const o = node('option', `${m.sizeGiB} GiB download`);
      o.value = m.name;
      return o;
    }),
  );
  $('local-suggestions').replaceChildren(
    ...report.suggestions.map((s) => node('li', `${s.model}: ${s.reason}`)),
  );
  $('local-status').textContent =
    `${report.selected ? `Vision + tools confirmed. Model limit: ${report.selected.maxContext} tokens. ` : ''}${report.warning ?? ''}`;
});
on('local-save', async () => {
  await api.configureLocal(localSettings());
  $('local-status').textContent =
    'Local settings saved. Connect DM to validate and use this model.';
});
on('check-provider', () => checkProvider());
on('choose-cli', async () => {
  const path = await api.chooseExecutable();
  if (path) await checkProvider(path);
});
on('choose-parent', async () => {
  const path = await api.chooseParent();
  if (path) {
    chosenParent = path;
    $('choose-parent').textContent = `Save in ${path} · Change`;
  }
});
on('open-campaign', async () => {
  const path = await api.chooseCampaign();
  if (path) await enter(await api.open(path));
});
on('recent', async () => {
  if (recent) await enter(await api.open(recent));
});
on('campaigns', async () => {
  ++viewGeneration;
  if ($('sheet-dialog').open) $('sheet-dialog').close();
  sheetModalCharacterId = undefined;
  narration.leave();
  diceFeedback.cancel();
  resolvingSince = undefined;
  $('play').hidden = true;
  $('welcome').hidden = false;
  renderNarration();
  await api.stop();
  $('connection').hidden = true;
  $('stop').hidden = true;
  $('campaigns').hidden = true;
  $('campaign-heading').textContent = 'Campaigns';
  $('revision').textContent = '';
  recent = state.root;
  $('recent').hidden = false;
  const prefs = await api.preferences();
  if (prefs.local) {
    $('local-model').value = prefs.local.model;
    $('local-endpoint').value = prefs.local.endpoint;
    $('local-context').value = String(prefs.local.contextTokens);
  }
  await loadModels();
});
async function resumeTurn(requestId?: string) {
  const targetId = requestId ?? resumableTurn()?.id;
  if (!targetId || submitting || state?.stage === 'connecting' || state?.stage === 'resolving')
    return;
  submitting = true;
  renderState();
  try {
    await modelSaving;
    if ($('provider').value === 'ollama') await api.configureLocal(localSettings());
    const pending = api.resume(targetId);
    void refresh();
    await pending;
    await refresh();
    scrollTranscriptToBottom();
  } catch (e) {
    notice(e);
  } finally {
    submitting = false;
    await refresh();
  }
}
on('connection', () => (state?.stage === 'ready' ? showModelDialog() : connect()));
on('resume-turn', () => resumeTurn());
on('status-resume', () => resumeTurn());
on('reconnect', () => connect());
on('fresh', () => connect(true));
on('stop', async () => {
  await api.stop();
  await refresh();
});
on('table-seat', () => seat(undefined));
on('pass', () => {
  const party = members();
  seat(party[(party.findIndex((p) => p.id === selected) + 1) % party.length]?.id);
  $('action').focus();
});
on('sheet-tab', () => {
  $('sheet').hidden = false;
  $('quests').hidden = true;
  $('sheet-tab').classList.add('active');
  $('quest-tab').classList.remove('active');
});
on('quest-tab', () => {
  $('sheet').hidden = true;
  $('quests').hidden = false;
  $('quest-tab').classList.add('active');
  $('sheet-tab').classList.remove('active');
});
on('sheet-dialog-close', () => $('sheet-dialog').close());
$('sheet-dialog-select').addEventListener('change', () => {
  sheetModalCharacterId = $('sheet-dialog-select').value;
  renderCharacterSheetModal();
});
$('sheet-dialog').addEventListener('click', (event) => {
  if (event.target === $('sheet-dialog')) $('sheet-dialog').close();
});
$('name').addEventListener('input', () => {
  $('slug').value = $('name')
    .value.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
});
$('create-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  $('create').disabled = true;
  try {
    const edition = $('edition').value;
    if (edition !== '2014' && edition !== '2024')
      throw new Error('Choose the 2014 or 2024 edition.');
    await enter(
      await api.create({
        parent: chosenParent,
        slug: $('slug').value,
        name: $('name').value,
        edition,
      }),
    );
  } catch (e) {
    notice(e);
  } finally {
    $('create').disabled = false;
  }
});
$('action-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submitting || state?.stage !== 'ready') return;
  const text = $('action').value.trim();
  if (!text) return;
  // Keep the same request ID if IPC acknowledgement is lost. Never dispatch an uncertain request twice.
  if (
    !pendingSubmission ||
    pendingSubmission.text !== text ||
    pendingSubmission.characterId !== selected
  )
    pendingSubmission = { id: crypto.randomUUID(), characterId: selected, text };
  submitting = true;
  $('send').disabled = true;
  try {
    await api.submit(pendingSubmission);
    pendingSubmission = undefined;
    $('action').value = '';
    await refresh();
    scrollTranscriptToBottom();
  } catch (e) {
    notice(e);
  } finally {
    submitting = false;
    await refresh();
  }
});
$('roll-submit').addEventListener('click', () => void submitRequestedRoll());
$('action').addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    $('action-form').requestSubmit();
  }
});
$('map-select').addEventListener('change', () => {
  selectedMap = $('map-select').value;
  offset = { x: 0, y: 0 };
  void renderMap();
});
$('map-size').addEventListener('change', () => {
  if ($('map-size').value === 'auto') offset = { x: 0, y: 0 };
  void renderMap();
});
on('map-details', () => {
  mapDetails = !mapDetails;
  $('map-details').setAttribute('aria-pressed', String(mapDetails));
  return renderMap();
});
for (const [id, dx, dy] of [
  ['pan-left', -5, 0],
  ['pan-right', 5, 0],
  ['pan-up', 0, -5],
  ['pan-down', 0, 5],
] as const)
  on(id, () => {
    offset = { x: Math.max(0, offset.x + dx), y: Math.max(0, offset.y + dy) };
    return renderMap();
  });
on('center-map', () => {
  const place = state.sheets
    .find((s) => s.character.id === selected)
    ?.placements.find((p) => p.mapId === selectedMap);
  if (!place || place.position.x === undefined || place.position.y === undefined) return;
  const dimensions = mapDimensions(state.maps.find((m) => m.id === selectedMap));
  offset = {
    x: Math.max(0, Math.floor(place.position.x - dimensions.width / 2)),
    y: Math.max(0, Math.floor(place.position.y - dimensions.height / 2)),
  };
  return renderMap();
});
async function start() {
  void checkNarration();
  const preferences = await api.preferences();
  recent = preferences.recent;
  $('recent').hidden = !recent;
  $('provider').value = preferences.provider ?? 'antigravity';
  if (preferences.local) {
    $('local-model').value = preferences.local.model;
    $('local-endpoint').value = preferences.local.endpoint;
    $('local-context').value = String(preferences.local.contextTokens);
  }
  showProvider();
  await checkProvider();
}
void start().catch(notice);
on('narration-mute', () => {
  narration.setEnabled(!narration.getState().enabled);
  saveNarration();
});
on('narration-skip', () => narration.skip());
$('transcript').addEventListener('scroll', () => {
  updateTranscriptViewport();
});
const transcriptResizeObserver = new ResizeObserver(() => {
  if ($('play').hidden || !transcriptItems.length) return;
  const log = $('transcript');
  if (log.clientWidth <= 0 || log.clientHeight <= 0) return;
  const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 100;
  if (log.clientWidth !== transcriptWidth) {
    transcriptHeights.clear();
    transcriptWidth = log.clientWidth;
    measureUnmeasuredTranscriptItems(log);
    updateTranscriptViewport(true, nearBottom);
  } else {
    updateTranscriptViewport(false, nearBottom);
  }
});
transcriptResizeObserver.observe($('transcript'));
window.addEventListener('beforeunload', () => {
  unsubscribeUpdates();
  transcriptResizeObserver.disconnect();
  if (mapRetryTimer !== undefined) window.clearTimeout(mapRetryTimer);
  if (updateRefreshTimer !== undefined) window.clearTimeout(updateRefreshTimer);
  diceFeedback.cancel();
  narration.leave();
  narrationAudio.close();
});
// The clock is local; tool progress arrives through IPC. Occasional snapshots recover
// missed notifications and changes made outside the desktop-owned tool process.
setInterval(renderElapsed, 1000);
setInterval(() => {
  if (!$('play').hidden && !document.hidden) void refresh();
}, 15000);
window.addEventListener('focus', () => {
  if (!$('play').hidden) scheduleRefresh();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !$('play').hidden) scheduleRefresh();
});

let lanInfo: LanStatus | null;
async function showLan() {
  lanInfo = await api.lanStatus();
  if (!lanInfo) {
    $('lan-dialog').close();
    return;
  }
  const previous = $('lan-links').value;
  $('lan-links').replaceChildren(
    ...lanInfo.urls.map((url) => {
      const o = node('option', url);
      o.value = url;
      return o;
    }),
  );
  $('lan-links').value = lanInfo.urls.includes(previous)
    ? previous
    : (lanInfo.urls.find((u) => !u.includes('127.0.0.1')) ?? lanInfo.urls[0]);
  $('lan-qr').src = lanInfo.qrs[lanInfo.urls.indexOf($('lan-links').value)];
  $('lan-players').replaceChildren();
  for (const p of lanInfo.players) {
    const row = node('div', undefined, 'button-row');
    row.append(
      node(
        'span',
        `${p.name} · ${p.characterId ?? 'No character'}${p.connected ? '' : ' · Offline'}`,
      ),
    );
    for (const action of ['release', 'remove'] as const) {
      const b = node('button', action === 'release' ? 'Release seat' : 'Remove player');
      b.onclick = () => api.lanAdmin({ action, clientId: p.id }).then(showLan).catch(notice);
      row.append(b);
    }
    const assignment = node('select');
    assignment.setAttribute('aria-label', `Assign character to ${p.name}`);
    const blank = node('option', 'Assign character…');
    blank.value = '';
    assignment.append(blank);
    for (const member of state.party?.members ?? []) {
      if (lanInfo.players.some((other) => other.id !== p.id && other.characterId === member.id))
        continue;
      const option = node('option', member.name);
      option.value = member.id;
      assignment.append(option);
    }
    assignment.onchange = () => {
      if (assignment.value)
        void api
          .lanAdmin({ action: 'assign', clientId: p.id, characterId: assignment.value })
          .then(showLan)
          .catch(notice);
    };
    row.append(assignment);
    $('lan-players').append(row);
  }
  const snapshot = await api.snapshot();
  if (!snapshot.campaign) return;
  const g = snapshot.gathering;
  const required =
    g?.request?.characterIds ??
    (snapshot.encounter
      ? snapshot.encounter.activeId
        ? [snapshot.encounter.activeId]
        : []
      : (g?.seats ?? []));
  $('lan-required').replaceChildren();
  for (const id of required) {
    const b = node(
      'button',
      `Pass for ${snapshot.party.members.find((p) => p.id === id)?.name ?? id}`,
    );
    b.disabled = snapshot.stage !== 'ready';
    b.onclick = () => api.lanAdmin({ action: 'skip', characterId: id }).then(showLan).catch(notice);
    $('lan-required').append(b);
  }
  $('lan-resolve').disabled = snapshot.stage !== 'ready';
  $('lan-continue').disabled =
    snapshot.stage !== 'ready' ||
    !snapshot.encounter ||
    !!g?.request ||
    snapshot.party.members.some((p) => p.id === snapshot.encounter?.activeId);
}
on('lan-host', async () => {
  await api.startLan();
  await showLan();
  $('lan-dialog').showModal();
});
on('lan-close', () => $('lan-dialog').close());
on('lan-stop', async () => {
  await api.stopLan();
  await showLan();
});
on('lan-copy', () => navigator.clipboard.writeText($('lan-links').value));
on('lan-play', () => {
  if (lanInfo) return api.joinLan(lanInfo.urls[0]);
});
on('lan-rotate', async () => {
  await api.lanAdmin({ action: 'rotate' });
  await showLan();
});
on('lan-resolve', async () => {
  await api.lanAdmin({ action: 'resolve' });
  await showLan();
});
on('lan-continue', async () => {
  await api.lanAdmin({ action: 'continue' });
  await showLan();
});
on('lan-join', () => $('join-dialog').showModal());
on('join-close', () => $('join-dialog').close());
on('join-open', async () => {
  await api.joinLan($('join-link').value);
  $('join-dialog').close();
});
setInterval(() => {
  if ($('lan-dialog').open) void showLan().catch(notice);
}, 3000);

$('lan-links').onchange = () => {
  if (lanInfo) $('lan-qr').src = lanInfo.qrs[lanInfo.urls.indexOf($('lan-links').value)];
};
