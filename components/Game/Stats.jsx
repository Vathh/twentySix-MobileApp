import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import StatsRow from './StatsRow';
import StatsTitleRow from './StatsTitleRow';
import { formatAverage, hasAverage } from '../../helpers/formatAverage';
import { resolveMatchFirstNine } from '../../helpers/gameScoring/matchFirstNine';
import {
	buildAchievementStats,
	findScope,
	legAverage,
	legFirstNine,
	listLegScopes,
	resolveScopeKey,
} from '../../helpers/gameScoring/legStats';
import { colors } from '../../theme/colors';
import { scaleSize } from '../../theme/uiScale';

const StatsSingleRow = ({ title, value }) => {
	const display = value == null || value === '' ? '-' : String(value);
	return (
		<View style={styles.singleRow}>
			<Text style={styles.singleRowTitle}>{title}</Text>
			<Text style={styles.singleRowValue}>{display}</Text>
		</View>
	);
};

const formatAvgOrDash = (value) => (hasAverage(value) ? formatAverage(value) : '-');

const ScopeChips = ({ scopes, selectedKey, onSelect }) => {
	if (!scopes?.length || scopes.length <= 1) {
		return null;
	}

	return (
		<View style={styles.chipTrack}>
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.chipTrackContent}
			>
				{scopes.map((scope) => {
					const active = scope.key === selectedKey;
					return (
						<Pressable
							key={scope.key}
							style={[styles.chip, active && styles.chipActive]}
							onPress={() => onSelect(scope.key)}
						>
							<Text
								style={[styles.chipText, active && styles.chipTextActive]}
								numberOfLines={1}
							>
								{scope.label}
							</Text>
						</Pressable>
					);
				})}
			</ScrollView>
		</View>
	);
};

const PlayerStatsDetail = ({ playerState, scope }) => {
	const s = playerState;
	const isMatch = !scope || scope.kind === 'match';
	const achievements = buildAchievementStats(s, scope);

	if (!isMatch) {
		return (
			<View style={styles.playerDetail}>
				<StatsTitleRow title="Średnia (3 lotki)" />
				<StatsSingleRow title="Średnia lega" value={formatAvgOrDash(legAverage(s, scope))} />
				<StatsSingleRow title="Pierwsze 9 lotek" value={formatAvgOrDash(legFirstNine(s, scope))} />

				<StatsTitleRow title="Osiągi" />
				<StatsSingleRow title="60+" value={achievements.plus60} />
				<StatsSingleRow title="80+" value={achievements.plus80} />
				<StatsSingleRow title="100+" value={achievements.plus100} />
				<StatsSingleRow title="140+" value={achievements.plus140} />
				<StatsSingleRow title="180" value={achievements.max} />
			</View>
		);
	}

	const bestLegAverage =
		s?.legsAverages?.length > 0 ? Math.max(...s.legsAverages) : null;
	const bestLegThrows =
		s?.dartsPerLeg?.length > 0 ? Math.min(...s.dartsPerLeg) : null;

	return (
		<View style={styles.playerDetail}>
			<StatsTitleRow title="Średnia (3 lotki)" />
			<StatsSingleRow title="Cała gra" value={formatAverage(s?.matchAverage)} />
			<StatsSingleRow
				title="Pierwsze 9 lotek"
				value={formatAvgOrDash(resolveMatchFirstNine(s))}
			/>
			<StatsSingleRow
				title="Najlepszy leg"
				value={formatAvgOrDash(bestLegAverage)}
			/>
			<StatsSingleRow
				title="Aktualny leg"
				value={formatAvgOrDash(s?.currentLegAverage)}
			/>

			<StatsTitleRow title="Osiągi" />
			<StatsSingleRow title="Najlepszy leg" value={bestLegThrows ?? '-'} />
			<StatsSingleRow title="60+" value={achievements.plus60} />
			<StatsSingleRow title="80+" value={achievements.plus80} />
			<StatsSingleRow title="100+" value={achievements.plus100} />
			<StatsSingleRow title="140+" value={achievements.plus140} />
			<StatsSingleRow title="180" value={achievements.max} />
		</View>
	);
};

const TwoPlayerHeader = ({ players }) => (
	<View style={styles.headerCard}>
		<Text style={styles.headerText} numberOfLines={1}>
			{players[0]?.name ?? 'Gracz'}
		</Text>
		<View style={styles.headerCenterSlot} />
		<Text style={styles.headerText} numberOfLines={1}>
			{players[1]?.name ?? 'Gracz'}
		</Text>
	</View>
);

