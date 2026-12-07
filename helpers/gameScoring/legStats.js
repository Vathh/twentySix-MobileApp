/**
 * Statystyki legowe / meczowe z pól playerState (legByLegScores, legsAverages, …).
 * Pierwsze 9 lega: heurystyka 3 lotki/wizyta — jak matchFirstNineFromScores.
 */

const emptyAchievements = () => ({
	plus60: 0,
	plus80: 0,
	plus100: 0,
	plus140: 0,
	max: 0,
});

const scoreGroupsForMatch = (playerState) => {
	const groups = [...(playerState?.legByLegScores ?? [])];
	if (playerState?.currentLegScores?.length) {
		groups.push(playerState.currentLegScores);
	}
	return groups;
};

const scoresForScope = (playerState, scope) => {
	if (!scope || scope.kind === 'match') {
		return scoreGroupsForMatch(playerState);
	}
	if (scope.kind === 'current') {
		const scores = playerState?.currentLegScores;
		return Array.isArray(scores) && scores.length > 0 ? [scores] : [];
	}
	if (scope.kind === 'closed') {
		const leg = playerState?.legByLegScores?.[scope.index];
		return Array.isArray(leg) && leg.length > 0 ? [leg] : [];
	}
	return [];
};

const getThrowsBetween = (arrayOfArrays, min, max) =>
	(arrayOfArrays || []).reduce((acc, arr) => {
		const count = (arr || []).filter((v) => Number(v) >= min && Number(v) < max).length;
		return acc + count;
	}, 0);

const getMax180 = (arrayOfArrays) =>
	(arrayOfArrays || []).reduce((acc, arr) => {
		const count = (arr || []).filter((v) => Number(v) === 180).length;
		return acc + count;
	}, 0);

const firstNineFromScoreGroups = (groups) => {
	let points = 0;
	let visits = 0;
	for (const scores of groups) {
		for (const score of (scores || []).slice(0, 3)) {
			const value = Number(score);
			if (!Number.isFinite(value)) {
				continue;
			}
			points += value;
			visits += 1;
		}
	}
	if (visits === 0) {
		return null;
	}
	return Math.round((points / visits) * 100) / 100;
};

export function closedLegCount(playerStates) {
	return (playerStates ?? []).reduce((max, state) => {
		const n = Array.isArray(state?.legByLegScores) ? state.legByLegScores.length : 0;
		return Math.max(max, n);
	}, 0);
}

export function hasCurrentLegScores(playerStates) {
	return (playerStates ?? []).some(
		(state) => Array.isArray(state?.currentLegScores) && state.currentLegScores.length > 0,
	);
}

/**
 * @param {Array} playerStates
 * @param {{ matchFinished?: boolean, currentLegNumber?: number|null }} options
 * @returns {Array<{ key: string, label: string, kind: 'match'|'closed'|'current', index?: number }>}
 */
export function listLegScopes(playerStates, options = {}) {
	const matchFinished = Boolean(options.matchFinished);
	const closed = closedLegCount(playerStates);
	const includeCurrent =
		!matchFinished || hasCurrentLegScores(playerStates);

	const scopes = [{ key: 'match', label: 'Cały mecz', kind: 'match' }];

	for (let i = 0; i < closed; i += 1) {
		scopes.push({
			key: `closed:${i}`,
			label: `Leg ${i + 1}`,
			kind: 'closed',
			index: i,
		});
	}

	if (includeCurrent) {
		const legNumber =
			options.currentLegNumber != null && Number.isFinite(Number(options.currentLegNumber))
				? Number(options.currentLegNumber)
				: closed + 1;
		scopes.push({
			key: 'current',
			label: `Leg ${legNumber}`,
			kind: 'current',
		});
	}

	return scopes;
}

export function buildAchievementStats(playerState, scope = { kind: 'match' }) {
	const groups = scoresForScope(playerState, scope);
	if (!groups.length) {
		return emptyAchievements();
	}
	return {
		plus60: getThrowsBetween(groups, 60, 80),
		plus80: getThrowsBetween(groups, 80, 100),
		plus100: getThrowsBetween(groups, 100, 140),
		plus140: getThrowsBetween(groups, 140, 180),
		max: getMax180(groups),
	};
}

export function buildMatchAchievementStats(playerState) {
	return buildAchievementStats(playerState, { kind: 'match' });
}

export function buildLegAchievementStats(playerState, legIndexOrCurrent) {
	if (legIndexOrCurrent === 'current') {
		return buildAchievementStats(playerState, { kind: 'current' });
	}
	return buildAchievementStats(playerState, { kind: 'closed', index: legIndexOrCurrent });
}

export function legAverage(playerState, scope) {
	if (!scope || scope.kind === 'match') {
		return null;
	}
	if (scope.kind === 'current') {
		const value = playerState?.currentLegAverage;
		return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
	}
	if (scope.kind === 'closed') {
		const value = playerState?.legsAverages?.[scope.index];
		return value != null && Number.isFinite(Number(value)) ? Number(value) : null;
	}
	return null;
}

export function legFirstNine(playerState, scope) {
	if (!scope || scope.kind === 'match') {
		return null;
	}
	return firstNineFromScoreGroups(scoresForScope(playerState, scope));
}

export function resolveScopeKey(scopes, selectedKey) {
	if (scopes.some((s) => s.key === selectedKey)) {
		return selectedKey;
	}
	return 'match';
}

export function findScope(scopes, key) {
	return scopes.find((s) => s.key === key) ?? scopes[0] ?? { key: 'match', kind: 'match', label: 'Cały mecz' };
}
