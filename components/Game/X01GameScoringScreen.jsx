import React, {
	useCallback,
	useEffect,
	useMemo,
	useReducer,
	useRef,
	useState,
} from 'react';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useIsFocused } from '@react-navigation/native';
import { Alert, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  appendDartLabel,
  completeCurrentVisit,
	resetVisitDartLabels,
	undo,
	undoLastVisit,
	undoSingleDart,
} from '../../helpers/reducers/playerResultActions';
import { adoptStartingScore } from '../../helpers/reducers/playersBoardReducer';
import { achievementsReducer } from '../../helpers/reducers/achievementsReducer';
import { initialAchievementsState } from '../../helpers/reducers/achievementActions';
import { canFinishWithCheck } from '../../helpers/gameScoring/checkoutCheck';
import Counter from './Counter';
import Stats from './Stats';
import Settings from '../Core/Settings';
import GameScoringModals from './GameScoringModals';
import GameFinishedModal from './GameFinishedModal';
import { gameScoringScreenStyles as styles } from './GameScoringScreen.styles';
import { scaleSize } from '../../theme/uiScale';
import { useGameSettings } from '../../hooks/useGameSettings';
import useAuth from '../../hooks/useAuth';
import { useGameScoring } from '../../hooks/useGameScoring';
import { usePlayersBoard } from '../../hooks/usePlayersBoard';
import { useLatestCallback } from '../../hooks/useLatestCallback';
import { notifyFfaGameAborted } from '../../helpers/gameScoring/notifyFfaGameAborted';
import { notifyH2hGameCancelled } from '../../helpers/gameScoring/notifyH2hGameCancelled';
import { useFfaPresenceHeartbeat } from '../../hooks/useFfaPresenceHeartbeat';
import { useGameFinishedEffects } from '../../hooks/useGameFinishedEffects';
import { useGameFinishedModal } from '../../hooks/useGameFinishedModal';
import { useLeaveGameConfirmation } from '../../hooks/useLeaveGameConfirmation';
import { useTournamentScoringLease } from '../../hooks/useTournamentScoringLease';
import {
	markTournamentFinishedPrompted,
	useTournamentFinishedRealtime,
} from '../../hooks/useTournamentFinishedRealtime';
import {
	canCounterInput,
	canSwitchH2hMatchOpener,
	checkoutLegPrompt,
	isOneDeviceSpectator,
	GAME_MODE,
	newClientVisitId,
	resolveGameContext,
	scoringStateHasProgress,
	createOfflineVisitFlow,
	createOnlineVisitFlow,
} from '../../helpers/gameScoring';
import { closedLegCount } from '../../helpers/gameScoring/legStats';
import { useConfirm } from '../../context/ConfirmProvider';
import { createAchievementHandlers } from '../../helpers/gameScoring/achievementHandlers';
import { createDartHistoryTracker } from '../../helpers/gameScoring/dartHistoryTracker';
import {
	applyOfflinePerDartUndo,
	playerHasInProgressPerDartVisit,
} from '../../helpers/gameScoring/perDartUndo';
import { computeNextLegOpener } from '../../helpers/computeNextLegOpener';
import { evaluatePerDartVisitAfterDart } from '../../helpers/perDartVisitRules';
import { recordedDartsInVisit, openVisitDarts } from '../../helpers/gameScoring/visitDarts';
import {
	countDoubleOutFromDarts,
	mergeDoubleStats,
} from '../../helpers/gameScoring/doubleOutStats';
import { playCheckoutWinSound, playClick, playGameOn, playVisitScore } from '../../helpers/gameSounds';
import { buildFfaPresenceBannerMessages } from '../../helpers/ffaPresenceMessages';
import { normalizeMatchFormat } from '../../helpers/matchFormat/matchFormat';
import {
	isDartLimitApplicable,
	isDartLimitReached,
} from '../../helpers/matchFormat/dartLimitRules';

