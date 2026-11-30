import { computeNextLegOpener } from '../computeNextLegOpener.js';
import { syncFromServer } from '../reducers/playerResultActions.js';
import { computeStateRevision } from './computeStateRevision.js';
import { inferCurrentPlayerIndex } from './inferCurrentPlayerIndex.js';
import {
	isNormalizedScoringState,
	normalizeScoringState,
} from './normalizeScoringState.js';
import { isSingleSetFormat } from '../matchFormat/matchFormat.js';
import { pid } from './pid.js';
import { isVisitComplete, startingScoreFromScoringState } from './visitUtils.js';

function displayedRemaining(remaining, startingScore) {
	const score = Number(remaining);
	return Number.isFinite(score) ? score : startingScore;
}

function buildH2hPlayerSync(sp, openLegVisits, startingScore) {
	const spId = pid(sp.playerId);
	const myVisits = (openLegVisits || []).filter(
		(v) => pid(v.playerId) === spId,
	);
	const completedVisits = myVisits.filter(isVisitComplete);
	const partialVisit = myVisits.find((v) => !isVisitComplete(v));
	const completedLegScores = completedVisits.map((v) => v.score);
	const dartsThrown = myVisits.reduce(
		(sum, v) => sum + (v.dartsInVisit ?? 3),
		0,
	);
	const noLegActivity = completedVisits.length === 0 && !partialVisit;

	return {
		score: displayedRemaining(sp.remaining, startingScore),
		startingScore,
		legsWon: sp.legsWon ?? 0,
		legsWonInSet: sp.legsWonInSet ?? sp.legsWon ?? 0,
		setsWon: sp.setsWon ?? 0,
		matchAverage:
			sp.gameAverage != null ? Number(sp.gameAverage).toFixed(2) : undefined,
		matchFirstNineAverage:
			sp.matchFirstNineAverage != null ? Number(sp.matchFirstNineAverage) : null,
		currentLegAverage: noLegActivity
			? '0.00'
			: sp.legAverage != null
				? Number(sp.legAverage).toFixed(2)
				: undefined,
		currentLegScores: partialVisit ? undefined : completedLegScores,
		dartsThrown: partialVisit ? undefined : noLegActivity ? 0 : dartsThrown,
		totalDartsThrown: partialVisit ? undefined : noLegActivity ? 0 : dartsThrown,
		legByLegScores: Array.isArray(sp.legByLegScores) ? sp.legByLegScores : undefined,
		legsAverages: Array.isArray(sp.legsAverages) ? sp.legsAverages : undefined,
		dartsPerLeg: Array.isArray(sp.dartsPerLeg) ? sp.dartsPerLeg : undefined,
	};
}

function buildFfaPlayerSync(sp, visits, startingScore) {
	const spId = pid(sp.playerId);
	const playerVisits = visits.filter((v) => pid(v.playerId) === spId);
	const partialVisit = playerVisits.find((v) => !isVisitComplete(v) && !v.bust);
	const completeVisits = playerVisits.filter((v) => isVisitComplete(v) || v.bust);
	const currentLegScores = completeVisits.map((v) => (v.bust ? 'Bust' : v.score));
	const dartsThrown = playerVisits.reduce(
		(sum, v) => sum + (v.dartsInVisit ?? 3),
		0,
	);

	return {
		score: displayedRemaining(sp.remaining, startingScore),
		startingScore,
		legsWon: sp.legsWon ?? 0,
		legsWonInSet: sp.legsWonInSet ?? sp.legsWon ?? 0,
		setsWon: sp.setsWon ?? 0,
		matchAverage: sp.gameAverage ?? null,
		matchFirstNineAverage:
			sp.matchFirstNineAverage != null ? Number(sp.matchFirstNineAverage) : null,
		currentLegAverage: sp.legAverage ?? null,
		currentLegScores: partialVisit ? undefined : currentLegScores,
		dartsThrown: partialVisit ? undefined : dartsThrown,
		totalPointsEarned: sp.matchPointsEarned ?? 0,
		totalDartsThrown: sp.matchDartsThrown ?? 0,
		legByLegScores: sp.legByLegScores ?? [],
		legsAverages: sp.legsAverages ?? [],
		dartsPerLeg: sp.dartsPerLeg ?? [],
	};
}

