import React, { useEffect, useRef } from 'react';
import {
	ActivityIndicator,
	Modal,
	Pressable,
	StyleSheet,
	Text,
	View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../theme/colors';
import { TournamentScoringLeaveIcon } from './TournamentScoringLeaveButton';

export default function GameScoringModals({
	isOpenerModalVisible,
	players,
	playerCount,
	onSelectOpener,
	checkoutModalPlayer,
	isCheckoutModalVisible,
	onCheckoutDart,
	checkoutDartOptions = [1, 2, 3],
	checkoutPrompt = null,
	scoringBusy,
	scoringBusyLabel,
	onLeaveScoring,
	bullOffRequired = false,
	canResolveBullOff = true,
	onSelectBullOffWinner,
	onUndoLastVisit,
	lossThresholdNotice = null,
	onDismissLossThreshold,
	bullFirstThrowerIndex = 0,
}) {
	const insets = useSafeAreaInsets();
	const selectingOpenerRef = useRef(false);
	const bullPlayers = (() => {
		const list = players.slice(0, playerCount).map((player, index) => ({ player, index }));
		const first = ((Number(bullFirstThrowerIndex) % Math.max(playerCount, 1)) + Math.max(playerCount, 1))
			% Math.max(playerCount, 1);
		return [...list].sort((a, b) => {
			if (a.index === first) return -1;
			if (b.index === first) return 1;
			return a.index - b.index;
		});
	})();

	useEffect(() => {
		if (!isOpenerModalVisible) {
			selectingOpenerRef.current = false;
		}
	}, [isOpenerModalVisible]);

	const handleOpenerPress = (index) => {
		if (selectingOpenerRef.current) {
			return;
		}
		selectingOpenerRef.current = true;
		onSelectOpener(index);
	};

	return (
		<>
			<Modal
				visible={isOpenerModalVisible}
				presentationStyle="overFullScreen"
				statusBarTranslucent
			>
				<View style={styles.modalContainer}>
					{onLeaveScoring ? (
						<View style={[styles.leaveButtonWrap, { top: Math.max(insets.top, 8) }]}>
							<TournamentScoringLeaveIcon onPress={onLeaveScoring} />
						</View>
					) : null}
					<Text style={styles.modalText}>Kto zaczyna mecz?</Text>
					<View
						style={[
							styles.modalBtnsContainer,
							playerCount > 2 && styles.modalBtnsWrap,
						]}
					>
						{players.slice(0, playerCount).map((p, i) => (
							<Pressable
								key={i}
								style={styles.modalBtn}
								onPress={() => handleOpenerPress(i)}
							>
								<Text style={styles.modalBtnText} numberOfLines={1}>
									{p?.name ?? 'Gracz'}
								</Text>
							</Pressable>
						))}
					</View>
				</View>
			</Modal>

			{checkoutModalPlayer && (
				<Modal
					visible={isCheckoutModalVisible}
					presentationStyle="overFullScreen"
					statusBarTranslucent
				>
					<View style={styles.modalContainer}>
						<Text style={styles.modalText}>
							{checkoutPrompt
								?? `Którą lotką ${checkoutModalPlayer.name} skończył lega?`}
						</Text>
						<View
							style={[styles.modalBtnsContainer, styles.qfModalBtnsContainer]}
						>
							{checkoutDartOptions.map((dartNumber) => (
								<Pressable
									key={dartNumber}
									style={[styles.modalBtn, styles.qfModalBtn]}
									onPress={() => onCheckoutDart(dartNumber)}
								>
									<Text style={styles.modalBtnText}>{dartNumber}</Text>
								</Pressable>
							))}
						</View>
					</View>
				</Modal>
			)}

			<Modal
				visible={!!lossThresholdNotice}
				presentationStyle="overFullScreen"
				statusBarTranslucent
				onRequestClose={onDismissLossThreshold}
			>
				<View style={styles.modalContainer}>
					<Text style={styles.modalText}>
						{lossThresholdNotice ?? ''}
					</Text>
					<Pressable
						style={[styles.modalBtn, styles.qfModalBtn]}
						onPress={onDismissLossThreshold}
					>
						<Text style={styles.modalBtnText}>OK</Text>
					</Pressable>
				</View>
			</Modal>

			<Modal
				visible={bullOffRequired && !lossThresholdNotice}
				presentationStyle="overFullScreen"
				statusBarTranslucent
				onRequestClose={() => {}}
			>
				<View style={styles.modalContainer}>
					<Text style={styles.modalText}>
						Rzut do bulla, kto trafił bliżej?
					</Text>
					{canResolveBullOff ? (
						<>
							<View style={styles.bullBtnsColumn}>
								{bullPlayers.map(({ player: p, index: i }, order) => (
									<Pressable
										key={p?.playerId ?? i}
										style={[styles.bullModalBtn, scoringBusy && styles.countBtnDisabled]}
										disabled={scoringBusy}
										onPress={() => onSelectBullOffWinner?.(i)}
									>
										<Text style={styles.bullOrderLabel}>
											{order === 0 ? '1. rzut do bulla' : `${order + 1}. rzut do bulla`}
										</Text>
										<Text style={styles.modalBtnText} numberOfLines={1}>
											{p?.name ?? 'Gracz'}
										</Text>
									</Pressable>
								))}
							</View>
							<Pressable
								style={[styles.undoVisitBtn, scoringBusy && styles.countBtnDisabled]}
								disabled={scoringBusy}
								onPress={onUndoLastVisit}
							>
								<Text style={styles.modalBtnText}>Cofnij ostatnią kolejkę</Text>
							</Pressable>
						</>
					) : (
						<Text style={styles.modalHint}>
							Host rozstrzyga rzut do bulla.
						</Text>
					)}
				</View>
			</Modal>

			{scoringBusy && !isCheckoutModalVisible && !bullOffRequired && !lossThresholdNotice && (
				<View style={styles.scoringBusyOverlay} pointerEvents="none">
					<ActivityIndicator size="large" color={colors.accent} />
					<Text style={styles.scoringBusyText}>{scoringBusyLabel}</Text>
				</View>
			)}
		</>
	);
}

const styles = StyleSheet.create({
	modalContainer: {
		flex: 1,
		justifyContent: 'center',
		alignItems: 'center',
		backgroundColor: colors.bg,
	},
	leaveButtonWrap: {
		position: 'absolute',
		right: 12,
		zIndex: 20,
	},
	modalText: {
		color: colors.textMuted,
		marginRight: 50,
		marginLeft: 50,
		marginBottom: 30,
		fontSize: 20,
		textAlign: 'center',
	},
	modalBtnsContainer: {
		flexDirection: 'row',
		justifyContent: 'space-around',
		alignItems: 'center',
		width: '100%',
		paddingRight: 50,
		paddingLeft: 50,
	},
	modalBtnsWrap: {
		flexWrap: 'wrap',
		gap: 12,
	},
	qfModalBtnsContainer: {
		flexDirection: 'column',
	},
	modalBtn: {
		width: 120,
		borderRadius: 10,
		borderWidth: 2,
		borderColor: colors.borderMuted,
		justifyContent: 'center',
		alignItems: 'center',
	},
	bullBtnsColumn: {
		width: '100%',
		paddingHorizontal: 50,
		gap: 12,
		alignItems: 'stretch',
	},
	bullModalBtn: {
		borderRadius: 10,
		borderWidth: 2,
		borderColor: colors.borderMuted,
		justifyContent: 'center',
		alignItems: 'center',
		paddingVertical: 4,
	},
	bullOrderLabel: {
		color: colors.accent,
		fontSize: 12,
		fontWeight: '700',
		marginTop: 8,
		textTransform: 'uppercase',
		letterSpacing: 0.4,
	},
	qfModalBtn: {
		marginTop: 30,
	},
	undoVisitBtn: {
		marginTop: 36,
		borderRadius: 10,
		borderWidth: 2,
		borderColor: colors.borderMuted,
		justifyContent: 'center',
		alignItems: 'center',
		paddingHorizontal: 16,
	},
	modalHint: {
		color: colors.textMuted,
		fontSize: 16,
		textAlign: 'center',
		paddingHorizontal: 40,
	},
	countBtnDisabled: {
		opacity: 0.45,
	},
	modalBtnText: {
		color: colors.textMuted,
		paddingTop: 10,
		paddingBottom: 10,
		paddingLeft: 15,
		paddingRight: 15,
		fontSize: 18,
	},
	scoringBusyOverlay: {
		position: 'absolute',
		left: 0,
		right: 0,
		top: 0,
		bottom: 56,
		justifyContent: 'center',
		alignItems: 'center',
		backgroundColor: colors.overlayPurple,
		zIndex: 10,
	},
	scoringBusyText: {
		color: colors.text,
		fontSize: 18,
		marginTop: 14,
		textAlign: 'center',
	},
});
