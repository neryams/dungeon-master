import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import { fixture, apply, hero } from './helpers.mjs';
import { CampaignStore } from '../dist/store.js';
import { DesktopHost } from '../dist/desktop/host.js';

async function waitFor(host, predicate) {
  // Setup includes filesystem transactions and PNG rendering, competing with the full suite in CI.
  const deadline = performance.now() + 10_000;
  let snapshot;
  do {
    snapshot = await host.snapshot();
    if (predicate(snapshot)) return snapshot;
    assert.notEqual(snapshot.stage, 'attention', snapshot.detail);
    await delay(25);
  } while (performance.now() < deadline);
  assert.fail(
    `Timed out waiting for the desktop host state: ${snapshot.stage}: ${snapshot.detail}`,
  );
}

function testHost(store, parent, driver) {
  return new DesktopHost({
    source: resolve('.'),
    permissionPath: `${parent}/settings.json`,
    probe: async () => ({ path: process.execPath, version: 'fixture' }),
    driver,
  });
}

async function setReviewMode(store, service, mode) {
  const { state } = await store.read();
  await service.execute('configure_review', {
    operationId: `prepare-${mode}`,
    expectedRevision: state.revision,
    reason: `Prepare ${mode} campaign for setup test`,
    mode,
  });
}

test('beginSetup submits one durable onboarding turn and carries setup-only guidance', async (t) => {
  const { store, service, parent } = await fixture(t);
  await setReviewMode(store, service, 'setup');
  await apply(service, [{ type: 'put_entity', entity: hero }]);
  const prompts = [];
  const host = testHost(store, parent, () => ({
    run: async (prompt) => {
      prompts.push(prompt);
      if (prompt.startsWith('Connection check'))
        return { tools: ['campaign_status'], campaignIds: ['test'] };
      const current = JSON.parse(prompt.match(/Current player submission: (\{.*\})$/s)[1]);
      const { state } = await store.read();
      await service.execute('publish_table_message', {
        operationId: `test-publish-${current.requestId}`,
        expectedRevision: state.revision,
        reason: 'Publish setup question',
        requestId: current.requestId,
        text: 'Would you like to share a specific premise, build from a vague idea, or be surprised?',
      });
      return { tools: ['publish_table_message'], campaignIds: ['test'] };
    },
    close: async () => {},
  }));
  t.after(() => host.close());
  await host.open(store.root);
  await assert.rejects(host.beginSetup(), /Connect the DM/);
  await assert.rejects(host.startLan(), /Finish campaign setup/);
  assert.equal((await store.read()).state.table, undefined);
  await host.connect();

  await Promise.all([host.beginSetup(), host.beginSetup()]);
  await waitFor(host, (snapshot) => snapshot.stage === 'ready');
  await host.beginSetup();

  const setupPrompt = prompts.find((prompt) => prompt.includes('Current player submission:'));
  assert.equal(prompts.filter((prompt) => prompt.includes('Current player submission:')).length, 1);
  assert.equal((await store.read()).state.table[0].id, 'desktop-campaign-setup');
  assert.match(setupPrompt, /Campaign setup contract/);
  assert.match(setupPrompt, /one or two focused questions per turn/);
  assert.match(setupPrompt, /Treat campaign titles and proper names/);
  assert.match(setupPrompt, /Treat allowances, tolerances, and ceilings/);
  assert.match(
    setupPrompt,
    /Unless the user explicitly approves creating the complete opening immediately/,
  );
  assert.match(
    setupPrompt,
    /spoiler-free setting, tone\/magic baseline, and opening storyline pitch/,
  );
  assert.match(setupPrompt, /readable rendered starting map/);
  assert.match(
    setupPrompt,
    /generating and registering its illustrated background via create-map-art/,
  );
  assert.match(setupPrompt, /do not start actual gameplay/);
});