function archiveClosedLegFromSnap(prevSnap, legByLegScores, legsAverages, dartsPerLeg, { wonLeg = false } = {}) {
	const baseScores = [...(prevSnap?.currentLegScores ?? [])];
	if (baseScores.length === 0 && !(wonLeg && (prevSnap?.score ?? 0) > 0)) {
		return { legByLegScores, legsAverages, dartsPerLeg };
	}

	let scores = baseScores;
	let darts = prevSnap?.dartsThrown ?? scores.length * 3;

	if (wonLeg && prevSnap?.score > 0 && prevSnap.score <= 180) {
		const checkoutScore = prevSnap.score;
		if (scores.length === 0 || scores[scores.length - 1] !== checkoutScore) {
			scores = [...scores, checkoutScore];
			darts += 3;
		}
	}

	const totalPoints = scores.reduce((sum, value) => sum + value, 0);
	const legAvg =
		darts > 0 ? ((totalPoints / darts) * 3).toFixed(2) : null;

	return {
		legByLegScores: [...legByLegScores, scores],
		legsAverages:
			legAvg && legAvg !== '0.00'
				? [...legsAverages, legAvg]
				: legsAverages,
		dartsPerLeg: wonLeg && darts > 0 ? [...dartsPerLeg, darts] : dartsPerLeg,
	};
}

function syncPlayersH2h(state, ctx) {
	const { players, N, dispatches, lastPlayerSnapRef, lastLegNumberRef } = ctx;
	const openLegVisits = state.visits ?? [];
	const legNumber = state.currentLeg?.legNumber ?? state.turn?.legNumber ?? null;
	const prevLegNumber = lastLegNumberRef?.current ?? null;
	const legAdvanced =
		legNumber != null &&
		prevLegNumber != null &&
		legNumber > prevLegNumber;
	const matchFinished = state.meta?.status === 'finished';
	const matchFormat = state.meta?.matchFormat ?? null;
	const singleSet = !matchFormat || isSingleSetFormat(matchFormat);
	const startingScore = startingScoreFromScoringState(state, 501);

	state.players.forEach((sp) => {
		const spId = pid(sp.playerId);
		const idx = players.findIndex(
			(p) => pid(p.playerId ?? p.id) === spId,
		);
		if (idx < 0 || idx >= N) {
			return;
		}

		const snap = buildH2hPlayerSync(sp, openLegVisits, startingScore);
		const prev = lastPlayerSnapRef?.current?.[spId];
		let legByLegScores = snap.legByLegScores ?? prev?.legByLegScores ?? [];
		let legsAverages = snap.legsAverages ?? prev?.legsAverages ?? [];
		let dartsPerLeg = snap.dartsPerLeg ?? prev?.dartsPerLeg ?? [];
		const hasServerLegHistory = Array.isArray(sp.legsAverages);

		if (prev && !hasServerLegHistory) {
			const wonLeg = singleSet
				? snap.legsWon > (prev.legsWon ?? 0)
				: (snap.legsWonInSet ?? 0) > (prev.legsWonInSet ?? 0)
					|| (snap.setsWon ?? 0) > (prev.setsWon ?? 0);
			const legEndedForLoser =
				legAdvanced ||
				(matchFinished &&
					(snap.currentLegScores?.length ?? 0) === 0 &&
					(prev.currentLegScores?.length ?? 0) > 0);

			if (wonLeg || legEndedForLoser) {
				const archived = archiveClosedLegFromSnap(
					prev,
					legByLegScores,
					legsAverages,
					dartsPerLeg,
					{ wonLeg },
				);
				legByLegScores = archived.legByLegScores;
				legsAverages = archived.legsAverages;
				dartsPerLeg = archived.dartsPerLeg;
			}
		}

		dispatches[idx](
			syncFromServer({
				...snap,
				legByLegScores,
				legsAverages,
				dartsPerLeg,
			}),
		);

		if (lastPlayerSnapRef) {
			lastPlayerSnapRef.current[spId] = {
				legsWon: snap.legsWon,
				legsWonInSet: snap.legsWonInSet,
				setsWon: snap.setsWon,
				currentLegScores: snap.currentLegScores,
				currentLegAverage: snap.currentLegAverage,
				dartsThrown: snap.dartsThrown,
				legByLegScores,
				legsAverages,
				dartsPerLeg,
			};
		}
	});
}

