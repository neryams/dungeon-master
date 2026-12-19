// Element IDs are checked against their expected tags once and then cached.
export function elements<const T extends Record<string, keyof HTMLElementTagNameMap>>(tags: T) {
  const cache = new Map<keyof T, HTMLElement>();
  return function <K extends keyof T>(id: K): HTMLElementTagNameMap[T[K]] {
    let element = cache.get(id);
    if (!element) {
      const found = document.getElementById(String(id));
      if (!found || found.tagName.toLowerCase() !== tags[id])
        throw new Error(`Missing or invalid UI element: ${String(id)}`);
      element = found;
      cache.set(id, element);
    }
    // The tag check above establishes this relation; callers cannot choose arbitrary element types.
    return element as HTMLElementTagNameMap[T[K]];
  };
}
export function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  text?: string | number,
  className?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = String(text);
  if (className) element.className = className;
  return element;
}
export function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(
    /^Error invoking remote method '[^']+': (?:Error|GeminiSpeechError): /,
    '',
  );
}
export interface ActiveMapState {
  maps: { id: string }[];
  scene?: { map?: string };
  party?: { members: { placements: { mapId: string; level: string }[] }[] };
}
export function resolveActiveMap(
  state: ActiveMapState,
  currentMap: string,
  lastSceneMap: string | undefined,
  lastPartyMap: string | undefined,
): { selectedMap: string; lastSceneMap: string | undefined; lastPartyMap: string | undefined } {
  const has = (id?: string): id is string => !!id && state.maps.some((m) => m.id === id);
  const sceneMap = has(state.scene?.map) ? state.scene!.map : undefined;
  const partyMap = state.party?.members
    .flatMap((m) => m.placements)
    .find((p) => p.level === 'tactical' && has(p.mapId))?.mapId;
  let selectedMap = currentMap;
  if (sceneMap && sceneMap !== lastSceneMap) selectedMap = sceneMap;
  else if (partyMap && partyMap !== lastPartyMap) selectedMap = partyMap;
  else if (!has(selectedMap)) selectedMap = sceneMap ?? partyMap ?? state.maps[0]?.id ?? '';
  return { selectedMap, lastSceneMap: sceneMap, lastPartyMap: partyMap };
}
const ABILITY_ORDER = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
const ABILITY_SET = new Set<string>(ABILITY_ORDER);
export function signedModifier(value: number): string {
  return value >= 0 ? `+${value}` : String(value);
}
export function abilityModifier(score: number): string {
  return signedModifier(Math.floor((score - 10) / 2));
}
export function formatSheetKey(key: string): string {
  if (ABILITY_SET.has(key.toLowerCase())) return key.toUpperCase();
  const clean = key.replace(/[_-]+/g, ' ').trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : key;
}
export function orderedAbilityEntries(record: Record<string, number>): [string, number][] {
  const rank = new Map<string, number>(ABILITY_ORDER.map((key, index) => [key, index]));
  return Object.entries(record).sort(([a], [b]) => {
    const ra = rank.get(a.toLowerCase());
    const rb = rank.get(b.toLowerCase());
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return a.localeCompare(b);
  });
}