test(
  'an interrupted setup is never replayed after reopen; an explicit follow-up can finish setup',
  { timeout: 10_000 },
  async (t) => {
    const { store, service, parent } = await fixture(t);
    await setReviewMode(store, service, 'setup');
    const example = JSON.parse(await readFile('examples/lantern-ford.json', 'utf8'));
    const prompts = [];
    let failFirstSetup = true;
    let followUpStarted;
    const followUpEntered = new Promise((resolve) => {
      followUpStarted = resolve;
    });
    let host;
    const driver = () => ({
      run: async (prompt) => {
        prompts.push(prompt);
        if (prompt.startsWith('Connection check'))
          return { tools: ['campaign_status'], campaignIds: ['test'] };
        const current = JSON.parse(prompt.match(/Current player submission: (\{.*\})$/s)[1]);
        if (current.requestId === 'desktop-campaign-setup' && failFirstSetup) {
          failFirstSetup = false;
          throw new Error('synthetic interruption');
        }
        if (current.requestId === 'setup-follow-up') followUpStarted();
        await apply(service, example.changes);
        let { state } = await store.read();
        await service.execute('create_location_map', {
          operationId: `test-map-${current.requestId}`,
          expectedRevision: state.revision,
          reason: 'Create and verify the starting map',
          entity: example.bridgeMap,
        });
        ({ state } = await store.read());
        const rendered = await host.map({ mapId: example.bridgeMap.id, revision: state.revision });
        assert.match(rendered.image, /^data:image\/png;base64,/);
        await service.execute('configure_review', {
          operationId: `test-review-${current.requestId}`,
          expectedRevision: state.revision,
          reason: 'Verify the saved party, quest, focus, scene, and rendered map',
          mode: 'reviewed',
        });
        ({ state } = await store.read());
        await service.execute('publish_table_message', {
          operationId: `test-publish-${current.requestId}`,
          expectedRevision: state.revision,
          reason: 'Publish completed opening',
          requestId: current.requestId,
          text: 'The party and starting place are ready. The first decision is yours.',
        });
        return {
          tools: ['apply_campaign_changes', 'configure_review', 'publish_table_message'],
          campaignIds: ['test'],
        };
      },
      close: async () => {},
    });

    host = testHost(store, parent, driver);
    t.after(() => host.close());
    await host.open(store.root);
    await host.connect();
    await host.beginSetup();
    await waitFor(host, (snapshot) => snapshot.stage === 'attention');
    assert.equal((await store.read()).state.table[0].status, 'interrupted');
    await host.close();

    host = testHost(store, parent, driver);
    await host.open(store.root);
    await host.connect();
    await host.beginSetup();
    assert.equal(
      prompts.filter((prompt) => prompt.includes('Current player submission:')).length,
      1,
    );
    assert.equal((await store.read()).state.table[0].status, 'interrupted');

    await host.submit({
      id: 'setup-follow-up',
      text: 'Generate a small party and decide the premise for me.',
    });

    // Hold a snapshot after it has read the pending turn but before it returns. The
    // driver can finish during this gap, exposing a mixed ready/pending snapshot.
    await followUpEntered;
    const originalRead = CampaignStore.prototype.read;
    let releaseSnapshotRead;
    const snapshotReadGate = new Promise((resolve) => {
      releaseSnapshotRead = resolve;
    });
    let pendingReadCaptured;
    const pendingRead = new Promise((resolve) => {
      pendingReadCaptured = resolve;
    });
    let holdPendingRead = true;
    CampaignStore.prototype.read = async function (...args) {
      const hold = this !== store && this.root === store.root && holdPendingRead;
      if (hold) holdPendingRead = false;
      const result = await originalRead.apply(this, args);
      if (hold) {
        assert.equal(
          result.state.table.find((turn) => turn.id === 'setup-follow-up').status,
          'pending',
        );
        pendingReadCaptured();
        await snapshotReadGate;
      }
      return result;
    };
    let readyReached;
    const readyEvent = new Promise((resolve) => {
      readyReached = resolve;
    });
    const unsubscribe = host.subscribe((event) => {
      if (event.kind === 'changed' && event.stage === 'ready') readyReached();
    });
    t.after(() => {
      releaseSnapshotRead();
      unsubscribe();
      CampaignStore.prototype.read = originalRead;
    });

    const inFlightSnapshot = host.snapshot();
    await pendingRead;
    await readyEvent;
    releaseSnapshotRead();
    const snapshot = await inFlightSnapshot;
    assert.notEqual(
      snapshot.stage === 'ready' && snapshot.table[1].status === 'pending',
      true,
      'a ready snapshot must include the completed turn',
    );

    const finished = await host.snapshot();
    assert.equal(finished.stage, 'ready');
    assert.equal(finished.reviewMode, 'reviewed');
    assert.deepEqual(
      finished.party.members.map((member) => member.id),
      ['mara', 'tess'],
    );
    assert.equal(finished.table[1].id, 'setup-follow-up');
    assert.equal(finished.table[1].status, 'completed');
    assert.equal(
      prompts.filter((prompt) => prompt.includes('Current player submission:')).length,
      2,
    );
    await host.close();
  },
);