function syncPlayersFfa(state, ctx) {
	const { players, N, dispatches } = ctx;
	const visits = state.visits ?? [];
	const startingScore = startingScoreFromScoringState(state, 501);

	state.players.forEach((sp) => {
		const spId = pid(sp.playerId);
		const idx = players.findIndex(
			(p) => pid(p.playerId ?? p.id) === spId,
		);
		if (idx < 0 || idx >= N) {
			return;
		}

		dispatches[idx](syncFromServer(buildFfaPlayerSync(sp, visits, startingScore)));
	});
}

function updateLegOpenerRefs(state, ctx) {
	const {
		legOpenerIndexRef,
		lastLegNumberRef,
		useLegOpenerRotation,
		N,
	} = ctx;

	const legNumber = state.turn?.legNumber ?? state.currentLeg?.legNumber ?? null;
	if (legNumber == null || !legOpenerIndexRef || !lastLegNumberRef) {
		return;
	}

	if (lastLegNumberRef.current === legNumber) {
		return;
	}

	if (state.format === 'ffa') {
		if (state.turn?.legOpenerIndex != null) {
			legOpenerIndexRef.current = state.turn.legOpenerIndex;
		}
	} else if (useLegOpenerRotation) {
		if (state.turn?.legOpenerIndex != null) {
			legOpenerIndexRef.current = state.turn.legOpenerIndex;
		} else if (lastLegNumberRef.current != null) {
			legOpenerIndexRef.current = computeNextLegOpener(
				legOpenerIndexRef.current,
				N,
			);
		}
	}

	lastLegNumberRef.current = legNumber;
}

function resolveNextPlayerIndex(state, ctx) {
	const { players, N, legOpenerIndexRef, useLegOpenerRotation } = ctx;
	const visits = state.visits ?? [];
	const legOpen = state.currentLeg?.open ?? false;

	if (state.format === 'ffa') {
		return state.turn?.currentPlayerIndex ?? 0;
	}

	const legOpenerIndex =
		state.format === 'ffa'
			? (state.turn?.legOpenerIndex ?? legOpenerIndexRef?.current ?? 0)
			: useLegOpenerRotation
				? (legOpenerIndexRef?.current ?? 0)
				: 0;

	return inferCurrentPlayerIndex({
		players,
		N,
		visits,
		explicitIndex: null,
		legOpenerIndex,
		legOpen,
	});
}

export function scoringStateHasProgress(state) {
	if (!state) {
		return false;
	}
	if ((state.visits?.length ?? 0) > 0) {
		return true;
	}
	if ((state.legs?.length ?? 0) > 0) {
		return true;
	}
	if (
		(state.game?.player1LegsWon ?? 0) + (state.game?.player2LegsWon ?? 0) >
		0
	) {
		return true;
	}
	if ((state.players ?? []).some((p) => (p.legsWon ?? 0) > 0)) {
		return true;
	}
	const legNumber =
		state.currentLeg?.legNumber
		?? state.turn?.legNumber
		?? state.session?.currentLegNumber
		?? 0;
	return Number(legNumber) > 1;
}

