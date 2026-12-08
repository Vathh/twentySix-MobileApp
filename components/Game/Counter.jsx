import React, { useState, useEffect, useMemo, useRef } from 'react'
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  View,
  Pressable,
  ScrollView,
} from 'react-native'
import { MaterialCommunityIcons } from '@expo/vector-icons'
import { mainCounterBoost } from '../../theme/uiScaleMath'
import { getUiScale, scaleSize } from '../../theme/uiScale'
import { SCORING_MODES } from '../../hooks/useGameSettings'
import { formatAverage, hasAverage } from '../../helpers/formatAverage'
import { formatDartLabel, sumVisitDartLabels } from '../../helpers/formatDartLabel'
import {
  formatScoringRaceLabel,
  isSingleSetFormat,
  normalizeMatchFormat,
} from '../../helpers/matchFormat/matchFormat'
import {
  legScoreInSetForDisplay,
  matchScoreForDisplay,
  scoreUnitLabel,
} from '../../helpers/matchFormat/matchFormatScoring'
import { colors } from '../../theme/colors'
import { canFinishWithCheck } from '../../helpers/gameScoring/checkoutCheck'
import TickingScore from './TickingScore'
import H2hLegVisitTable from './H2hLegVisitTable'

const PER_DART_ACCENT = colors.perDartAccent;

const counterBoost = mainCounterBoost(
  Math.min(Dimensions.get('window').width, Dimensions.get('window').height),
);

function boostedSize(size, strength = 1) {
  const extra = 1 + (counterBoost - 1) * strength;
  return Math.round(size * extra);
}

/** Nazwy H2H na tablecie: wyraźnie większe niż na telefonie, dużo mniejsze niż licznik. */
const PLAYER_NAME_BOOST_STRENGTH = 0.55;
const playerNameFont = boostedSize(18, PLAYER_NAME_BOOST_STRENGTH);

const counterFont = Math.max(
  56,
  Math.min(
    Math.round(boostedSize(72) * getUiScale()),
    Math.floor(Dimensions.get('window').width / 2 / 2.24),
  ),
);
const stableCounterText = {
  fontSize: counterFont,
  lineHeight: counterFont,
};

/** Z tabelką wizyt (turniej H2H) — nieco mniejszy niż full, ale czytelny. */
const compactCounterFont = Math.max(
  48,
  Math.min(
    Math.round(boostedSize(64) * getUiScale()),
    Math.floor(Dimensions.get('window').width / 2 / 2.5),
  ),
);
const stableCounterTextCompact = {
  fontSize: compactCounterFont,
  lineHeight: compactCounterFont,
};

const throwerMarkerIconSize = scaleSize(56);
const throwerMarkerIconSizeCompact = scaleSize(56);


