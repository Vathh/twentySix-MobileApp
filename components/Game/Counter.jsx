import React, { useState, useEffect, useRef } from 'react'
import { Dimensions, StyleSheet, Text, View, Pressable, ScrollView } from 'react-native'
import { mainCounterBoost } from '../../theme/uiScaleMath'
import { getUiScale } from '../../theme/uiScale'
import { SCORING_MODES } from '../../hooks/useGameSettings'
import { formatAverage, hasAverage } from '../../helpers/formatAverage'
import { formatDartLabel } from '../../helpers/formatDartLabel'
import { isSingleSetFormat, normalizeMatchFormat } from '../../helpers/matchFormat/matchFormat'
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

  const renderH2hPlayerName = (index, label) => {
    const canPress = canPressOpponentName && index !== currentPlayerIndex;
    const isThrower = index === currentPlayerIndex;
    const text = (
      <Text
        style={[
          styles.playerText,
          isThrower && styles.goldText,
          canPress && styles.playerTextSwitchable,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit={counterBoost > 1}
        minimumFontScale={0.65}
      >
        {label}
      </Text>
    );
    if (!canPress) {
      return text;
    }
    return (
      <Pressable
        onPress={() => onPressOpponentName(index)}
        accessibilityRole="button"
        accessibilityLabel={`Zmień rozpoczynającego na ${label}`}
      >
        {text}
      </Pressable>
    );
  };
  const multiScrollRef = useRef(null);
  const rowOffsetsRef = useRef({});

  useEffect(() => {
    if (isTwoPlayer || N < 3) return;
    const y = rowOffsetsRef.current[currentPlayerIndex];
    if (y != null && multiScrollRef.current) {
      multiScrollRef.current.scrollTo({ y: Math.max(0, y - 8), animated: true });
    }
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
    if (playerIndex !== currentPlayerIndex || !canInput) return null;
    const mainScore = playerStates[playerIndex]?.score ?? 501;
    const displayValue = localVisitRemaining ?? mainScore;
    return (
      <TickingScore value={displayValue} style={styles.localVisitRemainingTextMulti} />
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
            styles.visitDartsAccentText,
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
      return (
        <View style={styles.visitDartsColumn}>
          {labels.length === 0 ? (
            <View style={styles.visitDartsColumnSpacer} />
          ) : (
            labels.map((label, idx) => (
              <Text key={`${playerIndex}-${idx}-${label}`} style={styles.visitDartsColumnText}>
                {label}
              </Text>
            ))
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

  const dartPad = (
    <View style={[styles.dartPad, padDisabledStyle]} pointerEvents={inputDisabled ? 'none' : 'auto'}>
      <View style={styles.dartModRow}>
        <View style={styles.dartModLeft}>
          <Pressable
            style={[styles.dartModBtn, modifier === 'double' && styles.dartModBtnActive]}
            onPress={() => setModifier((m) => (m === 'double' ? null : 'double'))}
          >
            <Text style={[styles.dartModText, modifier === 'double' && styles.dartModTextActive]}>D</Text>
          </Pressable>
          <Pressable
            style={[styles.dartModBtn, modifier === 'triple' && styles.dartModBtnActive]}
            onPress={() => setModifier((m) => (m === 'triple' ? null : 'triple'))}
          >
            <Text style={[styles.dartModText, modifier === 'triple' && styles.dartModTextActive]}>T</Text>
          </Pressable>
        </View>
        <View style={styles.dartBullCenter}>
          <View style={styles.dartZeroBullRow}>
            <Pressable
              style={styles.dartZeroBtn}
              onPress={() => applyDartValue(0)}
            >
              <Text style={styles.dartZeroText}>0</Text>
            </Pressable>
            <Pressable
              style={[styles.dartBullBtn, modifier === 'triple' && styles.dartBullBtnDisabled]}
              onPress={modifier === 'triple' ? undefined : () => applyDartValue(25)}
              disabled={modifier === 'triple'}
            >
              <Text style={[styles.dartBullText, modifier === 'triple' && styles.dartBullTextDisabled]}>25</Text>
            </Pressable>
          </View>
        </View>
        <Pressable
          style={[styles.dartUndoBtn, inputDisabled && styles.dartUndoBtnDisabled]}
          onPress={handleUndoSingleDart}
          disabled={inputDisabled}
        >
          <Text style={styles.dartUndoText}>Cofnij</Text>
        </Pressable>
      </View>
      <View style={styles.dartNumbersRow}>
        {[20, 19, 18, 17, 16].map((n) => (
          <Pressable key={n} style={styles.dartNumBtn} onPress={() => applyDartValue(n)}>
            <Text style={styles.dartNumText}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.dartNumbersRow}>
        {[15, 14, 13, 12, 11].map((n) => (
          <Pressable key={n} style={styles.dartNumBtn} onPress={() => applyDartValue(n)}>
            <Text style={styles.dartNumText}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.dartNumbersRow}>
        {[10, 9, 8, 7, 6].map((n) => (
          <Pressable key={n} style={styles.dartNumBtn} onPress={() => applyDartValue(n)}>
            <Text style={styles.dartNumText}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.dartNumbersRow}>
        {[5, 4, 3, 2, 1].map((n) => (
          <Pressable key={n} style={styles.dartNumBtn} onPress={() => applyDartValue(n)}>
            <Text style={styles.dartNumText}>{n}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const numPad = (
    <View style={[styles.countContainer, padDisabledStyle]} pointerEvents={inputDisabled ? 'none' : 'auto'}>
      <View style={styles.countRow}>
        {[1, 2, 3].map((n) => (
          <Pressable key={n} style={styles.countNumber} onPress={() => handleNumberBtn(String(n))}>
            <Text style={styles.countNumberText}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.countRow}>
        {[4, 5, 6].map((n) => (
          <Pressable key={n} style={styles.countNumber} onPress={() => handleNumberBtn(String(n))}>
            <Text style={styles.countNumberText}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.countRow}>
        {[7, 8, 9].map((n) => (
          <Pressable key={n} style={styles.countNumber} onPress={() => handleNumberBtn(String(n))}>
            <Text style={styles.countNumberText}>{n}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.countRow}>
        <Pressable style={styles.countNumber} onPress={handleClearBtn}>
          <Text style={styles.countNumberText}>C</Text>
        </Pressable>
        <Pressable style={styles.countNumber} onPress={() => handleNumberBtn('0')}>
          <Text style={styles.countNumberText}>0</Text>
        </Pressable>
        <Pressable style={styles.countNumber} onPress={handleOkBtn}>
          <Text style={styles.countNumberText}>OK</Text>
        </Pressable>
      </View>
    </View>
  );

  const scoreDisplayText =
    resultEdited || currentResult > 0 ? String(currentResult) : 'Wprowadź wynik';
  const scoreSection = (
    <View style={styles.scoreContainer}>
      <View style={styles.score}>
        <Text style={styles.scoreText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {scoreDisplayText}
        </Text>
      </View>
      <View style={styles.actionButtonsRow}>
        <Pressable
          style={[styles.checkBtn, !checkEnabled && styles.checkBtnDisabled]}
          onPress={() => handleCheckBtn?.()}
          disabled={!checkEnabled}
          accessibilityRole="button"
          accessibilityLabel="Check"
        >
          <Text style={styles.checkBtnText} numberOfLines={1}>Check</Text>
        </Pressable>
        <Pressable
          style={styles.remainingBtn}
          onPress={() => handleRemainingBtn?.()}
          accessibilityRole="button"
          accessibilityLabel="Zostało"
        >
          <Text style={styles.remainingText} numberOfLines={1}>
            Zostało
          </Text>
        </Pressable>
        <Pressable style={styles.undoBtn} onPress={handleUndoBtn}>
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
            <Text style={styles.playerText}>{p0?.name ?? 'Gracz'} ({s0?.dartsThrown ?? 0})</Text>
          </View>
          <View style={styles.legsContainer}>
            {multiSet ? (
              <View style={styles.legsCenterColumn}>
                <Text style={styles.legsSetLabel}>SET {currentSetNumber}</Text>
                <Text style={styles.legsInSetScore}>
                  {legScoreInSetForDisplay(s0)} {unitLabel}
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.legsResultText}>{setScore0}</Text>
                <Text style={styles.legsText}>{unitLabel}</Text>
              </>
            )}
          </View>
        </View>

        <View style={styles.countersContainer}>
          <View style={styles.countersScoresRow}>
            <View style={styles.counterContainer}>
              <View style={[styles.counterScoreStack, isPerDart && styles.counterScoreStackOverlayRoot]}>
                {renderLocalVisitRemainingOverlay(0)}
                <TickingScore
                  value={s0?.score ?? 501}
                  style={[styles.counterText, styles.counterTextNoFlex, stableCounterText, currentPlayerIndex === 0 && styles.goldText]}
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
            {renderH2hPlayerName(0, `${p0?.name ?? 'Gracz'} (${s0?.dartsThrown ?? 0})`)}
          </View>
          <View style={styles.legsContainer}>
            <Text style={styles.legsResultText}>{setScore0}</Text>
            <View style={styles.legsCenterColumn}>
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
            {renderH2hPlayerName(1, `(${s1?.dartsThrown ?? 0}) ${p1?.name ?? 'Gracz'}`)}
          </View>
        </View>
        {canPressOpponentName ? (
          <Text style={styles.switchOpenerHint}>
            Kliknij nazwę drugiego zawodnika, aby zmienić rozpoczynającego.
          </Text>
        ) : null}

        <View style={styles.countersContainer}>
          <View style={[styles.countersScoresRow, showLegVisitTable && styles.countersScoresRowCompact]}>
            <View style={[styles.counterContainer, styles.counterContainerWithBorder]}>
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
                    showLegVisitTable && styles.counterTextCompact,
                    stableCounterText,
                    currentPlayerIndex === 0 && styles.goldText,
                  ]}
                  numberOfLines={1}
                />
                {renderVisitDartsUnderScore(0, { overlay: isPerDart })}
              </View>
            </View>
            <View style={styles.counterContainer}>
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
                    showLegVisitTable && styles.counterTextCompact,
                    stableCounterText,
                    currentPlayerIndex === 1 && styles.goldText,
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
      <View style={styles.multiListWrapper}>
        <ScrollView
          ref={multiScrollRef}
          style={styles.multiList}
          contentContainerStyle={styles.multiListContent}
        >
          {players.map((p, i) => {
            const st = playerStates[i];
            return (
            <View
              key={i}
              style={[styles.multiRow, i === currentPlayerIndex && styles.multiRowActive]}
              onLayout={(e) => {
                rowOffsetsRef.current[i] = e.nativeEvent.layout.y;
                if (i === currentPlayerIndex && !isTwoPlayer && N >= 3) {
                  const y = e.nativeEvent.layout.y;
                  requestAnimationFrame(() => {
                    multiScrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated: true });
                  });
                }
              }}
            >
              <View style={styles.multiRowLeft}>
                <Text style={styles.multiPlayerName} numberOfLines={1}>{p?.name ?? 'Gracz'}</Text>
                <Text style={styles.multiDarts}>({st?.dartsThrown ?? 0})</Text>
              </View>
              <View style={styles.multiRowCenter}>
                {renderLocalVisitRemaining(i, 'multi')}
                <TickingScore
                  value={st?.score ?? 501}
                  style={[styles.multiScore, i === currentPlayerIndex && styles.goldText]}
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
                <Text style={styles.multiLegs}>
                  {matchScoreForDisplay(st, format)} {unitLabel}
                  {multiSet ? ` · ${legScoreInSetForDisplay(st)} legi` : ''}
                </Text>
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
    justifyContent: 'space-around',
    paddingTop: 10,
    paddingBottom: 10,
    backgroundColor: colors.scrimMild,
  },
  player1Container: {
    flex: 1,
    paddingLeft: 10
  },
  player2Container: {
    flex: 1,
    paddingRight: 10,
    alignItems: 'flex-end'
  },
  playerText: {
    fontSize: playerNameFont,
    ...(counterBoost > 1 ? { lineHeight: Math.round(playerNameFont * 1.2) } : {}),
    color: colors.textMuted
  },
  playerTextSwitchable: {
    color: colors.accent,
    textDecorationLine: 'underline',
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
    minHeight: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  visitDartsUnderScoreOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 16,
    paddingHorizontal: 8,
    alignItems: 'center',
    zIndex: 1,
  },
  visitDartsUnderScoreRight: {
    alignItems: 'center',
  },
  visitDartsUnderScoreSpacer: {
    minHeight: 22,
    marginTop: 4,
  },
  visitDartsAccentText: {
    fontSize: 17,
    color: PER_DART_ACCENT,
    fontWeight: '600',
    textAlign: 'center',
  },
  visitDartsAccentTextRight: {
    textAlign: 'center',
  },
  visitDartsColumn: {
    flex: 0.55,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    minHeight: 54,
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
  },
  legsContainer: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center'
  },
  legsCenterColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 12,
  },
  legsText: {
    marginLeft: 15,
    marginRight: 15,
    fontSize: 20,
    color: colors.textSecondary
  },
  legsSetLabel: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.8,
    color: colors.accent,
  },
  legsInSetScore: {
    marginTop: 2,
    fontSize: 32,
    fontWeight: '800',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  legsSubText: {
    marginTop: 2,
    fontSize: 12,
    color: colors.textFaint,
  },
  legsResultText: {
    fontSize: 40,
    fontWeight: '800',
    justifyContent: 'center',
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  countersContainer: {
    flex: 1,
    minHeight: 0,
    flexDirection: 'column',
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  countersScoresRow: {
    flexGrow: 1,
    flexShrink: 1,
    flexDirection: 'row',
    width: '100%',
    minHeight: 0,
  },
  countersScoresRowCompact: {
    flexGrow: 0,
    flexShrink: 0,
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
    overflow: 'visible',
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
    flex: 0,
    paddingVertical: 0,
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
    fontSize: 40,
    lineHeight: 46,
    color: PER_DART_ACCENT,
    fontWeight: '700',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  localVisitRemainingTextMulti: {
    fontSize: 30,
    color: PER_DART_ACCENT,
    fontWeight: '700',
    marginBottom: 2,
    letterSpacing: 0.5,
  },
  counterTextNoFlex: {
    flex: 0,
    alignSelf: 'stretch',
    textAlign: 'center',
  },
  counterTextCompact: {
    fontSize: boostedSize(72),
    lineHeight: boostedSize(72),
    includeFontPadding: false,
  },
  counterContainerWithBorder: {
    borderRightWidth: 2,
    borderColor: colors.scrimMild
  },
  counterText: {
    fontSize: boostedSize(72),
    lineHeight: boostedSize(72),
    includeFontPadding: false,
    flex: 0,
    textAlignVertical: 'center',
    color: colors.textMuted
  },
  goldText: {
    color: colors.accent
  },
  averagesContainer: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.scrimMild
  },
  averageText: {
    paddingLeft: 5,
    paddingRight: 5,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 18,
    color: colors.textMuted
  },
  scoreContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  score: {
    flex: 1.45,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    minWidth: 0,
  },
  scoreText: {
    fontSize: 20,
    paddingTop: 10,
    paddingBottom: 10,
    color: colors.textMuted,
    textAlign: 'center',
  },
  actionButtonsRow: {
    flex: 1.75,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
    paddingRight: 2,
  },
  remainingBtn: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    backgroundColor: colors.scrimMild,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
  },
  remainingText: {
    fontSize: 15,
    color: colors.textMuted
  },
  undoBtn: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 4,
    backgroundColor: colors.scrimStrong,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
  },
  undoText: {
    fontSize: 15,
    color: colors.textMuted
  },
  checkBtn: {
    flexGrow: 0,
    flexShrink: 0,
    paddingHorizontal: 8,
    backgroundColor: colors.scrimMild,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
  },
  checkBtnDisabled: {
    opacity: 0.45,
  },
  checkBtnText: {
    fontSize: 15,
    color: colors.textMuted,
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
    fontSize: 15,
    color: colors.textSecondary,
    textAlign: 'center',
    backgroundColor: colors.scrimHeavy,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    overflow: 'hidden',
  },
  matchFinishedText: {
    color: colors.successSoftText,
    backgroundColor: colors.successSoftBg,
  },
  countContainer: {
    width: '100%'
  },
  countRow: {
    flexDirection: 'row'
  },
  countNumber: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: .5,
    borderColor: colors.textMuted,
    paddingTop: 15,
    paddingBottom: 15
  },
  countNumberText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: colors.textMuted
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
  multiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSoft,
    backgroundColor: colors.scrimSoft,
    marginBottom: 6,
    borderRadius: 6,
  },
  multiRowActive: {
    borderLeftWidth: 4,
    borderLeftColor: colors.accent,
    backgroundColor: colors.accentMuted,
  },
  multiRowLeft: {
    flex: 1,
    minWidth: 0,
  },
  multiRowCenter: {
    flex: 1,
    alignItems: 'center',
  },
  multiRowRight: {
    flex: 0.8,
    alignItems: 'flex-end',
  },
  multiPlayerName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '600',
  },
  multiDarts: {
    color: colors.textFaint,
    fontSize: 12,
    marginTop: 2,
  },
  multiScore: {
    fontSize: boostedSize(36, 0.7),
    color: colors.textMuted,
    fontWeight: 'bold',
  },
  multiLastVisit: {
    marginTop: 2,
    color: colors.accent,
    fontSize: 14,
    fontWeight: '700',
    minHeight: 18,
  },
  multiLastVisitSpacer: {
    marginTop: 2,
    minHeight: 18,
  },
  multiLegs: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  multiAvg: {
    color: colors.textFaint,
    fontSize: 12,
  },
  dartPad: {
    width: '100%',
    paddingHorizontal: 4,
    paddingBottom: 8,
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
    paddingVertical: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderMuted,
    borderRadius: 6,
    backgroundColor: colors.scrimSoft,
    minWidth: 48,
  },
  dartZeroText: {
    color: colors.textMuted,
    fontSize: 18,
    fontWeight: '600',
  },
  dartModBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 2,
    borderColor: colors.borderMuted,
    borderRadius: 8,
    backgroundColor: colors.scrimMild,
  },
  dartModBtnActive: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoftStrong,
  },
  dartModText: {
    color: colors.textMuted,
    fontSize: 18,
    fontWeight: 'bold',
  },
  dartModTextActive: {
    color: colors.accent,
  },
  dartUndoBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderWidth: 2,
    borderColor: colors.borderMuted,
    borderRadius: 8,
    backgroundColor: colors.scrimStrong,
  },
  dartUndoBtnDisabled: {
    opacity: 0.45,
  },
  dartUndoText: {
    color: colors.textMuted,
    fontSize: 16,
    fontWeight: '600',
  },
  dartNumbersRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  dartNumBtn: {
    flex: 1,
    margin: 2,
    paddingVertical: 10,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderMuted,
    borderRadius: 6,
    backgroundColor: colors.scrimSoft,
  },
  dartBullBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderMuted,
    borderRadius: 6,
    backgroundColor: colors.scrimSoft,
  },
  dartBullText: {
    color: colors.textMuted,
    fontSize: 18,
    fontWeight: '600',
  },
  dartNumText: {
    color: colors.textMuted,
    fontSize: 18,
    fontWeight: '600',
  },
  dartBullBtnDisabled: {
    opacity: 0.4,
  },
  dartBullTextDisabled: {
    color: colors.textVeryDim,
  },
});

export default React.memo(Counter);