/**
 * Zamiana openera H2H tylko w stanie startowym, po wyborze rozpoczynającego.
 * `hasProgress` pochodzi z scoringStateHasProgress (wizyty, legi, sety).
 */
export function canSwitchH2hMatchOpener({
	openerChosen = false,
	gameClosed = false,
	bullOffRequired = false,
	hasProgress = false,
	localVisitInProgress = false,
} = {}) {
	return Boolean(openerChosen)
		&& !gameClosed
		&& !bullOffRequired
		&& !hasProgress
		&& !localVisitInProgress;
}

/**
 * Mapuje znormalizowany stan meczu na reducery graczy.
 * Akceptuje też surową odpowiedź API — zostanie znormalizowana w locie.
 *
 * @returns {{
 *   currentLegId: number|null,
 *   currentPlayerIndex: number|null,
 *   finishedQuickGameId: number|null,
 * }}
 */
export function applyGameScoringState(inputState, ctx) {
	const {
		players,
		currentPlayerIndexRef,
		setCurrentPlayerIndex,
		setGameClosed,
		lastStateKeyRef,
		onFinishedQuickGameId,
	} = ctx;

	if (!inputState) {
		return {
			currentLegId: null,
			currentPlayerIndex: null,
			finishedQuickGameId: null,
		};
	}

	const state = isNormalizedScoringState(inputState)
		? inputState
		: normalizeScoringState(inputState, players);

	const revisionKey = String(state.revision ?? computeStateRevision(state));
	if (lastStateKeyRef && revisionKey === lastStateKeyRef.current) {
		if (state.meta?.status === 'finished') {
			setGameClosed?.(true);
			onFinishedQuickGameId?.(state.meta?.quickGameId ?? null);
		}
		return {
			currentLegId: state.currentLeg?.id ?? null,
			currentPlayerIndex: currentPlayerIndexRef?.current ?? null,
			finishedQuickGameId: state.meta?.quickGameId ?? null,
		};
	}
	if (lastStateKeyRef) {
		lastStateKeyRef.current = revisionKey;
	}

	if (state.format === 'ffa') {
		syncPlayersFfa(state, ctx);
	} else {
		syncPlayersH2h(state, ctx);
	}

	const hadProgress = scoringStateHasProgress(state);
	if (hadProgress && ctx.hasSeenScoringProgressRef) {
		ctx.hasSeenScoringProgressRef.current = true;
	}

	// Lokalny opener obowiązuje, dopóki leg 1 nie ma wizyt — także po cofnięciu
	// wszystkich kolejek. Pusty kolejny leg ma już postęp (zakończone legi).
	const legNumber = Number(
		state.currentLeg?.legNumber ?? state.turn?.legNumber ?? 1,
	);
	const openingLeg = (state.legs?.length ?? 0) === 0 && legNumber <= 1;
	const lockLocalTurn = state.format !== 'ffa'
		&& Boolean(ctx.openerChosenRef?.current)
		&& !hadProgress
		&& openingLeg;
	if (!lockLocalTurn) {
		updateLegOpenerRefs(state, ctx);
	}

	const nextPlayerIndex = resolveNextPlayerIndex(state, ctx);
	const lockedOpener = ctx.legOpenerIndexRef?.current;
	const appliedIndex = lockLocalTurn
		? (Number.isInteger(lockedOpener)
			? lockedOpener
			: (currentPlayerIndexRef?.current ?? nextPlayerIndex))
		: nextPlayerIndex;
	if (currentPlayerIndexRef) {
		currentPlayerIndexRef.current = appliedIndex;
	}
	setCurrentPlayerIndex?.(appliedIndex);

	const finishedQuickGameId = state.meta?.quickGameId ?? null;
	if (state.meta?.status === 'finished') {
		setGameClosed?.(true);
		onFinishedQuickGameId?.(finishedQuickGameId);
	}

	return {
		currentLegId: state.currentLeg?.id ?? null,
		currentPlayerIndex: appliedIndex,
		finishedQuickGameId,
	};
}