const TwoPlayerMatchStats = ({ players, s0, s1 }) => {
	const player1BestLegAverage =
		s0?.legsAverages?.length > 0 ? Math.max(...s0.legsAverages) : null;
	const player2BestLegAverage =
		s1?.legsAverages?.length > 0 ? Math.max(...s1.legsAverages) : null;
	const player1BestLegThrows =
		s0?.dartsPerLeg?.length > 0 ? Math.min(...s0.dartsPerLeg) : null;
	const player2BestLegThrows =
		s1?.dartsPerLeg?.length > 0 ? Math.min(...s1.dartsPerLeg) : null;

	const player1Stats = buildAchievementStats(s0, { kind: 'match' });
	const player2Stats = buildAchievementStats(s1, { kind: 'match' });

	return (
		<ScrollView style={styles.tabPanelScroll} contentContainerStyle={styles.scrollContent}>
			<TwoPlayerHeader players={players} />

			<StatsTitleRow title="Średnia (3 lotki)" />

			<StatsRow
				title="Cała gra"
				player1Value={formatAverage(s0?.matchAverage)}
				player2Value={formatAverage(s1?.matchAverage)}
			/>
			<StatsRow
				title="Pierwsze 9 lotek"
				player1Value={formatAvgOrDash(resolveMatchFirstNine(s0))}
				player2Value={formatAvgOrDash(resolveMatchFirstNine(s1))}
			/>
			<StatsRow
				title="Najlepszy leg"
				player1Value={formatAvgOrDash(player1BestLegAverage)}
				player2Value={formatAvgOrDash(player2BestLegAverage)}
			/>
			<StatsRow
				title="Aktualny leg"
				player1Value={formatAvgOrDash(s0?.currentLegAverage)}
				player2Value={formatAvgOrDash(s1?.currentLegAverage)}
			/>

			<StatsTitleRow title="Osiągi" />

			<StatsRow
				title="Najlepszy leg"
				player1Value={player1BestLegThrows ?? '-'}
				player2Value={player2BestLegThrows ?? '-'}
			/>
			<StatsRow title="60+" player1Value={player1Stats.plus60} player2Value={player2Stats.plus60} />
			<StatsRow title="80+" player1Value={player1Stats.plus80} player2Value={player2Stats.plus80} />
			<StatsRow title="100+" player1Value={player1Stats.plus100} player2Value={player2Stats.plus100} />
			<StatsRow title="140+" player1Value={player1Stats.plus140} player2Value={player2Stats.plus140} />
			<StatsRow title="180" player1Value={player1Stats.max} player2Value={player2Stats.max} />
		</ScrollView>
	);
};

const TwoPlayerLegStats = ({ players, s0, s1, scope }) => {
	const player1Stats = buildAchievementStats(s0, scope);
	const player2Stats = buildAchievementStats(s1, scope);

	return (
		<ScrollView style={styles.tabPanelScroll} contentContainerStyle={styles.scrollContent}>
			<TwoPlayerHeader players={players} />

			<StatsTitleRow title="Średnia (3 lotki)" />

			<StatsRow
				title="Średnia lega"
				player1Value={formatAvgOrDash(legAverage(s0, scope))}
				player2Value={formatAvgOrDash(legAverage(s1, scope))}
			/>
			<StatsRow
				title="Pierwsze 9 lotek"
				player1Value={formatAvgOrDash(legFirstNine(s0, scope))}
				player2Value={formatAvgOrDash(legFirstNine(s1, scope))}
			/>

			<StatsTitleRow title="Osiągi" />

			<StatsRow title="60+" player1Value={player1Stats.plus60} player2Value={player2Stats.plus60} />
			<StatsRow title="80+" player1Value={player1Stats.plus80} player2Value={player2Stats.plus80} />
			<StatsRow title="100+" player1Value={player1Stats.plus100} player2Value={player2Stats.plus100} />
			<StatsRow title="140+" player1Value={player1Stats.plus140} player2Value={player2Stats.plus140} />
			<StatsRow title="180" player1Value={player1Stats.max} player2Value={player2Stats.max} />
		</ScrollView>
	);
};