const Counter = ({
  players,
  playerStates,
  currentPlayerIndex,
  currentResult,
  resultEdited = false,
  handleNumberBtn,
  handleOkBtn,
  handleCheckBtn,
  handleRemainingBtn,
  handleUndoBtn,
  handleClearBtn,
  handleDartSubmit,
  handleUndoSingleDart,
  scoringMode = SCORING_MODES.SUM,
  canInput = true,
  submitting = false,
  gameClosed = false,
  localVisitRemaining = null,
  matchFormat = null,
  /** Tryb jednego urządzenia — widok tylko do odczytu (bez komunikatu o kolejce). */
  oneDeviceSpectator = false,
  /** false = ukryj nakładkę „Czekaj na swoją kolejkę” (np. podczas ładowania openera). */
  showWaitingOverlay = true,
  /** false = tylko pole wyniku + klawiatura (Catch 40 ma własną tabelę remaining). */
  showPlayerScores = true,
  /** Wizyty bieżącego lega H2H 2P — tablica (także pusta) pokazuje tabelę rund. */
  legVisits = null,
  /** Stan startowy H2H: klik nazwy zawodnika, który teraz nie zaczyna. */
  onPressOpponentName = null,
}) => {
  const format = normalizeMatchFormat(matchFormat);
  const unitLabel = scoreUnitLabel(format);
  const raceLabel = formatScoringRaceLabel(format);
  const multiSet = !isSingleSetFormat(format);
  const N = players?.length ?? 0;
  const isOnePlayer = N === 1;
  const isTwoPlayer = N === 2;
  const isPerDart = scoringMode === SCORING_MODES.PER_DART;
  const showLegVisitTable = isTwoPlayer && Array.isArray(legVisits);
  const inputDisabled = !canInput || submitting;
  const checkScore = Number(playerStates?.[currentPlayerIndex]?.score);
  const checkEnabled = !inputDisabled && canFinishWithCheck(checkScore);
  const canPressOpponentName = typeof onPressOpponentName === 'function';
  const throwerSlide = useRef(new Animated.Value(currentPlayerIndex === 1 ? 1 : 0)).current;
  const throwerIndexRef = useRef(currentPlayerIndex);
  const [scoresRowWidth, setScoresRowWidth] = useState(0);
  const multiScrollRef = useRef(null);
  const rowOffsetsRef = useRef({});
  const multiScrollYRef = useRef(0);
  const multiScrollRafRef = useRef(null);

  useEffect(() => {
    if (throwerIndexRef.current === currentPlayerIndex) {
      return undefined;
    }
    throwerIndexRef.current = currentPlayerIndex;
    const animation = Animated.timing(throwerSlide, {
      toValue: currentPlayerIndex === 1 ? 1 : 0,
      duration: 320,
      useNativeDriver: true,
    });
    animation.start();
    return () => animation.stop();
  }, [currentPlayerIndex, throwerSlide]);

  const throwerMarkerTranslateX = useMemo(
    () =>
      throwerSlide.interpolate({
        inputRange: [0, 1],
        outputRange: [0, Math.max(0, scoresRowWidth / 2)],
      }),
    [throwerSlide, scoresRowWidth],
  );

  const smoothScrollMultiListTo = (targetY) => {
    const node = multiScrollRef.current;
    if (!node) return;
    if (multiScrollRafRef.current != null) {
      cancelAnimationFrame(multiScrollRafRef.current);
      multiScrollRafRef.current = null;
    }
    const startY = multiScrollYRef.current;
    const delta = targetY - startY;
    if (Math.abs(delta) < 1) {
      return;
    }
    // Stały, spokojny czas w obie strony (w dół wcześniej wyglądało na strzał).
    const ms = 900;
    const startedAt = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startedAt) / ms);
      const eased = 1 - (1 - t) ** 3;
      const nextY = startY + delta * eased;
      multiScrollYRef.current = nextY;
      node.scrollTo({ y: nextY, animated: false });
      if (t < 1) {
        multiScrollRafRef.current = requestAnimationFrame(step);
      } else {
        multiScrollRafRef.current = null;
      }
    };
    multiScrollRafRef.current = requestAnimationFrame(step);
  };

  useEffect(() => () => {
    if (multiScrollRafRef.current != null) {
      cancelAnimationFrame(multiScrollRafRef.current);
    }
  }, []);

  const renderH2hPlayerBlock = (index, name, dartsThrown, align = 'left') => {
    const canPress = canPressOpponentName && index !== currentPlayerIndex;
    const isThrower = index === currentPlayerIndex;
    const dartsColor = isThrower ? colors.accent : colors.textDim;
    const block = (
      <View style={[styles.playerBlock, align === 'right' && styles.playerBlockRight]}>
        <Text
          style={[
            styles.playerText,
            align === 'right' && styles.playerTextRight,
            isThrower && styles.goldText,
            canPress && styles.playerTextSwitchable,
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit={counterBoost > 1}
          minimumFontScale={0.65}
        >
          {name}
        </Text>
        <View style={[styles.playerDartsRow, align === 'right' && styles.playerDartsRowRight]}>
          <MaterialCommunityIcons
            name="bullseye-arrow"
            size={scaleSize(12)}
            color={dartsColor}
          />
          <Text style={[styles.playerDartsText, isThrower && styles.playerDartsTextActive]}>
            {dartsThrown ?? 0}
          </Text>
        </View>
      </View>
    );
    if (!canPress) {
      return block;
    }
    return (
      <Pressable
        onPress={() => onPressOpponentName(index)}
        accessibilityRole="button"
        accessibilityLabel={`Zmień rozpoczynającego na ${name}`}
      >
        {block}
      </Pressable>
    );
  };
  useEffect(() => {
    if (isTwoPlayer || N < 3) return undefined;
    const y = rowOffsetsRef.current[currentPlayerIndex];
    if (y == null) return undefined;
    const targetY = Math.max(0, y - 8);
    const timer = setTimeout(() => {
      smoothScrollMultiListTo(targetY);
    }, 32);
    return () => {
      clearTimeout(timer);
      if (multiScrollRafRef.current != null) {
        cancelAnimationFrame(multiScrollRafRef.current);
        multiScrollRafRef.current = null;
      }
    };
  }, [currentPlayerIndex, isTwoPlayer, N]);
  const padDisabledStyle = oneDeviceSpectator
    ? { opacity: 0.35 }
    : inputDisabled
      ? { opacity: 0.6 }
      : null;

  const [dartScores, setDartScores] = useState([0, 0, 0]);
  const dartScoresRef = useRef([0, 0, 0]);
  const [dartIndex, setDartIndex] = useState(0);
  const [modifier, setModifier] = useState(null);
  const [currentVisitLabels, setCurrentVisitLabels] = useState([]);

  useEffect(() => {
    if (!isPerDart || !canInput) {
      dartScoresRef.current = [0, 0, 0];
      setDartScores([0, 0, 0]);
      setDartIndex(0);
      setModifier(null);
      setCurrentVisitLabels([]);
      return;
    }

    const st = playerStates[currentPlayerIndex];
    const labels = st?.currentVisitDartLabels ?? [];

    setCurrentVisitLabels([...labels]);
    setDartIndex(Math.min(labels.length, 2));
    if (labels.length === 0) {
      dartScoresRef.current = [0, 0, 0];
      setDartScores([0, 0, 0]);
    } else if (labels.length < dartScoresRef.current.filter((s) => s > 0).length) {
      const next = [0, 0, 0];
      for (let i = 0; i < labels.length; i += 1) {
        next[i] = dartScoresRef.current[i];
      }
      dartScoresRef.current = next;
      setDartScores(next);
    }
    setModifier(null);
  }, [
    currentPlayerIndex,
    isPerDart,
    canInput,
    playerStates[currentPlayerIndex]?.currentVisitDartLabels?.join('|'),
  ]);

  const resetDartPad = () => {
    dartScoresRef.current = [0, 0, 0];
    setDartScores([0, 0, 0]);
    setDartIndex(0);
    setCurrentVisitLabels([]);
    setModifier(null);
  };

  const applyDartValue = async (baseValue) => {
    if (inputDisabled) return;
    const mult = baseValue === 25
      ? (modifier === 'double' ? 2 : 1)
      : (modifier === 'double' ? 2 : modifier === 'triple' ? 3 : 1);
    const points = baseValue * mult;
    /* Na tarczy stalowej max za jedną lotkę to T20 = 60; inne segmenty są ≤ 60. */
    if (points > 60) return;
    const dartLabel = formatDartLabel(baseValue, modifier);
    const nextScores = [...dartScoresRef.current];
    nextScores[dartIndex] = points;
    dartScoresRef.current = nextScores;
    setDartScores(nextScores);
    setModifier(null);
    const nextLabels = [...currentVisitLabels, dartLabel];
    setCurrentVisitLabels(nextLabels);
    const isLastDart = dartIndex >= 2;
    const roundTotal = nextScores[0] + nextScores[1] + nextScores[2];
    const outcome = await Promise.resolve(
      handleDartSubmit?.(points, roundTotal, isLastDart, dartIndex, dartLabel),
    );
    if (outcome === 'continue') {
      // Następny indeks lotki = liczba zapisanych etykiet (0→1→2).
      // Nie używamy setDartIndex(i => i + 1) — useEffect też syncuje z reducera
      // i dawało podwójny increment (po 1. lotce dartIndex=2, wizyta kończyła się po 2.).
      setDartIndex(Math.min(nextLabels.length, 2));
      return;
    }
    resetDartPad();
  };

  const getVisitDartLabels = (playerIndex) => {
    if (!isPerDart) return [];
    const st = playerStates[playerIndex];
    const isActive = playerIndex === currentPlayerIndex;

    // Na swojej turze — tylko bieżąca wizyta; bez fallbacku do poprzedniej
    // (czyści slot od razu po przejściu tury, nie dopiero po 1. rzucie).
    if (isActive && canInput) {
      return currentVisitLabels;
    }

    const inProgress = st?.currentVisitDartLabels ?? [];
    if (inProgress.length) {
      return inProgress;
    }

    return st?.lastVisitDartLabels ?? [];
  };

  const getVisitDartSum = (playerIndex) => {
    const labels = getVisitDartLabels(playerIndex);
    if (!labels.length) return null;
    if (playerIndex === currentPlayerIndex && canInput) {
      const fromScores = dartScores
        .slice(0, labels.length)
        .reduce((sum, points) => sum + points, 0);
      // Lokalny pad ma pierwszeństwo; 0 przy samych missach / sync bez scores → etykiety.
      if (fromScores > 0) return fromScores;
    }
    return sumVisitDartLabels(labels);
  };

  const renderLocalVisitRemainingOverlay = (playerIndex) => {
    if (!isPerDart) return null;
    if (playerIndex !== currentPlayerIndex || !canInput) return null;
    const mainScore = playerStates[playerIndex]?.score ?? 501;
    const displayValue = localVisitRemaining ?? mainScore;

    return (
      <View style={styles.localVisitRemainingOverlay} pointerEvents="none">
        <TickingScore value={displayValue} style={styles.localVisitRemainingText} />
      </View>
    );
  };

  const renderLocalVisitRemaining = (playerIndex, variant = 'twoPlayer') => {
    if (!isPerDart || variant === 'twoPlayer') return null;
    const isActiveSlot = playerIndex === currentPlayerIndex && canInput;
    const mainScore = playerStates[playerIndex]?.score ?? 501;
    const displayValue = localVisitRemaining ?? mainScore;
    return (
      <View style={styles.multiHelperSlot}>
        {isActiveSlot ? (
          <TickingScore value={displayValue} style={styles.localVisitRemainingTextMulti} />
        ) : null}
      </View>
    );
  };

  const lastCompletedVisitScore = (playerIndex) => {
    const scores = playerStates[playerIndex]?.currentLegScores;
    if (!Array.isArray(scores) || scores.length === 0) {
      return null;
    }
    return scores[scores.length - 1];
  };

  const renderVisitDartsUnderScore = (playerIndex, { alignRight = false, overlay = false } = {}) => {
    if (isPerDart) {
      const labels = getVisitDartLabels(playerIndex);
      if (!labels.length) {
        return overlay ? null : <View style={styles.visitDartsUnderScoreSpacer} />;
      }
      const visitSum = getVisitDartSum(playerIndex);
      return (
        <View
          style={[
            overlay ? styles.visitDartsUnderScoreOverlay : styles.visitDartsUnderScore,
            !overlay && alignRight && styles.visitDartsUnderScoreRight,
          ]}
        >
          <Text
            style={[
              styles.visitDartsAccentText,
              alignRight && styles.visitDartsAccentTextRight,
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {labels.join(' · ')}
          </Text>
          {visitSum != null ? (
            <Text
              style={[
                styles.visitDartsSumText,
                alignRight && styles.visitDartsAccentTextRight,
              ]}
              numberOfLines={1}
            >
              {String(visitSum)}
            </Text>
          ) : null}
        </View>
      );
    }

    if (showLegVisitTable) {
      return null;
    }

    const lastScore = lastCompletedVisitScore(playerIndex);
    if (lastScore == null) {
      return overlay ? null : <View style={styles.visitDartsUnderScoreSpacer} />;
    }
    return (
      <View
        style={[
          overlay ? styles.visitDartsUnderScoreOverlay : styles.visitDartsUnderScore,
          !overlay && alignRight && styles.visitDartsUnderScoreRight,
        ]}
      >
        <Text
          style={[
            styles.visitDartsSumText,
            alignRight && styles.visitDartsAccentTextRight,
          ]}
          numberOfLines={1}
        >
          {String(lastScore)}
        </Text>
      </View>
    );
  };

  const renderVisitDartsColumn = (playerIndex) => {
    if (isPerDart) {
      const labels = getVisitDartLabels(playerIndex);
      const visitSum = getVisitDartSum(playerIndex);
      return (
        <View style={styles.visitDartsColumn}>
          {labels.length === 0 ? (
            <View style={styles.visitDartsColumnSpacer} />
          ) : (
            <>
              {labels.map((label, idx) => (
                <Text key={`${playerIndex}-${idx}-${label}`} style={styles.visitDartsColumnText}>
                  {label}
                </Text>
              ))}
              {visitSum != null ? (
                <Text style={styles.visitDartsColumnSumText}>{String(visitSum)}</Text>
              ) : null}
            </>
          )}
        </View>
      );
    }

    const lastScore = lastCompletedVisitScore(playerIndex);
    return (
      <View style={styles.visitDartsColumn}>
        {lastScore == null ? (
          <View style={styles.visitDartsColumnSpacer} />
        ) : (
          <Text style={styles.visitDartsColumnText}>{String(lastScore)}</Text>
        )}
      </View>
    );
  };

  const renderDartNumBtn = (n) => (
    <Pressable
      key={n}
      style={({ pressed }) => [styles.dartNumBtn, pressed && styles.padKeyPressed]}
      onPress={() => applyDartValue(n)}
    >
      <Text style={styles.dartNumText}>{n}</Text>
    </Pressable>
  );

  const padFillsBottom = showLegVisitTable;

  const dartPad = (
    <View
      style={[styles.dartPad, padFillsBottom && styles.dartPadFill, padDisabledStyle]}
      pointerEvents={inputDisabled ? 'none' : 'auto'}
    >
      <View style={styles.dartModRow}>
        <View style={styles.dartModLeft}>
          <Pressable
            style={({ pressed }) => [
              styles.dartModBtn,
              modifier === 'double' && styles.dartModBtnActive,
              pressed && styles.padKeyPressed,
            ]}
            onPress={() => setModifier((m) => (m === 'double' ? null : 'double'))}
          >
            <Text style={[styles.dartModText, modifier === 'double' && styles.dartModTextActive]}>D</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.dartModBtn,
              modifier === 'triple' && styles.dartModBtnActive,
              pressed && styles.padKeyPressed,
            ]}
            onPress={() => setModifier((m) => (m === 'triple' ? null : 'triple'))}
          >
            <Text style={[styles.dartModText, modifier === 'triple' && styles.dartModTextActive]}>T</Text>
          </Pressable>
        </View>
        <View style={styles.dartBullCenter}>
          <View style={styles.dartZeroBullRow}>
            <Pressable
              style={({ pressed }) => [styles.dartZeroBtn, pressed && styles.padKeyPressed]}
              onPress={() => applyDartValue(0)}
            >
              <Text style={styles.dartZeroText}>0</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.dartBullBtn,
                modifier === 'triple' && styles.dartBullBtnDisabled,
                pressed && modifier !== 'triple' && styles.padKeyPressed,
              ]}
              onPress={modifier === 'triple' ? undefined : () => applyDartValue(25)}
              disabled={modifier === 'triple'}
            >
              <Text style={[styles.dartBullText, modifier === 'triple' && styles.dartBullTextDisabled]}>25</Text>
            </Pressable>
          </View>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.dartUndoBtn,
            inputDisabled && styles.dartUndoBtnDisabled,
            pressed && !inputDisabled && styles.padKeyPressed,
          ]}
          onPress={handleUndoSingleDart}
          disabled={inputDisabled}
        >
          <Text style={styles.dartUndoText}>Cofnij</Text>
        </Pressable>
      </View>
      <View style={[styles.dartNumbersRow, padFillsBottom && styles.dartNumbersRowFill]}>
        {[20, 19, 18, 17, 16].map(renderDartNumBtn)}
      </View>
      <View style={[styles.dartNumbersRow, padFillsBottom && styles.dartNumbersRowFill]}>
        {[15, 14, 13, 12, 11].map(renderDartNumBtn)}
      </View>
      <View style={[styles.dartNumbersRow, padFillsBottom && styles.dartNumbersRowFill]}>
        {[10, 9, 8, 7, 6].map(renderDartNumBtn)}
      </View>
      <View style={[styles.dartNumbersRow, padFillsBottom && styles.dartNumbersRowFill]}>
        {[5, 4, 3, 2, 1].map(renderDartNumBtn)}
      </View>
    </View>
  );

  const renderNumBtn = (n, opts = {}) => (
    <Pressable
      key={String(n)}
      style={({ pressed }) => [
        styles.countNumber,
        padFillsBottom && styles.countNumberFill,
        opts.accent && styles.countNumberAccent,
        opts.muted && styles.countNumberMuted,
        pressed && styles.padKeyPressed,
      ]}
      onPress={opts.onPress}
    >
      <Text
        style={[
          styles.countNumberText,
          opts.accent && styles.countNumberTextAccent,
          opts.muted && styles.countNumberTextMuted,
        ]}
      >
        {n}
      </Text>
    </Pressable>
  );

  const numPad = (
    <View
      style={[styles.countContainer, padFillsBottom && styles.countContainerFill, padDisabledStyle]}
      pointerEvents={inputDisabled ? 'none' : 'auto'}
    >
      <View style={[styles.countRow, padFillsBottom && styles.countRowFill]}>
        {[1, 2, 3].map((n) => renderNumBtn(n, { onPress: () => handleNumberBtn(String(n)) }))}
      </View>
      <View style={[styles.countRow, padFillsBottom && styles.countRowFill]}>
        {[4, 5, 6].map((n) => renderNumBtn(n, { onPress: () => handleNumberBtn(String(n)) }))}
      </View>
      <View style={[styles.countRow, padFillsBottom && styles.countRowFill]}>
        {[7, 8, 9].map((n) => renderNumBtn(n, { onPress: () => handleNumberBtn(String(n)) }))}
      </View>
      <View style={[styles.countRow, padFillsBottom && styles.countRowFill]}>
        {renderNumBtn('C', { muted: true, onPress: () => handleClearBtn?.() })}
        {renderNumBtn('0', { onPress: () => handleNumberBtn('0') })}
        {renderNumBtn('OK', { accent: true, onPress: () => handleOkBtn?.() })}
      </View>
    </View>
  );

  const scoreHasValue = resultEdited || currentResult > 0;
  const scoreDisplayText = scoreHasValue ? String(currentResult) : 'Wprowadź wynik';
  const scoreSection = (
    <View style={styles.scoreContainer}>
      <View style={styles.score}>
        <Text
          style={[styles.scoreText, !scoreHasValue && styles.scoreTextPlaceholder]}
          numberOfLines={1}
        >
          {scoreDisplayText}
        </Text>
      </View>
      <View style={styles.actionButtonsRow}>
        <Pressable
          style={({ pressed }) => [
            styles.checkBtn,
            !checkEnabled && styles.checkBtnDisabled,
            pressed && checkEnabled && styles.padKeyPressed,
          ]}
          onPress={() => handleCheckBtn?.()}
          disabled={!checkEnabled}
          accessibilityRole="button"
          accessibilityLabel="Check"
        >
          <Text style={styles.checkBtnText} numberOfLines={1}>Check</Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.remainingBtn, pressed && styles.padKeyPressed]}
          onPress={() => handleRemainingBtn?.()}
          accessibilityRole="button"
          accessibilityLabel="Left — wpisz ile pozostało na liczniku"
        >
          <Text style={styles.remainingText} numberOfLines={1}>
            Left
          </Text>
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.undoBtn, pressed && styles.padKeyPressed]}
          onPress={handleUndoBtn}
        >
          <Text style={styles.undoText} numberOfLines={1}>Cofnij</Text>
        </Pressable>
      </View>
    </View>
  );

  const renderWaitingOverlay = (variant = 'twoPlayer') => {
    if (gameClosed) {
      return (
        <View
          style={
            variant === 'multi'
              ? styles.waitingOverlayMulti
              : styles.waitingOverlay
          }
          pointerEvents="none"
        >
          <Text style={[styles.waitingText, styles.matchFinishedText]}>
            Mecz został zakończony
          </Text>
        </View>
      );
    }
    if (!showWaitingOverlay || !inputDisabled || oneDeviceSpectator || submitting) {
      return null;
    }
    return (
      <View
        style={
          variant === 'multi'
            ? styles.waitingOverlayMulti
            : styles.waitingOverlay
        }
        pointerEvents="none"
      >
        <Text style={styles.waitingText}>Czekaj na swoją kolejkę</Text>
      </View>
    );
  };

  if (!showPlayerScores) {
    return (
      <View style={[styles.container, styles.padOnlyContainer]}>
        {renderWaitingOverlay()}
        {!isPerDart && scoreSection}
        {isPerDart ? dartPad : numPad}
      </View>
    );
  }

  if (isOnePlayer) {
    const p0 = players[0];
    const s0 = playerStates[0];
    const setScore0 = matchScoreForDisplay(s0, format);
    const currentSetNumber = multiSet ? setScore0 + 1 : 1;
    return (
      <View style={styles.container}>
        <View style={styles.resultContainer}>
          <View style={styles.player1Container}>
            {renderH2hPlayerBlock(0, p0?.name ?? 'Gracz', s0?.dartsThrown ?? 0, 'left')}
          </View>
          <View style={styles.legsContainer}>
            {multiSet ? (
              <View style={styles.legsCenterColumn}>
                <Text style={styles.legsRaceLabel}>{raceLabel}</Text>
                <Text style={styles.legsSetLabel}>SET {currentSetNumber}</Text>
                <Text style={styles.legsInSetScore}>
                  {legScoreInSetForDisplay(s0)} {unitLabel}
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.legsResultText}>{setScore0}</Text>
                <View style={styles.legsCenterColumn}>
                  <Text style={styles.legsRaceLabel}>{raceLabel}</Text>
                  <Text style={styles.legsText}>{unitLabel}</Text>
                </View>
              </>
            )}
          </View>
        </View>

        <View style={styles.countersContainer}>
          <View style={styles.countersScoresRow}>
            <View style={styles.counterContainer}>
              <View style={styles.throwerMarkerWrap}>
                <MaterialCommunityIcons
                  name="chevron-down"
                  size={scaleSize(56)}
                  color={colors.accent}
                  style={styles.throwerMarkerIcon}
                />
              </View>
              <View style={[styles.counterScoreStack, isPerDart && styles.counterScoreStackOverlayRoot]}>
                {renderLocalVisitRemainingOverlay(0)}
                <TickingScore
                  value={s0?.score ?? 501}
                  style={[styles.counterText, styles.counterTextNoFlex, stableCounterText]}
                  numberOfLines={1}
                />
                {renderVisitDartsUnderScore(0, { overlay: isPerDart })}
              </View>
            </View>
          </View>
          <View style={styles.averagesRow}>
            <View style={styles.averagesContainer}>
              <Text style={styles.averageText}>
                ms: {hasAverage(s0?.matchAverage) ? formatAverage(s0.matchAverage) : '-'}
              </Text>
              <Text style={styles.averageText}>
                ls: {(s0?.dartsThrown > 0 || hasAverage(s0?.currentLegAverage)) ? formatAverage(s0.currentLegAverage) : '-'}
              </Text>
            </View>
          </View>
          {renderWaitingOverlay()}
        </View>

        {!isPerDart && scoreSection}
        {isPerDart ? dartPad : numPad}
      </View>
    );
  }

  if (isTwoPlayer && N >= 2) {
    const p0 = players[0];
    const p1 = players[1];
    const s0 = playerStates[0];
    const s1 = playerStates[1];
    const setScore0 = matchScoreForDisplay(s0, format);
    const setScore1 = matchScoreForDisplay(s1, format);
    const currentSetNumber = multiSet ? setScore0 + setScore1 + 1 : 1;
    return (
      <View style={styles.container}>
        <View style={styles.resultContainer}>
          <View style={styles.player1Container}>
            {renderH2hPlayerBlock(0, p0?.name ?? 'Gracz', s0?.dartsThrown ?? 0, 'left')}
          </View>
          <View style={styles.legsContainer}>
            <Text style={styles.legsResultText}>{setScore0}</Text>
            <View style={styles.legsCenterColumn}>
              <Text style={styles.legsRaceLabel}>{raceLabel}</Text>
              {multiSet ? (
                <>
                  <Text style={styles.legsSetLabel}>SET {currentSetNumber}</Text>
                  <Text style={styles.legsInSetScore}>
                    {legScoreInSetForDisplay(s0)}:{legScoreInSetForDisplay(s1)}
                  </Text>
                </>
              ) : (
                <Text style={styles.legsText}>{unitLabel}</Text>
              )}
            </View>
            <Text style={styles.legsResultText}>{setScore1}</Text>
          </View>
          <View style={styles.player2Container}>
            {renderH2hPlayerBlock(1, p1?.name ?? 'Gracz', s1?.dartsThrown ?? 0, 'right')}
          </View>
        </View>
        {canPressOpponentName ? (
          <Text style={styles.switchOpenerHint}>
            Kliknij nazwę drugiego zawodnika, aby zmienić rozpoczynającego.
          </Text>
        ) : null}

        <View style={[styles.countersContainer, showLegVisitTable && styles.countersContainerCompact]}>
          <View
            style={[styles.countersScoresRow, showLegVisitTable && styles.countersScoresRowCompact]}
            onLayout={(e) => {
              const nextWidth = e.nativeEvent.layout.width;
              if (nextWidth > 0 && nextWidth !== scoresRowWidth) {
                setScoresRowWidth(nextWidth);
              }
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                styles.throwerMarkerFloating,
                showLegVisitTable && styles.throwerMarkerFloatingCompact,
                {
                  width: scoresRowWidth > 0 ? scoresRowWidth / 2 : '50%',
                  transform: [{ translateX: throwerMarkerTranslateX }],
                },
              ]}
            >
              <MaterialCommunityIcons
                name="chevron-down"
                size={showLegVisitTable ? throwerMarkerIconSizeCompact : throwerMarkerIconSize}
                color={colors.accent}
                style={[
                  styles.throwerMarkerIcon,
                  showLegVisitTable && styles.throwerMarkerIconCompact,
                ]}
              />
            </Animated.View>
            <View style={[styles.counterContainer, styles.counterContainerWithBorder]}>
              <View
                style={[
                  styles.throwerMarkerRail,
                  showLegVisitTable && styles.throwerMarkerRailCompact,
                ]}
              />
              <View style={[
                styles.counterScoreStack,
                showLegVisitTable && styles.counterScoreStackCompact,
                isPerDart && styles.counterScoreStackOverlayRoot,
              ]}>
                {renderLocalVisitRemainingOverlay(0)}
                <TickingScore
                  value={s0?.score ?? 501}
                  style={[
                    styles.counterText,
                    styles.counterTextNoFlex,
                    showLegVisitTable ? stableCounterTextCompact : stableCounterText,
                  ]}
                  numberOfLines={1}
                />
                {renderVisitDartsUnderScore(0, { overlay: isPerDart })}
              </View>
            </View>
            <View style={styles.counterContainer}>
              <View
                style={[
                  styles.throwerMarkerRail,
                  showLegVisitTable && styles.throwerMarkerRailCompact,
                ]}
              />
              <View style={[
                styles.counterScoreStack,
                showLegVisitTable && styles.counterScoreStackCompact,
                isPerDart && styles.counterScoreStackOverlayRoot,
              ]}>
                {renderLocalVisitRemainingOverlay(1)}
                <TickingScore
                  value={s1?.score ?? 501}
                  style={[
                    styles.counterText,
                    styles.counterTextNoFlex,
                    showLegVisitTable ? stableCounterTextCompact : stableCounterText,
                  ]}
                  numberOfLines={1}
                />
                {renderVisitDartsUnderScore(1, { alignRight: true, overlay: isPerDart })}
              </View>
            </View>
          </View>
          {showLegVisitTable ? (
            <H2hLegVisitTable
              visits={legVisits}
              leftPlayerId={p0?.playerId ?? p0?.id}
              rightPlayerId={p1?.playerId ?? p1?.id}
              dense
            />
          ) : null}
          <View style={styles.averagesRow}>
            <View style={[styles.averagesContainer, styles.counterContainerWithBorder]}>
              <Text style={styles.averageText}>
                ms: {hasAverage(s0?.matchAverage) ? formatAverage(s0.matchAverage) : '-'}
              </Text>
              <Text style={styles.averageText}>
                ls: {(s0?.dartsThrown > 0 || hasAverage(s0?.currentLegAverage)) ? formatAverage(s0.currentLegAverage) : '-'}
              </Text>
            </View>
            <View style={styles.averagesContainer}>
              <Text style={styles.averageText}>
                ms: {hasAverage(s1?.matchAverage) ? formatAverage(s1.matchAverage) : '-'}
              </Text>
              <Text style={styles.averageText}>
                ls: {(s1?.dartsThrown > 0 || hasAverage(s1?.currentLegAverage)) ? formatAverage(s1.currentLegAverage) : '-'}
              </Text>
            </View>
          </View>
          {renderWaitingOverlay()}
        </View>

        {!isPerDart && scoreSection}
        {isPerDart ? dartPad : numPad}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.multiRaceLabel}>{raceLabel}</Text>
      <View style={styles.multiListWrapper}>
        <ScrollView
          ref={multiScrollRef}
          style={styles.multiList}
          contentContainerStyle={styles.multiListContent}
          onScroll={(e) => {
            multiScrollYRef.current = e.nativeEvent.contentOffset.y;
          }}
          scrollEventThrottle={16}
        >
          {players.map((p, i) => {
            const st = playerStates[i];
            return (
            <View
              key={i}
              style={[styles.multiRow, i === currentPlayerIndex && styles.multiRowActive]}
              onLayout={(e) => {
                rowOffsetsRef.current[i] = e.nativeEvent.layout.y;
              }}
            >
              <View style={styles.multiRowLeft}>
                <Text style={styles.multiPlayerName} numberOfLines={1}>{p?.name ?? 'Gracz'}</Text>
                <View style={styles.playerDartsRow}>
                  <MaterialCommunityIcons
                    name="bullseye-arrow"
                    size={scaleSize(12)}
                    color={i === currentPlayerIndex ? colors.accent : colors.textDim}
                  />
                  <Text
                    style={[
                      styles.playerDartsText,
                      i === currentPlayerIndex && styles.playerDartsTextActive,
                    ]}
                  >
                    {st?.dartsThrown ?? 0}
                  </Text>
                </View>
              </View>
              <View style={styles.multiLegsBadge}>
                <Text style={styles.multiLegsBadgeText}>
                  {matchScoreForDisplay(st, format)}
                </Text>
              </View>
              <View style={styles.multiRowCenter}>
                {renderLocalVisitRemaining(i, 'multi')}
                <TickingScore
                  value={st?.score ?? 501}
                  style={styles.multiScore}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                />
                {(() => {
                  const lastScore = lastCompletedVisitScore(i);
                  if (lastScore == null) {
                    return <View style={styles.multiLastVisitSpacer} />;
                  }
                  return (
                    <Text style={styles.multiLastVisit} numberOfLines={1}>
                      {String(lastScore)}
                    </Text>
                  );
                })()}
              </View>
              <View style={styles.multiRowRight}>
                <Text style={styles.multiAvg}>ms: {hasAverage(st?.matchAverage) ? formatAverage(st.matchAverage) : '-'}</Text>
                <Text style={styles.multiAvg}>ls: {(st?.dartsThrown > 0 || hasAverage(st?.currentLegAverage)) ? formatAverage(st.currentLegAverage) : '-'}</Text>
              </View>
            </View>
            );
          })}
        </ScrollView>
        {renderWaitingOverlay('multi')}
      </View>
      {!isPerDart && scoreSection}
      {isPerDart ? dartPad : numPad}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  padOnlyContainer: {
    justifyContent: 'flex-end',
  },
  resultContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: scaleSize(12),
    paddingBottom: scaleSize(12),
    paddingHorizontal: scaleSize(10),
    marginHorizontal: scaleSize(10),
    marginTop: scaleSize(4),
    borderRadius: scaleSize(14),
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    gap: scaleSize(10),
  },
  player1Container: {
    flex: 1,
    minWidth: 0,
    paddingRight: scaleSize(4),
  },
  player2Container: {
    flex: 1,
    minWidth: 0,
    paddingLeft: scaleSize(4),
    alignItems: 'flex-end',
  },
  playerBlock: {
    minWidth: 0,
    width: '100%',
    gap: scaleSize(3),
  },
  playerBlockRight: {
    alignItems: 'flex-end',
  },
  playerText: {
    fontSize: playerNameFont,
    fontWeight: '700',
    ...(counterBoost > 1 ? { lineHeight: Math.round(playerNameFont * 1.2) } : {}),
    color: colors.textDim,
  },
  playerTextRight: {
    textAlign: 'right',
    width: '100%',
  },
  playerTextSwitchable: {
    color: colors.accent,
    textDecorationLine: 'underline',
  },
  playerDartsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scaleSize(4),
  },
  playerDartsRowRight: {
    justifyContent: 'flex-end',
  },
  playerDartsText: {
    fontSize: scaleSize(12),
    fontWeight: '700',
    color: colors.textDim,
    fontVariant: ['tabular-nums'],
  },
  playerDartsTextActive: {
    color: colors.accent,
  },
  switchOpenerHint: {
    textAlign: 'center',
    color: colors.textFaint,
    fontSize: 12,
    paddingBottom: 6,
    paddingHorizontal: 12,
  },
  visitDartsUnderScore: {
    width: '100%',
    paddingHorizontal: 6,
    marginTop: 4,
    minHeight: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  visitDartsUnderScoreOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    zIndex: 1,
  },
  visitDartsUnderScoreRight: {
    alignItems: 'center',
  },
  visitDartsUnderScoreSpacer: {
    minHeight: 40,
    marginTop: 4,
  },
  visitDartsAccentText: {
    fontSize: scaleSize(17),
    color: PER_DART_ACCENT,
    fontWeight: '600',
    textAlign: 'center',
    opacity: 0.92,
  },
  visitDartsSumText: {
    marginTop: 2,
    fontSize: scaleSize(24),
    lineHeight: scaleSize(28),
    color: PER_DART_ACCENT,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  visitDartsAccentTextRight: {
    textAlign: 'center',
  },
  visitDartsColumn: {
    flex: 0.55,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    minHeight: 72,
  },
  visitDartsColumnSpacer: {
    minHeight: 14,
  },
  visitDartsColumnText: {
    fontSize: 14,
    lineHeight: 18,
    color: PER_DART_ACCENT,
    fontWeight: '600',
    textAlign: 'center',
    opacity: 0.92,
  },
  visitDartsColumnSumText: {
    marginTop: 4,
    fontSize: 16,
    lineHeight: 20,
    color: PER_DART_ACCENT,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  legsContainer: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scaleSize(6),
    gap: scaleSize(6),
  },
  legsCenterColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: scaleSize(4),
    minWidth: scaleSize(64),
  },
  legsText: {
    fontSize: scaleSize(14),
    fontWeight: '600',
    color: colors.textDim,
    textTransform: 'lowercase',
  },
  legsRaceLabel: {
    fontSize: scaleSize(10),
    fontWeight: '800',
    letterSpacing: 1.0,
    color: colors.accent,
    textAlign: 'center',
    marginBottom: 2,
  },
  legsSetLabel: {
    fontSize: scaleSize(13),
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.accent,
  },
  multiRaceLabel: {
    textAlign: 'center',
    fontSize: scaleSize(11),
    fontWeight: '800',
    letterSpacing: 1.2,
    color: colors.accent,
    paddingTop: scaleSize(6),
    paddingBottom: scaleSize(2),
  },
  legsInSetScore: {
    marginTop: 2,
    fontSize: scaleSize(28),
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  legsSubText: {
    marginTop: 2,
    fontSize: scaleSize(12),
    color: colors.textFaint,
  },
  legsResultText: {
    fontSize: scaleSize(34),
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.5,
    minWidth: scaleSize(28),
    textAlign: 'center',
  },
  countersContainer: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'column',
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  /** Z tabelką wizyt — więcej miejsca na licznik niż na numpad. */
  countersContainerCompact: {
    flex: 1.15,
    flexGrow: 1.15,
    flexShrink: 1,
    minHeight: 0,
  },
  countersScoresRow: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    width: '100%',
    minHeight: 0,
    position: 'relative',
    overflow: 'visible',
  },
  countersScoresRowCompact: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 0,
  },
  averagesRow: {
    flexDirection: 'row',
    width: '100%',
    flexShrink: 0,
  },
  counterContainer: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    alignItems: 'stretch',
    overflow: 'hidden',
    backgroundColor: colors.bg,
  },
  throwerMarkerWrap: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: scaleSize(34),
    marginBottom: scaleSize(-16),
    zIndex: 2,
  },
  throwerMarkerFloating: {
    position: 'absolute',
    top: scaleSize(2),
    left: 0,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: scaleSize(34),
    zIndex: 3,
  },
  throwerMarkerFloatingCompact: {
    top: 0,
    height: scaleSize(44),
  },
  throwerMarkerRail: {
    height: scaleSize(22),
  },
  throwerMarkerRailCompact: {
    height: scaleSize(40),
  },
  throwerMarkerIcon: {
    marginBottom: scaleSize(-14),
  },
  throwerMarkerIconCompact: {
    marginBottom: scaleSize(-8),
  },
  counterScoreStack: {
    flex: 1,
    alignSelf: 'stretch',
    minWidth: 0,
    minHeight: 0,
    justifyContent: 'center',
    alignItems: 'stretch',
  },
  counterScoreStackCompact: {
    flex: 1,
    minHeight: 0,
    justifyContent: 'center',
    paddingTop: scaleSize(2),
    paddingBottom: scaleSize(2),
  },
  counterScoreStackOverlayRoot: {
    position: 'relative',
    overflow: 'visible',
  },
  localVisitRemainingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: '50%',
    marginBottom: Math.max(54, Math.round(boostedSize(84) * 0.55)),
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  localVisitRemainingText: {
    fontSize: scaleSize(26),
    lineHeight: scaleSize(30),
    color: PER_DART_ACCENT,
    fontWeight: '700',
    letterSpacing: 0.4,
    textAlign: 'center',
    opacity: 0.92,
  },
  localVisitRemainingTextMulti: {
    fontSize: scaleSize(20),
    lineHeight: scaleSize(24),
    color: PER_DART_ACCENT,
    fontWeight: '700',
    letterSpacing: 0.3,
    opacity: 0.92,
  },
  counterTextNoFlex: {
    flex: 0,
    alignSelf: 'stretch',
    textAlign: 'center',
  },
  counterContainerWithBorder: {
    borderRightWidth: 1,
    borderColor: colors.borderSoft,
  },
  counterText: {
    fontSize: boostedSize(72),
    lineHeight: boostedSize(72),
    includeFontPadding: false,
    flex: 0,
    textAlignVertical: 'center',
    fontWeight: '800',
    letterSpacing: -1,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  goldText: {
    color: colors.accent,
    fontWeight: '800',
  },
  averagesContainer: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bgElevated,
    borderTopWidth: 1,
    borderTopColor: colors.borderSoft,
  },
  averageText: {
    paddingLeft: 8,
    paddingRight: 8,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginHorizontal: 10,
    marginBottom: 8,
    padding: 8,
    borderRadius: 14,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  score: {
    flex: 1.45,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: scaleSize(8),
    minWidth: 0,
    // Stała wysokość = brak skoku placeholder↔cyfry; scaleSize rośnie na tablecie.
    height: scaleSize(52),
    borderRadius: scaleSize(10),
    backgroundColor: colors.bgDeep,
  },
  scoreText: {
    fontSize: scaleSize(22),
    lineHeight: scaleSize(26),
    color: colors.textSecondary,
    fontWeight: '700',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  scoreTextPlaceholder: {
    fontSize: scaleSize(13),
    lineHeight: scaleSize(26),
    fontWeight: '600',
    letterSpacing: 0.15,
    color: colors.textDim,
  },
  actionButtonsRow: {
    flex: 1.75,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  remainingBtn: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    backgroundColor: colors.bgDeep,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
  },
  remainingText: {
    fontSize: scaleSize(14),
    fontWeight: '700',
    color: colors.textSecondary,
  },
  undoBtn: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    backgroundColor: colors.bgDeep,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
  },
  undoText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
  },
  checkBtn: {
    flexGrow: 0,
    flexShrink: 0,
    paddingHorizontal: 10,
    backgroundColor: colors.successMuted,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.success,
    borderRadius: 10,
  },
  checkBtnDisabled: {
    opacity: 0.4,
  },
  checkBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.successBright,
  },
  waitingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 58,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  waitingOverlayMulti: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 16,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 2,
  },
  waitingText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSecondary,
    textAlign: 'center',
    backgroundColor: colors.scrimHeavy,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderMuted,
  },
  matchFinishedText: {
    color: colors.successSoftText,
    backgroundColor: colors.successSoftBg,
    borderColor: 'rgba(34,197,94,0.35)',
  },
  countContainer: {
    width: '100%',
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 6,
  },
  countContainerFill: {
    flex: 0.85,
    flexGrow: 0.85,
    flexShrink: 1,
    minHeight: 0,
  },
  countRow: {
    flexDirection: 'row',
    gap: 6,
  },
  countRowFill: {
    flex: 1,
    minHeight: 0,
  },
  countNumber: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 54,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  countNumberFill: {
    minHeight: 44,
    paddingVertical: 8,
  },
  countNumberAccent: {
    backgroundColor: colors.accentMuted,
    borderColor: colors.accentBorder,
  },
  countNumberMuted: {
    backgroundColor: colors.bgDeep,
  },
  countNumberText: {
    fontSize: 24,
    fontWeight: '800',
    color: colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  countNumberTextAccent: {
    color: colors.accent,
  },
  countNumberTextMuted: {
    color: colors.textDim,
  },
  padKeyPressed: {
    opacity: 0.72,
  },
  multiListWrapper: {
    flex: 1,
    position: 'relative',
  },
  multiList: {
    flex: 1,
    paddingTop: 8,
  },
  multiListContent: {
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  multiHelperSlot: {
    height: scaleSize(24),
    marginBottom: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: colors.bgElevated,
    marginBottom: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  multiRowActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentMuted,
  },
  multiRowLeft: {
    flex: 1.15,
    minWidth: 0,
    paddingRight: scaleSize(6),
  },
  multiLegsBadge: {
    minWidth: scaleSize(36),
    paddingHorizontal: scaleSize(10),
    paddingVertical: scaleSize(8),
    marginRight: scaleSize(8),
    borderRadius: scaleSize(10),
    backgroundColor: colors.accentMuted,
    borderWidth: 1,
    borderColor: colors.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  multiLegsBadgeText: {
    color: colors.accent,
    fontSize: scaleSize(20),
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0.3,
  },
  multiRowCenter: {
    flex: 1,
    alignItems: 'center',
  },
  multiRowRight: {
    flex: 0.85,
    alignItems: 'flex-end',
  },
  multiPlayerName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  multiScore: {
    fontSize: boostedSize(36, 0.7),
    color: colors.text,
    fontWeight: '800',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  multiLastVisit: {
    marginTop: 2,
    color: colors.accent,
    fontSize: scaleSize(18),
    fontWeight: '800',
    minHeight: scaleSize(22),
    fontVariant: ['tabular-nums'],
  },
  multiLastVisitSpacer: {
    marginTop: 2,
    minHeight: 18,
  },
  multiAvg: {
    color: colors.textFaint,
    fontSize: 12,
    fontWeight: '600',
  },
  dartPad: {
    width: '100%',
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  dartPadFill: {
    flex: 0.85,
    flexGrow: 0.85,
    flexShrink: 1,
    minHeight: 0,
  },
  dartModRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  dartModLeft: {
    flexDirection: 'row',
    gap: 8,
  },
  dartBullCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dartZeroBullRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dartZeroBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
    minWidth: 52,
  },
  dartZeroText: {
    color: colors.textSecondary,
    fontSize: 18,
    fontWeight: '800',
  },
  dartModBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
  },
  dartModBtnActive: {
    borderColor: colors.accentBorder,
    backgroundColor: colors.accentSoftStrong,
  },
  dartModText: {
    color: colors.textSecondary,
    fontSize: 18,
    fontWeight: '800',
  },
  dartModTextActive: {
    color: colors.accent,
  },
  dartUndoBtn: {
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.bgDeep,
  },
  dartUndoBtnDisabled: {
    opacity: 0.45,
  },
  dartUndoText: {
    color: colors.textSecondary,
    fontSize: 15,
    fontWeight: '700',
  },
  dartNumbersRow: {
    flexDirection: 'row',
    marginBottom: 6,
    gap: 6,
  },
  dartNumbersRowFill: {
    flex: 1,
    minHeight: 0,
    marginBottom: 6,
  },
  dartNumBtn: {
    flex: 1,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
    minHeight: 48,
  },
  dartBullBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.bgElevated,
  },
  dartBullText: {
    color: colors.textSecondary,
    fontSize: 18,
    fontWeight: '800',
  },
  dartNumText: {
    color: colors.textSecondary,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  dartBullBtnDisabled: {
    opacity: 0.4,
  },
  dartBullTextDisabled: {
    color: colors.textVeryDim,
  },
});

export default React.memo(Counter);

