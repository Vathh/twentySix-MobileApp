import assert from 'assert';
import {
	HISTORY_CACHE_MAX_SYNCED,
	mergeHistoryCard,
	mergeSyncedHistoryItems,
} from '../trainingHistoryCache.js';
import { mergeHistoryLists, serverToHistoryItem } from '../trainingHistoryMerge.js';

assert.strictEqual(HISTORY_CACHE_MAX_SYNCED, 100);

const withStats = mergeHistoryCard(
	{
		id: 1,
		clientSessionId: 'c1',
		kind: 'exercise',
		sync: 'synced',
		stats: { elapsedSeconds: 10 },
		items: [{ position: 1 }],
	},
	{
		id: 1,
		clientSessionId: 'c1',
		kind: 'exercise',
		sync: 'synced',
		name: 'Z serwera',
	},
);
assert.strictEqual(withStats.name, 'Z serwera');
assert.deepStrictEqual(withStats.stats, { elapsedSeconds: 10 });
assert.deepStrictEqual(withStats.items, [{ position: 1 }]);

const capped = mergeSyncedHistoryItems(
	[],
	Array.from({ length: 120 }, (_, index) => ({
		id: index + 1,
		clientSessionId: `c${index + 1}`,
		kind: 'exercise',
		sync: 'synced',
		completedAt: `2026-11-${String((index % 28) + 1).padStart(2, '0')}T12:00:00.000Z`,
		score: index,
	})),
	100,
);
assert.strictEqual(capped.length, 100);

const preserved = mergeSyncedHistoryItems(
	[{
		id: 9,
		clientSessionId: 'same',
		kind: 'exercise',
		sync: 'synced',
		completedAt: '2026-11-21T12:00:00.000Z',
		stats: { aims: [{ aim: 'T20', attempts: 3, hits: 1 }] },
		name: 'Lokalnie',
	}],
	[{
		id: 9,
		clientSessionId: 'same',
		kind: 'exercise',
		sync: 'synced',
		completedAt: '2026-11-21T12:00:00.000Z',
		name: 'Z listy API',
	}],
);
assert.strictEqual(preserved.length, 1);
assert.strictEqual(preserved[0].name, 'Z listy API');
assert.ok(preserved[0].stats?.aims?.length === 1);

const fromServer = serverToHistoryItem({
	id: 3,
	clientSessionId: 's3',
	kind: 'plan',
	name: 'Plan',
	completedAt: '2026-11-22T10:00:00.000Z',
	score: 40,
	stats: { elapsedSeconds: 90 },
	items: [{ position: 1, kind: 'exercise', exerciseKey: 'catch_20' }],
});
assert.ok(fromServer.items?.length === 1);
assert.strictEqual(fromServer.stats.elapsedSeconds, 90);

const merged = mergeHistoryLists({
	outbox: [{
		clientSessionId: 'pending-1',
		exerciseKey: 'loose_throws',
		name: 'Luźne rzuty',
		completedAt: '2026-11-23T12:00:00.000Z',
		sync: 'pending',
		stats: { elapsedSeconds: 12 },
	}],
	cache: preserved,
	remote: [],
	freePlay: [],
}, [], null);
assert.strictEqual(merged[0].sync, 'pending');
assert.ok(merged.some((row) => row.clientSessionId === 'same' && row.stats));

console.log('trainingHistoryCache.test.js ok');