const Stats = ({ players, playerStates, matchFinished = false, currentLegNumber = null }) => {
	const N = players?.length ?? 0;
	const isTwoPlayer = N === 2;
	const [activePlayerIndex, setActivePlayerIndex] = useState(0);
	const [selectedScopeKey, setSelectedScopeKey] = useState('match');

	const scopes = listLegScopes(playerStates, { matchFinished, currentLegNumber });
	const safeScopeKey = resolveScopeKey(scopes, selectedScopeKey);
	const scope = findScope(scopes, safeScopeKey);

	useEffect(() => {
		if (selectedScopeKey !== safeScopeKey) {
			setSelectedScopeKey(safeScopeKey);
		}
	}, [selectedScopeKey, safeScopeKey]);

	const scopeChips = (
		<ScopeChips
			scopes={scopes}
			selectedKey={safeScopeKey}
			onSelect={setSelectedScopeKey}
		/>
	);

	if (N === 1) {
		return (
			<View style={styles.container}>
				{scopeChips}
				<ScrollView style={styles.tabPanelScroll} contentContainerStyle={styles.scrollContent}>
					<PlayerStatsDetail playerState={playerStates?.[0]} scope={scope} />
				</ScrollView>
			</View>
		);
	}

	if (isTwoPlayer && N >= 2) {
		const s0 = playerStates[0];
		const s1 = playerStates[1];
		const isMatch = scope.kind === 'match';

		return (
			<View style={styles.container}>
				{scopeChips}
				{isMatch ? (
					<TwoPlayerMatchStats players={players} s0={s0} s1={s1} />
				) : (
					<TwoPlayerLegStats players={players} s0={s0} s1={s1} scope={scope} />
				)}
			</View>
		);
	}

	const safeIndex = Math.min(activePlayerIndex, Math.max(0, N - 1));

	return (
		<View style={styles.container}>
			{scopeChips}
			<View style={styles.chipTrack}>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.chipTrackContent}
				>
					{players?.map((p, i) => (
						<Pressable
							key={i}
							style={[styles.chip, i === safeIndex && styles.chipActive]}
							onPress={() => setActivePlayerIndex(i)}
						>
							<Text
								style={[styles.chipText, i === safeIndex && styles.chipTextActive]}
								numberOfLines={1}
							>
								{p?.name ?? `Gracz ${i + 1}`}
							</Text>
						</Pressable>
					))}
				</ScrollView>
			</View>
			<ScrollView style={styles.tabPanelScroll} contentContainerStyle={styles.scrollContent}>
				<PlayerStatsDetail playerState={playerStates?.[safeIndex]} scope={scope} />
			</ScrollView>
		</View>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: colors.bg,
	},
	scrollContent: {
		paddingTop: scaleSize(4),
		paddingBottom: scaleSize(28),
	},
	chipTrack: {
		marginHorizontal: scaleSize(12),
		marginTop: scaleSize(8),
		marginBottom: scaleSize(4),
		padding: scaleSize(4),
		borderRadius: scaleSize(12),
		backgroundColor: colors.bgDeep,
		borderWidth: 1,
		borderColor: colors.border,
	},
	chipTrackContent: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: scaleSize(4),
		paddingRight: scaleSize(4),
	},
	chip: {
		paddingHorizontal: scaleSize(14),
		paddingVertical: scaleSize(9),
		borderRadius: scaleSize(9),
		maxWidth: scaleSize(160),
	},
	chipActive: {
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.accentBorder,
	},
	chipText: {
		color: colors.textDim,
		fontSize: scaleSize(13),
		fontWeight: '600',
	},
	chipTextActive: {
		color: colors.accent,
		fontWeight: '700',
	},
	headerCard: {
		flexDirection: 'row',
		alignItems: 'center',
		marginHorizontal: scaleSize(12),
		marginTop: scaleSize(8),
		marginBottom: scaleSize(4),
		paddingVertical: scaleSize(12),
		paddingHorizontal: scaleSize(12),
		borderRadius: scaleSize(14),
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.border,
		gap: scaleSize(8),
	},
	headerCenterSlot: {
		flex: 1.4,
	},
	headerText: {
		flex: 1,
		textAlign: 'center',
		color: colors.accent,
		fontSize: scaleSize(14),
		fontWeight: '800',
	},
	tabPanelScroll: {
		flex: 1,
	},
	playerDetail: {
		paddingTop: scaleSize(2),
	},
	singleRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		marginHorizontal: scaleSize(12),
		marginBottom: scaleSize(6),
		paddingVertical: scaleSize(12),
		paddingHorizontal: scaleSize(14),
		borderRadius: scaleSize(12),
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.border,
		gap: scaleSize(12),
	},
	singleRowTitle: {
		flex: 1,
		color: colors.textSecondary,
		fontSize: scaleSize(14),
		fontWeight: '600',
	},
	singleRowValue: {
		minWidth: scaleSize(72),
		textAlign: 'right',
		color: colors.text,
		fontSize: scaleSize(16),
		fontWeight: '800',
		fontVariant: ['tabular-nums'],
	},
});

export default Stats;
