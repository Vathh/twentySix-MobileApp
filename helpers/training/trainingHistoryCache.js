import AsyncStorage from '@react-native-async-storage/async-storage';

/** Ile zsynchronizowanych sesji trzymamy lokalnie (bez wolnej gry). */
export const HISTORY_CACHE_MAX_SYNCED = 100;

let tail = Promise.resolve();

function exclusive(task) {
	const run = tail.then(task, task);
	tail = run.then(() => undefined, () => undefined);
	return run;
}

export function trainingHistoryCacheKey(userId) {
	return `@twentysix/training-history-cache/${userId ?? 'device'}`;
}

export async function loadHistoryCache(userId) {
	const raw = await AsyncStorage.getItem(trainingHistoryCacheKey(userId));
	if (!raw) {
		return [];
	}
	try {
		const parsed = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

async function saveHistoryCache(userId, items) {
	await AsyncStorage.setItem(trainingHistoryCacheKey(userId), JSON.stringify(items));
}

export function mergeHistoryCard(prev, next) {
	if (!prev) {
		return next;
	}
	if (!next) {
		return prev;
	}
	return {
		...prev,
		...next,
		stats: next.stats ?? prev.stats,
		items: next.items ?? prev.items,
		results: next.results ?? prev.results,
	};
}

function historyCardKey(row) {
	return row.clientSessionId || String(row.id);
}

/** Pure merge: incoming nadpisuje metadane, ale nie kasuje lokalnych stats/items. */
export function mergeSyncedHistoryItems(current, incoming, max = HISTORY_CACHE_MAX_SYNCED) {
	const map = new Map();
	for (const row of Array.isArray(current) ? current : []) {
		if (!row) {
			continue;
		}
		map.set(historyCardKey(row), row);
	}
	for (const row of Array.isArray(incoming) ? incoming : []) {
		if (!row || row.sync !== 'synced' || row.kind === 'free_play') {
			continue;
		}
		const key = historyCardKey(row);
		map.set(key, mergeHistoryCard(map.get(key), row));
	}
	return [...map.values()]
		.sort((a, b) => {
			const ta = Date.parse(a.completedAt || '') || 0;
			const tb = Date.parse(b.completedAt || '') || 0;
			return tb - ta;
		})
		.slice(0, max);
}

/** Trzyma najwyżej HISTORY_CACHE_MAX_SYNCED najnowszych zsynchronizowanych sesji (bez wolnej gry). */
export function rememberSyncedHistory(userId, items) {
	return exclusive(async () => {
		const incoming = (Array.isArray(items) ? items : [])
			.filter((row) => row && row.sync === 'synced' && row.kind !== 'free_play');
		if (incoming.length === 0) {
			return loadHistoryCache(userId);
		}
		const current = await loadHistoryCache(userId);
		const next = mergeSyncedHistoryItems(current, incoming, HISTORY_CACHE_MAX_SYNCED);
		await saveHistoryCache(userId, next);
		return next;
	});
}

export function findHistoryCacheItem(userId, { id, clientSessionId } = {}) {
	return exclusive(async () => {
		const items = await loadHistoryCache(userId);
		return items.find((row) => (
			(clientSessionId && row.clientSessionId === clientSessionId)
			|| (id != null && String(row.id) === String(id))
		)) || null;
	});
}

export function clearHistoryCache(userId) {
	return exclusive(async () => {
		await AsyncStorage.removeItem(trainingHistoryCacheKey(userId));
		return [];
	});
}
