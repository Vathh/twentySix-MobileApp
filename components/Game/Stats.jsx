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

const StatsSingleRow = ({ title, value }) => {
	const display = value == null || value === '' ? '-' : String(value);
	return (
		<View style={[styles.row, styles.lightRow]}>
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
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			style={styles.scopeBarScroll}
			contentContainerStyle={styles.scopeBarContent}
		>
			{scopes.map((scope) => {
				const active = scope.key === selectedKey;
				return (
					<Pressable
						key={scope.key}
						style={[styles.scopeChip, active && styles.scopeChipActive]}
						onPress={() => onSelect(scope.key)}
					>
						<Text
							style={[styles.scopeChipText, active && styles.scopeChipTextActive]}
							numberOfLines={1}
						>
							{scope.label}
						</Text>
					</Pressable>
				);
			})}
		</ScrollView>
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
		<>
			<View style={[styles.row, styles.darkRow]}>
				<View style={styles.leftRowSide}>
					<Text style={styles.headerText} />
				</View>
				<View style={styles.rightRowSide}>
					<Text style={styles.headerText}>{players[0]?.name ?? 'Gracz'}</Text>
					<Text style={styles.headerText}>{players[1]?.name ?? 'Gracz'}</Text>
				</View>
			</View>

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
		</>
	);
};

const TwoPlayerLegStats = ({ players, s0, s1, scope }) => {
	const player1Stats = buildAchievementStats(s0, scope);
	const player2Stats = buildAchievementStats(s1, scope);

	return (
		<>
			<View style={[styles.row, styles.darkRow]}>
				<View style={styles.leftRowSide}>
					<Text style={styles.headerText} />
				</View>
				<View style={styles.rightRowSide}>
					<Text style={styles.headerText}>{players[0]?.name ?? 'Gracz'}</Text>
					<Text style={styles.headerText}>{players[1]?.name ?? 'Gracz'}</Text>
				</View>
			</View>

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
		</>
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
				<ScrollView style={styles.tabPanelScroll} contentContainerStyle={styles.multiScroll}>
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
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				style={styles.tabBarScroll}
				contentContainerStyle={styles.tabBarContent}
			>
				{players?.map((p, i) => (
					<Pressable
						key={i}
						style={[styles.tab, i === safeIndex && styles.tabActive]}
						onPress={() => setActivePlayerIndex(i)}
					>
						<Text
							style={[styles.tabText, i === safeIndex && styles.tabTextActive]}
							numberOfLines={1}
						>
							{p?.name ?? `Gracz ${i + 1}`}
						</Text>
					</Pressable>
				))}
			</ScrollView>
			<ScrollView style={styles.tabPanelScroll} contentContainerStyle={styles.multiScroll}>
				<PlayerStatsDetail playerState={playerStates?.[safeIndex]} scope={scope} />
			</ScrollView>
		</View>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	row: {
		flexDirection: 'row',
		paddingLeft: 10,
		paddingTop: 4,
		paddingBottom: 4,
	},
	darkRow: {
		backgroundColor: colors.scrimMild,
		borderBottomWidth: 1,
		borderBottomColor: colors.accentHover,
	},
	lightRow: {
		backgroundColor: colors.scrimSoft,
		borderBottomWidth: 0.5,
		borderBottomColor: colors.accentHover,
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingHorizontal: 10,
		paddingVertical: 6,
	},
	leftRowSide: {
		flex: 1,
	},
	rightRowSide: {
		flexDirection: 'row',
		flex: 1,
	},
	headerText: {
		flex: 1,
		textAlign: 'center',
		color: colors.text,
		fontSize: 16,
	},
	multiScroll: {
		paddingBottom: 24,
	},
	scopeBarScroll: {
		maxHeight: 48,
		flexGrow: 0,
		borderBottomWidth: 1,
		borderBottomColor: colors.accentHover,
		backgroundColor: colors.scrimMild,
	},
	scopeBarContent: {
		paddingHorizontal: 8,
		paddingVertical: 6,
		gap: 8,
		flexDirection: 'row',
		alignItems: 'center',
	},
	scopeChip: {
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: 20,
		backgroundColor: colors.borderSoft,
	},
	scopeChipActive: {
		backgroundColor: colors.accent,
	},
	scopeChipText: {
		color: colors.textMuted,
		fontSize: 14,
		fontWeight: '600',
	},
	scopeChipTextActive: {
		color: colors.onAccent,
	},
	tabBarScroll: {
		maxHeight: 48,
		flexGrow: 0,
		borderBottomWidth: 1,
		borderBottomColor: colors.accentHover,
		backgroundColor: colors.scrimMild,
	},
	tabBarContent: {
		paddingHorizontal: 8,
		paddingVertical: 6,
		gap: 8,
		flexDirection: 'row',
		alignItems: 'center',
	},
	tab: {
		paddingHorizontal: 14,
		paddingVertical: 8,
		borderRadius: 20,
		backgroundColor: colors.borderSoft,
		maxWidth: 140,
	},
	tabActive: {
		backgroundColor: colors.accent,
	},
	tabText: {
		color: colors.textMuted,
		fontSize: 14,
		fontWeight: '600',
	},
	tabTextActive: {
		color: colors.onAccent,
	},
	tabPanelScroll: {
		flex: 1,
	},
	playerDetail: {
		paddingTop: 4,
	},
	singleRowTitle: {
		flex: 1,
		color: colors.text,
		fontSize: 15,
	},
	singleRowValue: {
		minWidth: 72,
		textAlign: 'right',
		color: colors.text,
		fontSize: 15,
		fontWeight: '600',
	},
});

export default Stats;