test('beginSetup is a no-op for legacy and already reviewed campaigns', async (t) => {
  for (const mode of ['legacy', 'reviewed']) {
    const { store, service, parent } = await fixture(t);
    await setReviewMode(store, service, mode);
    const host = testHost(store, parent, () => {
      throw new Error('A non-setup campaign must not start a setup turn');
    });
    t.after(() => host.close());
    await host.open(store.root);
    await host.beginSetup();
    assert.deepEqual((await store.read()).state.table ?? [], []);
  }
});

test('a pending setup check for an old campaign does not suppress the newly opened campaign', async (t) => {
  const first = await fixture(t);
  const second = await fixture(t);
  await setReviewMode(first.store, first.service, 'setup');
  await setReviewMode(second.store, second.service, 'setup');

  const originalRead = CampaignStore.prototype.read;
  let enteredRead;
  const blockedRead = new Promise((resolve) => {
    enteredRead = resolve;
  });
  let releaseRead;
  const readGate = new Promise((resolve) => {
    releaseRead = resolve;
  });
  let enteredSecondRead;
  const blockedSecondRead = new Promise((resolve) => {
    enteredSecondRead = resolve;
  });
  let releaseSecondRead;
  const secondReadGate = new Promise((resolve) => {
    releaseSecondRead = resolve;
  });
  let shouldBlockFirst = false;
  let shouldBlockSecond = false;
  CampaignStore.prototype.read = async function (...args) {
    if (this.root === first.store.root && shouldBlockFirst) {
      shouldBlockFirst = false;
      enteredRead();
      await readGate;
    }
    if (this.root === second.store.root && shouldBlockSecond) {
      shouldBlockSecond = false;
      enteredSecondRead();
      await secondReadGate;
    }
    return originalRead.apply(this, args);
  };
  t.after(() => {
    CampaignStore.prototype.read = originalRead;
  });

  const host = testHost(first.store, first.parent, () => ({
    run: async () => ({ tools: ['campaign_status'], campaignIds: ['test'] }),
    close: async () => {},
  }));
  t.after(() => host.close());
  await host.open(first.store.root);
  await host.connect();
  shouldBlockFirst = true;
  const oldCheck = host.beginSetup();
  await blockedRead;

  await host.open(second.store.root);
  await host.connect();
  shouldBlockSecond = true;
  const newCheck = host.beginSetup();
  await blockedSecondRead;

  releaseRead();
  await oldCheck;
  assert.strictEqual(host.beginSetup(), newCheck);
  releaseSecondRead();
  await newCheck;
  assert.equal((await second.store.read()).state.table?.[0]?.id, 'desktop-campaign-setup');
  await waitFor(host, (snapshot) => snapshot.stage === 'attention');
  assert.equal((await first.store.read()).state.table, undefined);
  await host.close();
});

test('established hosted play omits inline creation guidance while retaining gameplay and referee skills', async (t) => {
  for (const provider of ['antigravity', 'codex']) {
    const { store, service, parent } = await fixture(t);
    await apply(service, [
      { type: 'put_entity', entity: hero },
      { type: 'set_party', members: ['hero'] },
    ]);
    let gameplayPrompt;
    const host = testHost(store, parent, () => ({
      run: async (prompt) => {
        if (prompt.startsWith('Connection check'))
          return { tools: ['campaign_status'], campaignIds: ['test'] };
        gameplayPrompt = prompt;
        await service.execute('publish_table_message', {
          operationId: 'reply',
          expectedRevision: (await store.read()).state.revision,
          reason: 'Synthetic reply',
          requestId: 'play',
          text: 'The path is clear.',
        });
        return { tools: ['publish_table_message'], campaignIds: ['test'] };
      },
      close: async () => {},
    }));
    t.after(() => host.close());
    await host.open(store.root);
    await host.connect(undefined, false, provider);
    await host.submit({ id: 'play', text: 'Look around.' });
    await waitFor(host, (snapshot) => snapshot.stage === 'ready');
    assert.doesNotMatch(gameplayPrompt, /name: create-campaign|Campaign setup contract/);
    assert.match(gameplayPrompt, /name: run-campaign/);
    assert.match(
      gameplayPrompt,
      /anchored in the immediate room, weather, conversation, and action at hand/,
    );
    assert.equal(
      gameplayPrompt.match(/typically 1–3 short paragraphs/g)?.length,
      1,
      'storytelling guidance must come from run-campaign without host duplication',
    );
    assert.match(gameplayPrompt, /name: rules-referee/);
    assert.match(gameplayPrompt, /name: create-map-art/);
  }
});