const X01GameScoringScreen = ({ route, navigation }) => {
	const { auth, logout } = useAuth();
	const confirm = useConfirm();
	const isFocused = useIsFocused();
	const insets = useSafeAreaInsets();
	const {
		scoringMode,
		setScoringMode,
		soundsEnabled,
		setSoundsEnabled,
		soundVolume,
		setSoundVolume,
		loaded: gameSettingsLoaded,
		isPerDartMode,
	} = useGameSettings();

	const [selectedComponent, setSelectedComponent] = useState('counter');

	/** Musi istnieć przed resolveGameContext — factory dokłada go do transportu FFA (live turn check). */
	const currentPlayerIndexRef = useRef(0);

	const gameCtx = useMemo(
		() =>
			resolveGameContext(route.params, auth, {
				getCurrentPlayerIndex: () => currentPlayerIndexRef.current,
			}),
		[route.params, auth],
	);
	const {
		mode,
		syncEnabled,
		showStartModal,
		players,
		N,
		matchFormat: routeMatchFormat,
		transport,
		reloadKey,
		lobbyScoringMode,
		isHost,
		myPlayerIndex,
		tournamentGame,
		activeGame,
		lobbyId,
	} = gameCtx;

	const [syncedMatchFormat, setSyncedMatchFormat] = useState(null);
	const matchFormat = syncedMatchFormat ?? routeMatchFormat;

	const isH2hOnline =
		(mode === GAME_MODE.TOURNAMENT || mode === GAME_MODE.LEAGUE) &&
		syncEnabled;
	const isTournamentOnline = mode === GAME_MODE.TOURNAMENT && syncEnabled;
	const tournamentIdForSession =
		auth?.tournamentId ?? activeGame?.tournamentId ?? tournamentGame?.tournamentId ?? null;

	/** Po końcu turnieju nie wylogowuj od razu — najpierw modal meczu + statystyki. */
	const pendingTournamentLogoutRef = useRef(false);
	const applyTournamentEndedRef = useRef(() => {});

	const endTournamentTabletSession = useCallback(() => {
		pendingTournamentLogoutRef.current = false;
		void logout();
	}, [logout]);

	const logoutAfterTournamentIfNeeded = useCallback(() => {
		if (!pendingTournamentLogoutRef.current) {
			return false;
		}
		endTournamentTabletSession();
		return true;
	}, [endTournamentTabletSession]);

	useTournamentFinishedRealtime({
		tournamentId: tournamentIdForSession,
		enabled: isTournamentOnline && !!auth?.accessToken && tournamentIdForSession != null,
		onFinished: () => {
			if (auth?.tournamentId == null) {
				return;
			}
			pendingTournamentLogoutRef.current = true;
			markTournamentFinishedPrompted(tournamentIdForSession);
			applyTournamentEndedRef.current();
		},
	});

	const askOpenerOnMount = route.params?.askOpener === true;
	const [isModalVisible, setIsModalVisible] = useState(
		askOpenerOnMount || (showStartModal && !isH2hOnline),
	);
	const [openerCheckPending, setOpenerCheckPending] =
		useState(isH2hOnline);
	const matchOpenerChosenRef = useRef(
		!askOpenerOnMount && !showStartModal && !isH2hOnline,
	);
	const gameOnPlayedRef = useRef(false);
	const [audioStartReady, setAudioStartReady] = useState(!syncEnabled);
	const [isQFModalVisible, setIsQFModalVisible] = useState(false);
	/** Zamrożony kontekst modala checkout — nie zależy od currentPlayerIndex po zamknięciu lega. */
	const [checkoutModalPlayer, setCheckoutModalPlayer] = useState(null);
	const [gameClosed, setGameClosed] = useState(false);
	const [gameAborted, setGameAborted] = useState(false);

	const startingScore = matchFormat?.startingScore ?? 501;

	const [playerStates, playerDispatches] = usePlayersBoard(N, startingScore);
	const playerStatesRef = useRef(playerStates);
	playerStatesRef.current = playerStates;
	const playerDispatchesRef = useRef(playerDispatches);
	playerDispatchesRef.current = playerDispatches;

	const applyStartingScoreToBoard = useCallback((nextStartingScore) => {
		const next = Number(nextStartingScore);
		if (!Number.isFinite(next) || next <= 0) {
			return;
		}
		const board = playerStatesRef.current ?? [];
		const previous = board[0]?.startingScore ?? 501;
		const freshStillOffStart = board.some((player) => {
			const untouched =
				(player?.dartsThrown ?? 0) === 0
				&& (player?.totalDartsThrown ?? 0) === 0
				&& (player?.legsWon ?? 0) === 0
				&& (player?.setsWon ?? 0) === 0
				&& (player?.currentLegScores?.length ?? 0) === 0;
			return untouched && Number(player?.score) !== next;
		});
		if (previous === next && !freshStillOffStart) {
			return;
		}
		const from = freshStillOffStart && previous === next
			? Number(board[0]?.score)
			: previous;
		playerDispatchesRef.current[0]?.(adoptStartingScore(next, from));
	}, []);

	const [achievementsState, achievementsDispatch] = useReducer(
		achievementsReducer,
		initialAchievementsState,
	);

	const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
	/** Indeks zawodnika rozpoczynającego bieżący leg (rotacja: opener+1 po zamknięciu lega). */
	const legOpenerIndexRef = useRef(0);
	const okHandlingRef = useRef(false);
	/** Wynik wizyty z przycisku „Zostało” (licznik − wpisane), aż OK go zużyje. */
	const visitScoreOverrideRef = useRef(null);
	/** Checkout w trybie sumy — czeka na wybór lotki (1–3) przed zamknięciem lega online. */
	const pendingCheckoutRef = useRef(null);
	/** Blokada podwójnego kliknięcia w modalu lotki checkout (API trwa długo). */
	const checkoutClosingRef = useRef(false);
	const [ffaFinishedQuickGameId, setFfaFinishedQuickGameId] = useState(null);
	const currentPlayer = players[currentPlayerIndex] ?? null;
	const [currentResult, setCurrentResult] = useState(0);
	const [resultEdited, setResultEdited] = useState(false);
	const [scoringBusy, setScoringBusy] = useState(false);
	const [scoringBusyLabel, setScoringBusyLabel] = useState('Zapisywanie wyniku…');
	const [localBullOffRequired, setLocalBullOffRequired] = useState(false);
	const [lossThresholdNotice, setLossThresholdNotice] = useState(null);
	const dismissedLossKeyRef = useRef(null);
	/** Pozostały wynik w bieżącej wizycie (per-dart, tylko lokalnie — nad głównym licznikiem). */
	const [localVisitRemaining, setLocalVisitRemainingState] = useState(null);
	const localVisitRemainingRef = useRef(null);
	const setLocalRemaining = useCallback((value) => {
		if (typeof value === 'function') {
			setLocalVisitRemainingState((prev) => {
				const next = value(prev);
				localVisitRemainingRef.current = next;
				return next;
			});
			return;
		}
		localVisitRemainingRef.current = value;
		setLocalVisitRemainingState(value);
	}, []);
	/** Pozostały wynik na początku bieżącej wizyty (tryb rzut po rzucie, offline). */
	const visitStartScoreRef = useRef(null);
	/** Id wizyty online (per-dart) — ten sam clientVisitId przez całą wizytę. */
	const visitClientIdRef = useRef(null);
	/** Kolejność rzutów wpisanych na jednym urządzeniu (tryb per-dart, lokalnie). */
	const dartHistoryRef = useRef([]);
	/** Chronologiczny log zatwierdzonych wizyt — wspólny dla trybu sumy i per-dart (cofanie po zmianie trybu). */
	const visitLogRef = useRef([]);
	const intentionalFfaLeaveRef = useRef(false);
	/** Suma punktów w bieżącej wizycie per-dart (zerowana na początku każdej wizyty). */
	const visitPointsTotalRef = useRef(0);

	const {
		pushVisitLog,
		getRecentVisitDartPoints,
		discardInProgressPerDartVisit,
		pushDartToHistory,
		popDartHistory,
		markCurrentVisitCompleted,
		hasActivePerDartVisit,
		markLastDartBust,
	} = createDartHistoryTracker({
		dartHistoryRef,
		visitLogRef,
		visitPointsTotalRef,
		visitStartScoreRef,
		visitClientIdRef,
		localVisitRemainingRef,
		playerDispatches,
		setLocalRemaining,
		currentPlayerIndexRef,
		isPerDartMode: () => isPerDartMode,
	});

	const prevPerDartModeRef = useRef(isPerDartMode);

	const handleScoringStateLoaded = useCallback(
		(state) => {
			const formatFromState =
				state?.meta?.matchFormat
				?? state?.game?.matchFormat
				?? state?.session?.matchFormat
				?? null;
			if (formatFromState) {
				const nextFormat = normalizeMatchFormat(formatFromState);
				setSyncedMatchFormat(nextFormat);
				applyStartingScoreToBoard(nextFormat.startingScore);
			}
			const hasProgress = scoringStateHasProgress(state);
			if (hasProgress) {
				gameOnPlayedRef.current = true;
			}
			setAudioStartReady(true);
			if (!isH2hOnline || matchOpenerChosenRef.current) {
				setOpenerCheckPending(false);
				if (matchOpenerChosenRef.current) {
					setIsModalVisible(false);
				}
				return;
			}
			if (hasProgress) {
				matchOpenerChosenRef.current = true;
				setIsModalVisible(false);
				setOpenerCheckPending(false);
				return;
			}
			setIsModalVisible(true);
			setOpenerCheckPending(false);
		},
		[applyStartingScoreToBoard, isH2hOnline],
	);

	useEffect(() => {
		if (!askOpenerOnMount || matchOpenerChosenRef.current) {
			return;
		}
		setIsModalVisible(true);
		setOpenerCheckPending(false);
	}, [askOpenerOnMount, isH2hOnline, reloadKey]);

	const handleSyncedMatchFormat = useCallback((format) => {
		if (!format) {
			return;
		}
		const nextFormat = normalizeMatchFormat(format);
		setSyncedMatchFormat(nextFormat);
		applyStartingScoreToBoard(nextFormat.startingScore);
	}, [applyStartingScoreToBoard]);

	const matchDoubleAccRef = useRef([]);

	const collectLegDoubleStats = () => {
		const map = {};
		players.forEach((p, i) => {
			const counted = countDoubleOutFromDarts(
				dartHistoryRef.current.filter((d) => d.playerIndex === i),
			);
			if (p.playerId != null) {
				map[p.playerId] = counted;
			}
			matchDoubleAccRef.current[i] = mergeDoubleStats(
				matchDoubleAccRef.current[i],
				counted,
			);
		});
		return map;
	};

	const gameScoring = useGameScoring({
		enabled: syncEnabled && !gameClosed,
		transport,
		players,
		N,
		playerDispatches,
		playerStates,
		currentPlayerIndexRef,
		setCurrentPlayerIndex,
		setGameClosed,
		gameClosed,
		isPerDartMode,
		legOpenerIndexRef,
		openerChosenRef: matchOpenerChosenRef,
		useLegOpenerRotation: isH2hOnline,
		onFinishedQuickGameId: setFfaFinishedQuickGameId,
		onStateLoaded: handleScoringStateLoaded,
		onMatchFormat: handleSyncedMatchFormat,
		reloadKey,
		onAborted: () => {
			setGameAborted(true);
			if (mode === GAME_MODE.QUICK_FFA) {
				notifyFfaGameAborted(navigation);
			} else {
				notifyH2hGameCancelled(navigation);
			}
		},
		onLeaseLost: () => {
			setGameAborted(true);
			setGameClosed(true);
			Alert.alert(
				'Mecz niedostępny',
				'Mecz jest sędziowany na innym urządzeniu.',
				[{
					text: 'OK',
					onPress: () => {
						if (navigation?.canGoBack?.()) {
							navigation.goBack();
						}
					},
				}],
			);
		},
		getCloseLegDoubleStats: () => {
			const map = {};
			players.forEach((p, i) => {
				if (p.playerId == null) return;
				map[p.playerId] = countDoubleOutFromDarts(
					dartHistoryRef.current.filter((d) => d.playerIndex === i),
				);
			});
			return map;
		},
	});

	const {
		ffaPresence,
		syncPending,
		networkOnline,
		bullOffRequired: syncedBullOffRequired,
		lastLegClose,
		legVisits,
	} = gameScoring;

	const bullOffRequired = syncEnabled
		? !!syncedBullOffRequired
		: localBullOffRequired;

	const h2hHasProgress = useMemo(() => {
		if ((legVisits?.length ?? 0) > 0) {
			return true;
		}
		return playerStates.some((s) =>
			(s?.legsWon ?? 0) > 0
			|| (s?.setsWon ?? 0) > 0
			|| (s?.legsWonInSet ?? 0) > 0
			|| (s?.dartsThrown ?? 0) > 0
			|| Number(s?.score ?? startingScore) !== Number(startingScore),
		);
	}, [legVisits, playerStates, startingScore]);

	const canSwitchMatchOpener = isH2hOnline
		&& N === 2
		&& canSwitchH2hMatchOpener({
			openerChosen: !isModalVisible && !openerCheckPending,
			gameClosed,
			bullOffRequired,
			hasProgress: h2hHasProgress,
			localVisitInProgress: localVisitRemaining != null,
		});
	const canSwitchMatchOpenerRef = useRef(false);
	canSwitchMatchOpenerRef.current = canSwitchMatchOpener;

	const switchMatchOpener = useCallback(async (index) => {
		if (!canSwitchMatchOpenerRef.current) {
			return;
		}
		const idx = Number(index);
		if (!Number.isInteger(idx) || idx < 0 || idx === currentPlayerIndexRef.current) {
			return;
		}
		const name = players[idx]?.name ?? 'Gracz';
		const ok = await confirm({
			title: 'Zmiana rozpoczynającego',
			message: `Czy przełączyć zawodnika rozpoczynającego mecz na ${name}?`,
			cancelLabel: 'Nie',
			confirmLabel: 'Tak',
			destructive: false,
		});
		if (!ok || !canSwitchMatchOpenerRef.current || idx === currentPlayerIndexRef.current) {
			return;
		}
		legOpenerIndexRef.current = idx;
		currentPlayerIndexRef.current = idx;
		setCurrentPlayerIndex(idx);
		setCurrentResult(0);
		setResultEdited(false);
	}, [confirm, players, setCurrentPlayerIndex]);

	const canResolveBullOff =
		mode !== GAME_MODE.QUICK_FFA || isHost;

	const myPlayerId = useMemo(() => {
		if (myPlayerIndex == null || myPlayerIndex < 0) return null;
		return players[myPlayerIndex]?.id ?? null;
	}, [myPlayerIndex, players]);

	const presenceBannerMessages = useMemo(
		() =>
			buildFfaPresenceBannerMessages(ffaPresence, myPlayerId, {
				scoringMode: lobbyScoringMode,
			}),
		[ffaPresence, myPlayerId, lobbyScoringMode],
	);

	const showSelfOfflineBanner =
		syncEnabled &&
		lobbyScoringMode === 'each_own' &&
		networkOnline === false;

	const counterOneDeviceSpectator = useMemo(
		() => isOneDeviceSpectator({ mode, lobbyScoringMode, isHost }),
		[mode, lobbyScoringMode, isHost],
	);

	const counterTurnAllowed = useMemo(
		() =>
			canCounterInput({
				mode,
				gameClosed,
				scoringBusy,
				lobbyScoringMode,
				isHost,
				myPlayerIndex,
				currentPlayerIndex,
				ffaPresence,
				players,
				bullOffRequired,
			}),
		[
			mode,
			gameClosed,
			scoringBusy,
			lobbyScoringMode,
			isHost,
			myPlayerIndex,
			currentPlayerIndex,
			ffaPresence,
			players,
			bullOffRequired,
		],
	);

	const counterCanInput =
		counterTurnAllowed &&
		!isModalVisible &&
		!openerCheckPending &&
		!scoringBusy &&
		!lossThresholdNotice;

	useEffect(() => {
		if (!syncEnabled || gameClosed) {
			return;
		}
		if (lastLegClose?.reason !== 'loss_threshold') {
			return;
		}
		const key = `${lastLegClose.legId ?? lastLegClose.legNumber ?? ''}:${lastLegClose.winnerId}`;
		if (dismissedLossKeyRef.current === key) {
			return;
		}
		const playerIdOf = (p) => p?.playerId ?? p?.id;
		const loser = players.find((p) => playerIdOf(p) === lastLegClose.loserId);
		const winner = players.find((p) => playerIdOf(p) === lastLegClose.winnerId);
		setLossThresholdNotice(
			`${loser?.name ?? 'Zawodnik'} przegrywa lega (próg przegranej). Wygrywa ${winner?.name ?? 'rywal'}.`,
		);
		dismissedLossKeyRef.current = key;
	}, [syncEnabled, gameClosed, lastLegClose, players]);

	useEffect(() => {
		if (syncEnabled || gameClosed) {
			if (syncEnabled) {
				setLocalBullOffRequired(false);
			}
			return;
		}
		if (!isDartLimitApplicable(matchFormat)) {
			setLocalBullOffRequired(false);
			return;
		}
		if (playerHasInProgressPerDartVisit(dartHistoryRef.current, currentPlayerIndex)) {
			return;
		}
		const darts = playerStates.map((state) => Number(state?.dartsThrown ?? 0));
		setLocalBullOffRequired(isDartLimitReached(matchFormat.dartLimit, darts));
	}, [
		syncEnabled,
		gameClosed,
		matchFormat,
		playerStates,
		currentPlayerIndex,
	]);

	useEffect(() => {
		if (prevPerDartModeRef.current === isPerDartMode) {
			return;
		}
		prevPerDartModeRef.current = isPerDartMode;
		okHandlingRef.current = false;
		setCurrentResult(0);
		setResultEdited(false);
		discardInProgressPerDartVisit();
	}, [isPerDartMode, discardInProgressPerDartVisit]);

	useEffect(() => {
		if (!isPerDartMode) {
			localVisitRemainingRef.current = null;
			setLocalRemaining(null);
			return;
		}
		// Undo wizyty poprzedniego gracza odtwarza lotki w toku — nie wolno
		// ich zerować przy zmianie currentPlayerIndex, bo wtedy wynik wraca
		// o całą kolejkę (np. 501 zamiast 463) i kolejne undo dolicza punkty drugi raz.
		if (playerHasInProgressPerDartVisit(dartHistoryRef.current, currentPlayerIndex)) {
			return;
		}
		visitStartScoreRef.current = null;
		visitClientIdRef.current = null;
		visitPointsTotalRef.current = 0;
		setLocalRemaining(null);
	}, [isPerDartMode, currentPlayerIndex, setLocalRemaining]);

	const KEEP_AWAKE_TAG = 'twentysix-game-scoring';
	useEffect(() => {
		if (!isFocused || gameClosed) {
			void deactivateKeepAwake(KEEP_AWAKE_TAG);
			return undefined;
		}
		void activateKeepAwakeAsync(KEEP_AWAKE_TAG);
		return () => {
			void deactivateKeepAwake(KEEP_AWAKE_TAG);
		};
	}, [isFocused, gameClosed]);

	useEffect(() => {
		if (gameOnPlayedRef.current || gameClosed || !audioStartReady) {
			return;
		}
		if (isModalVisible || openerCheckPending || !isFocused) {
			return;
		}
		gameOnPlayedRef.current = true;
		playGameOn();
	}, [
		audioStartReady,
		isModalVisible,
		openerCheckPending,
		isFocused,
		gameClosed,
	]);

	const { finishedModalProps, showFinished, applyTournamentEnded } = useGameFinishedModal({
		navigation,
		mode,
		isHost,
		lobbyId,
		accessToken: auth?.accessToken,
		players,
		matchFormat,
		onLeaveTournamentSession: endTournamentTabletSession,
	});
	applyTournamentEndedRef.current = applyTournamentEnded;

	const showMatchFinished = useCallback(
		(args) => {
			showFinished({
				...args,
				tournamentEnded: pendingTournamentLogoutRef.current,
			});
		},
		[showFinished],
	);

	useGameFinishedEffects({
		mode,
		gameClosed,
		setGameClosed,
		syncEnabled,
		players,
		playerStates,
		matchFormat,
		achievementsState,
		accessToken: auth?.accessToken,
		ffaFinishedQuickGameId,
		finishedQuickGameIdRef: gameScoring.finishedQuickGameIdRef,
		onFinished: showMatchFinished,
		foldTrainingDoubles: () => collectLegDoubleStats(),
		matchDoubleAccRef,
		isPerDart: isPerDartMode,
		visitLog: visitLogRef.current,
		gameAborted,
	});

	const scoringBusyRef = useRef(false);
	const beginScoringBusy = useCallback((label = 'Zapisywanie wyniku…') => {
		scoringBusyRef.current = true;
		setScoringBusyLabel(label);
		setScoringBusy(true);
	}, []);

	const endScoringBusy = useCallback(() => {
		scoringBusyRef.current = false;
		setScoringBusy(false);
		setScoringBusyLabel('Zapisywanie wyniku…');
	}, []);

	const openCheckoutDartModal = (idx, visitScore, visitOpts = {}) => {
		if (checkoutClosingRef.current) {
			return;
		}
		const player = players[idx];
		pendingCheckoutRef.current = {
			idx,
			visitScore,
			visitOpts,
			legId: gameScoring.getOpenLegId?.() ?? null,
		};
		checkoutClosingRef.current = false;
		setCheckoutModalPlayer({
			idx,
			name: player?.name ?? 'Gracz',
		});
		setIsQFModalVisible(true);
	};

	const advanceToNextLegOpener = useCallback(() => {
		const byIndex = {};
		for (const dart of dartHistoryRef.current) {
			const i = dart.playerIndex;
			byIndex[i] ??= [];
			byIndex[i].push(dart);
		}
		Object.keys(byIndex).forEach((key) => {
			const i = Number(key);
			matchDoubleAccRef.current[i] = mergeDoubleStats(
				matchDoubleAccRef.current[i],
				countDoubleOutFromDarts(byIndex[i]),
			);
		});
		dartHistoryRef.current = [];
		visitLogRef.current = [];
		visitPointsTotalRef.current = 0;
		visitClientIdRef.current = null;
		setLocalRemaining(null);
		const nextOpener = computeNextLegOpener(legOpenerIndexRef.current, N);
		legOpenerIndexRef.current = nextOpener;
		currentPlayerIndexRef.current = nextOpener;
		setCurrentPlayerIndex(nextOpener);
	}, [N, setLocalRemaining]);

	const handleBullWinnerSelection = (index) => {
		const idx = Number.isInteger(index) && index >= 0 && index < players.length
			? index
			: -1;
		if (idx >= 0) {
			legOpenerIndexRef.current = idx;
			currentPlayerIndexRef.current = idx;
			setCurrentPlayerIndex(idx);
		}
		matchOpenerChosenRef.current = true;
		setIsModalVisible(false);
		if (!isH2hOnline) {
			setOpenerCheckPending(false);
		}
	};

	const handleNumberBtn = (number) => {
		if (!counterCanInput) {
			return;
		}
		okHandlingRef.current = false;
		setResultEdited(true);
		if (currentResult.toString().length < 3) {
			setCurrentResult((result) => parseInt(result.toString() + number, 10));
		}
	};

	const handleClearBtn = () => {
		if (gameClosed) {
			return;
		}
		okHandlingRef.current = false;
		setCurrentResult(0);
		setResultEdited(false);
	};

	const { handleMaxAndOneSeventy, handleHf, handleQf } = createAchievementHandlers({
		achievementsDispatch,
		activeGame,
		currentPlayer,
		currentResult,
	});

	const getCheckoutPrompt = (player) =>
		checkoutLegPrompt({
			mode,
			lobbyScoringMode,
			playerName: player?.name,
		});

	const offlineVisit = createOfflineVisitFlow({
		N,
		getPlayers: () => players,
		getPlayerStates: () => playerStates,
		getPlayerDispatches: () => playerDispatches,
		getMatchFormat: () => matchFormat,
		getStartingScore: () => startingScore,
		isPerDartMode: () => isPerDartMode,
		okHandlingRef,
		checkoutClosingRef,
		currentPlayerIndexRef,
		visitStartScoreRef,
		visitClientIdRef,
		visitPointsTotalRef,
		setCurrentPlayerIndex,
		setLocalRemaining,
		setCurrentResult,
		setResultEdited,
		popDartHistory,
		pushVisitLog,
		getRecentVisitDartPoints,
		markCurrentVisitCompleted,
		handleMaxAndOneSeventy,
		handleHf,
		handleQf,
		getCheckoutPrompt,
		getCurrentResult: () => visitScoreOverrideRef.current ?? currentResult,
		advanceToNextLegOpener,
		openCheckoutDartModal,
	});

	const onlineVisit = createOnlineVisitFlow({
		getGameClosed: () => gameClosed,
		getSyncEnabled: () => syncEnabled,
		getPlayers: () => players,
		getPlayerDispatches: () => playerDispatches,
		getPlayerStatesRef: () => playerStatesRef,
		getStartingScore: () => startingScore,
		isPerDartMode: () => isPerDartMode,
		hasActivePerDartVisit,
		okHandlingRef,
		currentPlayerIndexRef,
		visitStartScoreRef,
		visitClientIdRef,
		visitPointsTotalRef,
		setLocalRemaining,
		setCurrentResult,
		setResultEdited,
		popDartHistory,
		handleMaxAndOneSeventy,
		handleHf,
		handleQf,
		getCheckoutPrompt,
		openCheckoutDartModal,
		getMatchFormat: () => matchFormat,
		getGameScoring: () => gameScoring,
		getCurrentResult: () => visitScoreOverrideRef.current ?? currentResult,
		beginScoringBusy,
		endScoringBusy,
		dartHistoryRef,
	});

	const {
		submitOnlineVisitCore,
		promptOnlinePerDartCheckout,
		handleOnlineOkBtn,
	} = onlineVisit;

	const finishOfflinePerDartBust = offlineVisit.finishOfflinePerDartBust;
	const promptOfflinePerDartCheckout = offlineVisit.promptOfflinePerDartCheckout;
	const finishOfflinePerDartVisit = offlineVisit.finishOfflinePerDartVisit;

	const handleDartSubmit = async (points, roundTotal, isLastDart, dartIndex, dartLabel) => {
		if (gameClosed || !counterCanInput || scoringBusyRef.current || okHandlingRef.current) {
			return 'ended';
		}

		const idx = currentPlayerIndexRef.current;

		if (dartIndex === 0 && visitStartScoreRef.current == null) {
			const visitStart = playerStates[idx]?.score ?? startingScore;
			visitStartScoreRef.current = visitStart;
			visitPointsTotalRef.current = 0;
			setLocalRemaining(visitStart);
			playerDispatches[idx](resetVisitDartLabels());
			if (syncEnabled) {
				visitClientIdRef.current = newClientVisitId();
			}
		}

		visitPointsTotalRef.current += points;
		const remainingBeforeThisDart = (visitStartScoreRef.current ?? playerStates[idx]?.score ?? startingScore)
			- (visitPointsTotalRef.current - points);
		pushDartToHistory(idx, points, dartLabel, remainingBeforeThisDart);

		const visitStart = visitStartScoreRef.current ?? playerStates[idx]?.score ?? startingScore;
		const visitTotal = visitPointsTotalRef.current;
		const dartsInVisit = dartIndex + 1;
		const { bust, checkout } = evaluatePerDartVisitAfterDart(
			visitStart,
			visitTotal,
			dartLabel,
		);

		if (bust) {
			markLastDartBust();
			playVisitScore(0);
			const recordedDarts = recordedDartsInVisit({
				bust: true,
				physicalDarts: dartsInVisit,
			});
			if (syncEnabled) {
				beginScoringBusy();
				try {
					await gameScoring.submitVisit({
						playerIndex: idx,
						visitScore: 0,
						bust: true,
						dartsInVisit: recordedDarts,
						remainingBefore: visitStart,
						clientVisitId: visitClientIdRef.current,
						darts: openVisitDarts(dartHistoryRef.current, idx),
					});
					visitClientIdRef.current = null;
					setLocalRemaining(null);
					visitPointsTotalRef.current = 0;
					visitStartScoreRef.current = null;
				} finally {
					endScoringBusy();
				}
			} else {
				finishOfflinePerDartBust(idx, visitStart, dartsInVisit);
			}
			return 'ended';
		}

		playerDispatches[idx](appendDartLabel(dartLabel));
		const baseRemaining =
			localVisitRemainingRef.current ??
			visitStartScoreRef.current ??
			playerStates[idx]?.score ??
			501;
		setLocalRemaining(Math.max(0, baseRemaining - points));

		if (checkout) {
			if (syncEnabled) {
				beginScoringBusy();
				try {
					await promptOnlinePerDartCheckout(
						idx,
						visitStart,
						visitTotal,
						dartsInVisit,
					);
				} finally {
					endScoringBusy();
				}
			} else {
				promptOfflinePerDartCheckout(idx, visitStart, visitTotal, dartsInVisit);
			}
			return 'ended';
		}

		if (!isLastDart) {
			playClick();
			return 'continue';
		}

		playVisitScore(visitTotal);
		visitPointsTotalRef.current = 0;

		if (syncEnabled) {
			beginScoringBusy();
			try {
				const visitDarts = openVisitDarts(dartHistoryRef.current, idx);
				markCurrentVisitCompleted(idx);
				await submitOnlineVisitCore(visitTotal, 3, visitDarts);
				if (!okHandlingRef.current) {
					playerDispatches[idx](completeCurrentVisit());
					setLocalRemaining(null);
				}
			} finally {
				endScoringBusy();
			}
			return 'ended';
		}

		finishOfflinePerDartVisit(idx, visitStart, visitTotal, 3);
		return 'ended';
	};

	const applyPerDartUndoResult = (result) => {
		dartHistoryRef.current = result.dartHistory;
		visitLogRef.current = result.visitLog;
		visitPointsTotalRef.current = result.visitPointsTotal;
		visitStartScoreRef.current = result.visitStartScore;
		setLocalRemaining(result.localRemaining);
		for (const { playerIndex, action } of result.dispatches) {
			playerDispatches[playerIndex](action);
		}
		if (result.currentPlayerIndex !== currentPlayerIndexRef.current) {
			currentPlayerIndexRef.current = result.currentPlayerIndex;
			setCurrentPlayerIndex(result.currentPlayerIndex);
		}
	};

	const handleUndoSingleDart = () => {
		if (gameClosed || scoringBusy) return;

		if (isPerDartMode) {
			const result = applyOfflinePerDartUndo(
				{
					dartHistory: dartHistoryRef.current,
					visitLog: visitLogRef.current,
					visitPointsTotal: visitPointsTotalRef.current,
					visitStartScore: visitStartScoreRef.current,
					localRemaining: localVisitRemainingRef.current,
					players: playerStates,
					startingScore,
					currentPlayerIndex: currentPlayerIndexRef.current,
				},
				{ skipScoreUndo: syncEnabled },
			);

			if (result.kind !== 'noop') {
				if (syncEnabled && result.needsServerUndo) {
					visitClientIdRef.current = newClientVisitId();
					beginScoringBusy('Cofanie…');
					void (async () => {
						try {
							const state = await gameScoring.undoVisit();
							if (!state) {
								return;
							}
							applyPerDartUndoResult(result);
						} finally {
							endScoringBusy();
						}
					})();
					return;
				}
				applyPerDartUndoResult(result);
				if (syncEnabled && result.visitStartScore == null) {
					visitClientIdRef.current = null;
				}
				return;
			}

			if (syncEnabled) {
				visitClientIdRef.current = null;
				setLocalRemaining(null);
				beginScoringBusy('Cofanie…');
				void gameScoring.undoVisit().finally(endScoringBusy);
			}
			return;
		}

		if (syncEnabled) {
			visitClientIdRef.current = null;
			setLocalRemaining(null);
			beginScoringBusy('Cofanie…');
			void gameScoring.undoVisit().finally(endScoringBusy);
			return;
		}

		const idx = currentPlayerIndexRef.current;
		playerDispatches[idx](undoSingleDart());
	};

	const submitSumVisitScore = (score, { fromRemaining = false } = {}) => {
		if (gameClosed) return;
		if (okHandlingRef.current) return;
		if (
			typeof score !== 'number' ||
			!Number.isFinite(score) ||
			score > 180 ||
			score < 0 ||
			(score === 0 && !resultEdited && !fromRemaining)
		) {
			return;
		}
		visitScoreOverrideRef.current = fromRemaining ? score : null;
		if (syncEnabled) {
			void handleOnlineOkBtn().finally(() => {
				visitScoreOverrideRef.current = null;
			});
			return;
		}
		// okHandlingRef ustawia sam handleOfflineSumVisit (w tym przy modalu checkout).
		// Nie ustawiaj true przed wywołaniem — inaczej od razu early-return.
		try {
			offlineVisit.handleOfflineSumVisit();
		} finally {
			visitScoreOverrideRef.current = null;
		}
	};

	const handleCheckBtn = () => {
		const remaining = Number(playerStates[currentPlayerIndex]?.score ?? startingScore);
		if (!canFinishWithCheck(remaining)) {
			return;
		}
		submitSumVisitScore(remaining, { fromRemaining: true });
	};

	const handleOkBtn = () => {
		submitSumVisitScore(currentResult);
	};

	const handleRemainingBtn = () => {
		if (gameClosed || !resultEdited) return;
		const remaining = Number(playerStates[currentPlayerIndex]?.score ?? startingScore);
		const typed = Number(currentResult);
		if (!Number.isFinite(remaining) || !Number.isFinite(typed) || typed < 0) {
			return;
		}
		const visitScore = remaining - typed;
		if (visitScore > 180) {
			return;
		}
		submitSumVisitScore(visitScore, { fromRemaining: true });
	};

	const handleCheckout = (
		idx,
		visitScore,
		visitOpts = {},
		checkoutDart = null,
	) => {
		const score = visitScore ?? playerStates[idx]?.score ?? startingScore;
		if (syncEnabled) {
			if (!isPerDartMode) {
				openCheckoutDartModal(idx, score, visitOpts);
				return;
			}
			const player = players[idx];
			const darts = checkoutDart ?? 3;
			if (player?.playerId) {
				const dartsThrownBefore = playerStates[idx]?.dartsThrown ?? 0;
				handleQf(player, dartsThrownBefore + darts);
			}
			void gameScoring.closeLegWithWinner(
				idx,
				score,
				darts,
				visitOpts,
			).then(() => {
				dartHistoryRef.current = [];
			});
			return;
		}
		offlineVisit.handleOfflineCheckout(idx, visitScore, visitOpts, checkoutDart);
	};

	const handleQFModalBtn = async (dartNumber) => {
		if (checkoutClosingRef.current) {
			return;
		}

		const pending = pendingCheckoutRef.current;
		if (!pending) {
			return;
		}

		const idx = pending.idx ?? currentPlayerIndexRef.current;
		// Najpierw czyścimy pending — chroni przed podwójnym kliknięciem lotki.
		// checkoutClosingRef ustawia ścieżka online albo finishOfflineLegWin (offline),
		// żeby nie blokować finishOfflineLegWin własnym early-return.
		pendingCheckoutRef.current = null;
		setIsQFModalVisible(false);
		setCheckoutModalPlayer(null);
		beginScoringBusy('Zamykanie lega…');

		if (syncEnabled) {
			checkoutClosingRef.current = true;
			const visitScore = pending.visitScore ?? playerStates[idx]?.score ?? startingScore;
			const visitOpts = {
				...(pending.visitOpts ?? {}),
				legId: pending.legId ?? null,
			};
			const player = players[idx];
			if (player?.playerId) {
				const dartsThrownBefore = playerStates[idx]?.dartsThrown ?? 0;
				handleQf(player, dartsThrownBefore + dartNumber);
			}
			try {
				playCheckoutWinSound(playerStates[idx], matchFormat);
				await gameScoring.closeLegWithWinner(
					idx,
					visitScore,
					dartNumber,
					visitOpts,
				);
				dartHistoryRef.current = [];
				visitClientIdRef.current = null;
				setLocalRemaining(null);
				setCurrentResult(0);
				setResultEdited(false);
			} finally {
				checkoutClosingRef.current = false;
				okHandlingRef.current = false;
				endScoringBusy();
			}
			return;
		}

		try {
			offlineVisit.finishOfflineLegWin(idx, dartNumber);
			setCurrentResult(0);
			setResultEdited(false);
		} finally {
			checkoutClosingRef.current = false;
			okHandlingRef.current = false;
			endScoringBusy();
		}
	};

	const handleUndoBtn = () => {
		if (gameClosed || scoringBusy) return;
		if (syncEnabled) {
			beginScoringBusy('Cofanie…');
			void gameScoring.undoVisit().finally(endScoringBusy);
			return;
		}

		const log = visitLogRef.current;
		if (log.length > 0) {
			const last = log.pop();
			currentPlayerIndexRef.current = last.playerIndex;
			setCurrentPlayerIndex(last.playerIndex);
			if (!last.bust) {
				playerDispatches[last.playerIndex](undoLastVisit(last.visitScore));
			}
			return;
		}

		const allAtStart = playerStates.every((s) => s.score === startingScore);
		if (allAtStart) return;

		const prevIdx = (currentPlayerIndexRef.current - 1 + N) % N;
		currentPlayerIndexRef.current = prevIdx;
		setCurrentPlayerIndex(prevIdx);
		playerDispatches[prevIdx](undo());
	};

	const handleBullOffWinner = (idx) => {
		if (scoringBusy || gameClosed) return;
		if (syncEnabled) {
			beginScoringBusy('Zamykanie lega…');
			void gameScoring.closeLegByBullOff(idx).finally(() => {
				dartHistoryRef.current = [];
				visitClientIdRef.current = null;
				setLocalRemaining(null);
				setCurrentResult(0);
				setResultEdited(false);
				endScoringBusy();
			});
			return;
		}
		offlineVisit.finishOfflineBullOff(idx);
		setLocalBullOffRequired(false);
		setCurrentResult(0);
		setResultEdited(false);
	};

	const handleBullOffUndo = () => {
		handleUndoBtn();
	};

	const dismissLossThresholdNotice = () => {
		setLossThresholdNotice(null);
	};

	useLeaveGameConfirmation({
		navigation,
		mode,
		gameClosed,
		tournamentGame,
		accessToken: auth?.accessToken,
		syncEnabled,
		lobbyId,
		intentionalFfaLeaveRef,
		onClosedLeave: logoutAfterTournamentIfNeeded,
		lobbyScoringMode,
		flushOutbox: gameScoring.flushOutbox,
	});

	useTournamentScoringLease({
		mode,
		gameClosed,
		tournamentGame,
		accessToken: auth?.accessToken,
		onEnded: (reason) => {
			if (reason === 'finished') {
				setGameClosed(true);
				return;
			}
			setGameAborted(true);
			setGameClosed(true);
			if (reason === 'cancelled') {
				notifyH2hGameCancelled(navigation);
				return;
			}
			Alert.alert(
				'Mecz niedostępny',
				'Mecz jest sędziowany na innym urządzeniu.',
				[{
					text: 'OK',
					onPress: () => {
						if (navigation?.canGoBack?.()) {
							navigation.goBack();
						}
					},
				}],
			);
		},
	});

	useFfaPresenceHeartbeat({
		mode,
		syncEnabled,
		lobbyId,
		accessToken: auth?.accessToken,
		gameClosed,
		intentionalFfaLeaveRef,
	});

	const onNumberBtn = useLatestCallback(handleNumberBtn);
	const onOkBtn = useLatestCallback(handleOkBtn);
	const onCheckBtn = useLatestCallback(handleCheckBtn);
	const onRemainingBtn = useLatestCallback(handleRemainingBtn);
	const onUndoBtn = useLatestCallback(handleUndoBtn);
	const onClearBtn = useLatestCallback(handleClearBtn);
	const onDartSubmit = useLatestCallback(handleDartSubmit);
	const onUndoSingleDart = useLatestCallback(handleUndoSingleDart);

	function renderContent() {
		if (selectedComponent === 'counter') {
			return (
				<View style={styles.counterHost}>
					<Counter
						players={players}
						playerStates={playerStates}
						currentPlayerIndex={currentPlayerIndex}
						currentResult={currentResult}
						resultEdited={resultEdited}
						handleNumberBtn={onNumberBtn}
						handleOkBtn={onOkBtn}
						handleCheckBtn={onCheckBtn}
						handleRemainingBtn={onRemainingBtn}
						handleUndoBtn={onUndoBtn}
						handleClearBtn={onClearBtn}
						scoringMode={scoringMode}
						canInput={counterCanInput}
						showWaitingOverlay={!openerCheckPending}
						submitting={scoringBusy}
						gameClosed={gameClosed}
						oneDeviceSpectator={counterOneDeviceSpectator}
						handleDartSubmit={onDartSubmit}
						handleUndoSingleDart={onUndoSingleDart}
						localVisitRemaining={localVisitRemaining}
						onPressOpponentName={canSwitchMatchOpener ? switchMatchOpener : null}
						matchFormat={matchFormat}
						legVisits={isH2hOnline && N === 2 ? legVisits : null}
					/>
				</View>
			);
		}
		if (selectedComponent === 'stats') {
			const statsCurrentLegNumber = gameClosed
				? null
				: closedLegCount(playerStates) + 1;
			return (
				<Stats
					players={players}
					playerStates={playerStates}
					matchFinished={gameClosed}
					currentLegNumber={statsCurrentLegNumber}
				/>
			);
		}
		if (selectedComponent === 'settings') {
			return (
				<Settings
					scoringMode={scoringMode}
					setScoringMode={setScoringMode}
					soundsEnabled={soundsEnabled}
					setSoundsEnabled={setSoundsEnabled}
					soundVolume={soundVolume}
					setSoundVolume={setSoundVolume}
					loaded={gameSettingsLoaded}
				/>
			);
		}
		return null;
	}

	return (
		<View style={[styles.container, { paddingBottom: Math.max(insets.bottom, scaleSize(8)) }]}>
			<GameScoringModals
				isOpenerModalVisible={isModalVisible}
				players={players}
				playerCount={N}
				onSelectOpener={handleBullWinnerSelection}
				checkoutModalPlayer={checkoutModalPlayer}
				isCheckoutModalVisible={isQFModalVisible}
				onCheckoutDart={handleQFModalBtn}
				scoringBusy={scoringBusy}
				scoringBusyLabel={scoringBusyLabel}
				onLeaveScoring={
					mode === GAME_MODE.TOURNAMENT && !gameClosed
						? () => navigation.goBack()
						: undefined
				}
				bullOffRequired={bullOffRequired}
				canResolveBullOff={canResolveBullOff}
				onSelectBullOffWinner={handleBullOffWinner}
				onUndoLastVisit={handleBullOffUndo}
				lossThresholdNotice={lossThresholdNotice}
				onDismissLossThreshold={dismissLossThresholdNotice}
				bullFirstThrowerIndex={legOpenerIndexRef.current}
			/>

			<GameFinishedModal {...finishedModalProps} />

			{!(isModalVisible || openerCheckPending) ? (
				<>
			<View style={styles.navigationContainer}>
				<Pressable
					style={
						selectedComponent === 'counter'
							? [styles.navigationBtn, styles.selectedNavigationBtn]
							: [styles.navigationBtn]
					}
					onPress={() => setSelectedComponent('counter')}
				>
					<Text
						style={[
							styles.navigationBtnText,
							selectedComponent === 'counter' && styles.selectedNavigationBtnText,
						]}
					>
						Wynik
					</Text>
				</Pressable>
				<Pressable
					style={
						selectedComponent === 'stats'
							? [styles.navigationBtn, styles.selectedNavigationBtn]
							: [styles.navigationBtn]
					}
					onPress={() => setSelectedComponent('stats')}
				>
					<Text
						style={[
							styles.navigationBtnText,
							selectedComponent === 'stats' && styles.selectedNavigationBtnText,
						]}
					>
						Statystyki
					</Text>
				</Pressable>
				<Pressable
					style={
						selectedComponent === 'settings'
							? [styles.navigationBtn, styles.selectedNavigationBtn]
							: [styles.navigationBtn]
					}
					onPress={() => setSelectedComponent('settings')}
				>
					<Text
						style={[
							styles.navigationBtnText,
							selectedComponent === 'settings' && styles.selectedNavigationBtnText,
						]}
					>
						Ustawienia
					</Text>
				</Pressable>
			</View>

			{(showSelfOfflineBanner || syncPending) && (
				<View style={styles.presenceBanner}>
					<Text style={styles.presenceBannerText}>
						{showSelfOfflineBanner
							? 'Brak połączenia — wynik wyślemy po powrocie.'
							: 'Oczekuje na sieć — wynik zostanie wysłany automatycznie.'}
					</Text>
				</View>
			)}
			{presenceBannerMessages.length > 0 && (
				<View style={styles.presenceBanner}>
					{presenceBannerMessages.map((message) => (
						<Text key={message} style={styles.presenceBannerText}>
							{message}
						</Text>
					))}
				</View>
			)}

			{renderContent()}
				</>
			) : null}
		</View>
	);
};

export default X01GameScoringScreen;
