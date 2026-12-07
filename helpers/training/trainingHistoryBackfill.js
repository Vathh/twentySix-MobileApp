import { fetchTrainingHistory } from './trainingApi';
import {
	HISTORY_CACHE_MAX_SYNCED,
	loadHistoryCache,
	rememberSyncedHistory,
} from './trainingHistoryCache';
import { serverToHistoryItem } from './trainingHistoryMerge';

let active = null;

/**
 * Dociąga kolejne strony historii do lokalnego cache (bez filtrów dnia/rodzaju).
 * Jednocześnie tylko jeden backfill — kolejne wywołania dostają tę samą obietnicę.
 */
export function backfillTrainingHistoryCache(userId, accessToken) {
	if (!accessToken) {
		return Promise.resolve([]);
	}
	if (active) {
		return active;
	}
	active = runBackfill(userId, accessToken).finally(() => {
		active = null;
	});
	return active;
}

async function runBackfill(userId, accessToken) {
	let cursor = null;
	let cache = await loadHistoryCache(userId);

	while (cache.length < HISTORY_CACHE_MAX_SYNCED) {
		const result = await fetchTrainingHistory(accessToken, {
			beforeCompletedAt: cursor?.beforeCompletedAt,
			beforeId: cursor?.beforeId,
		});
		if (!result.ok) {
			break;
		}
		const remote = (result.data?.items || []).map(serverToHistoryItem).filter(Boolean);
		if (remote.length === 0) {
			break;
		}
		cache = await rememberSyncedHistory(userId, remote);
		if (!result.data?.hasMore) {
			break;
		}
		const last = remote[remote.length - 1];
		if (!last?.completedAt || last.id == null) {
			break;
		}
		cursor = { beforeCompletedAt: last.completedAt, beforeId: last.id };
	}

	return cache;
}
