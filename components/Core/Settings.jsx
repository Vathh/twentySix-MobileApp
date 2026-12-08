import React from 'react';
import { StyleSheet, Text, View, Pressable, ScrollView, Switch } from 'react-native';
import { SCORING_MODES } from '../../hooks/useGameSettings';
import { playClick } from '../../helpers/gameSounds/playGameSound';
import { colors } from '../../theme/colors';
import { scaleSize } from '../../theme/uiScale';

const VOLUME_STEPS = [0.2, 0.4, 0.6, 0.8, 1];

const Settings = ({
	scoringMode,
	setScoringMode,
	soundsEnabled = true,
	setSoundsEnabled,
	soundVolume = 1,
	setSoundVolume,
	loaded = true,
	hideScoringMode = false,
}) => {
	if (!loaded) {
		return (
			<View style={styles.container}>
				<Text style={styles.loadingText}>Ładowanie…</Text>
			</View>
		);
	}

	const handleVolumeStep = (step) => {
		if (!soundsEnabled) {
			setSoundsEnabled?.(true);
		}
		setSoundVolume?.(step);
		playClick();
	};

	return (
		<ScrollView style={styles.container} contentContainerStyle={styles.containerContent}>
			{!hideScoringMode ? (
				<View style={styles.sectionCard}>
					<Text style={styles.sectionEyebrow}>Wprowadzanie</Text>
					<Text style={styles.label}>Sposób wprowadzania punktów</Text>
					<Text style={styles.hint}>Wybierz, jak chcesz wpisywać wyniki rzutów w 501</Text>
					<View style={styles.options}>
						<Pressable
							style={({ pressed }) => [
								styles.option,
								scoringMode === SCORING_MODES.SUM && styles.optionSelected,
								pressed && styles.pressed,
							]}
							onPress={() => setScoringMode(SCORING_MODES.SUM)}
						>
							<Text
								style={[
									styles.optionText,
									scoringMode === SCORING_MODES.SUM && styles.optionTextSelected,
								]}
							>
								Suma trzech rzutów
							</Text>
							<Text style={styles.optionDesc}>Wpisz łączny wynik serii (np. 60, 180)</Text>
						</Pressable>
						<Pressable
							style={({ pressed }) => [
								styles.option,
								scoringMode === SCORING_MODES.PER_DART && styles.optionSelected,
								pressed && styles.pressed,
							]}
							onPress={() => setScoringMode(SCORING_MODES.PER_DART)}
						>
							<Text
								style={[
									styles.optionText,
									scoringMode === SCORING_MODES.PER_DART && styles.optionTextSelected,
								]}
							>
								Każdy rzut osobno
							</Text>
							<Text style={styles.optionDesc}>Klikaj wartość każdej lotki (1–20, bull, D, T)</Text>
						</Pressable>
					</View>
				</View>
			) : null}

			<View style={styles.sectionCard}>
				<Text style={styles.sectionEyebrow}>Audio</Text>
				<Text style={styles.label}>Dźwięki gry</Text>
				<Text style={styles.hint}>Zapowiedzi rzutów i końca lega. Zostaje na kolejne mecze.</Text>

				<View style={styles.soundRow}>
					<Text style={styles.soundRowLabel}>
						{soundsEnabled ? 'Włączone' : 'Wyłączone'}
					</Text>
					<Switch
						value={soundsEnabled}
						onValueChange={(value) => setSoundsEnabled?.(value)}
						trackColor={{ false: colors.textVeryDim, true: colors.accent }}
						thumbColor={colors.text}
					/>
				</View>

				<Text style={[styles.volumeLabel, !soundsEnabled && styles.volumeLabelDisabled]}>
					Głośność · {Math.round(soundVolume * 100)}%
				</Text>
				<View style={styles.volumeRow}>
					{VOLUME_STEPS.map((step) => {
						const filled = soundVolume + 0.001 >= step;
						return (
							<Pressable
								key={step}
								style={({ pressed }) => [
									styles.volumeStep,
									filled && styles.volumeStepFilled,
									!soundsEnabled && styles.volumeStepDisabled,
									pressed && styles.pressed,
								]}
								onPress={() => handleVolumeStep(step)}
							/>
						);
					})}
				</View>
			</View>
		</ScrollView>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: colors.bg,
	},
	containerContent: {
		paddingHorizontal: scaleSize(12),
		paddingTop: scaleSize(10),
		paddingBottom: scaleSize(28),
		gap: scaleSize(12),
	},
	loadingText: {
		color: colors.textMuted,
		fontSize: scaleSize(16),
		fontWeight: '600',
		padding: scaleSize(16),
	},
	sectionCard: {
		padding: scaleSize(16),
		borderRadius: scaleSize(14),
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.border,
	},
	sectionEyebrow: {
		color: colors.accent,
		fontSize: scaleSize(11),
		fontWeight: '800',
		letterSpacing: 1.2,
		textTransform: 'uppercase',
		marginBottom: scaleSize(8),
	},
	label: {
		color: colors.text,
		fontSize: scaleSize(17),
		fontWeight: '700',
		marginBottom: scaleSize(4),
	},
	hint: {
		color: colors.textDim,
		fontSize: scaleSize(13),
		lineHeight: scaleSize(18),
		marginBottom: scaleSize(14),
	},
	options: {
		gap: scaleSize(10),
	},
	option: {
		paddingVertical: scaleSize(14),
		paddingHorizontal: scaleSize(14),
		borderRadius: scaleSize(12),
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.bgDeep,
	},
	optionSelected: {
		borderColor: colors.accentBorder,
		backgroundColor: colors.accentMuted,
	},
	optionText: {
		color: colors.textSecondary,
		fontSize: scaleSize(15),
		fontWeight: '700',
	},
	optionTextSelected: {
		color: colors.accent,
	},
	optionDesc: {
		color: colors.textDim,
		fontSize: scaleSize(12),
		lineHeight: scaleSize(17),
		marginTop: scaleSize(4),
	},
	soundRow: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'space-between',
		paddingVertical: scaleSize(12),
		paddingHorizontal: scaleSize(14),
		borderRadius: scaleSize(12),
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.bgDeep,
		marginBottom: scaleSize(14),
	},
	soundRowLabel: {
		color: colors.textSecondary,
		fontSize: scaleSize(15),
		fontWeight: '700',
	},
	volumeLabel: {
		color: colors.textDim,
		fontSize: scaleSize(13),
		fontWeight: '600',
		marginBottom: scaleSize(10),
	},
	volumeLabelDisabled: {
		opacity: 0.5,
	},
	volumeRow: {
		flexDirection: 'row',
		alignItems: 'flex-end',
		gap: scaleSize(8),
		height: scaleSize(44),
	},
	volumeStep: {
		flex: 1,
		height: '100%',
		borderRadius: scaleSize(8),
		backgroundColor: colors.bgDeep,
		borderWidth: 1,
		borderColor: colors.border,
	},
	volumeStepFilled: {
		backgroundColor: colors.accent,
		borderColor: colors.accentBorder,
	},
	volumeStepDisabled: {
		opacity: 0.35,
	},
	pressed: {
		opacity: 0.72,
	},
});

export default Settings;
