import { StyleSheet } from 'react-native';
import { colors } from '../../theme/colors';
import { scaleSize } from '../../theme/uiScale';

export const gameScoringScreenStyles = StyleSheet.create({
	container: {
		flex: 1,
		flexDirection: 'column',
		backgroundColor: colors.bg,
	},
	presenceBanner: {
		backgroundColor: colors.errorBannerBg,
		paddingVertical: scaleSize(8),
		paddingHorizontal: scaleSize(16),
		marginHorizontal: scaleSize(12),
		marginBottom: scaleSize(6),
		borderRadius: scaleSize(10),
		borderWidth: 1,
		borderColor: 'rgba(239,68,68,0.35)',
	},
	presenceBannerText: {
		color: colors.errorBannerText,
		fontSize: scaleSize(13),
		textAlign: 'center',
		marginVertical: 2,
		fontWeight: '600',
	},
	navigationContainer: {
		flexDirection: 'row',
		marginHorizontal: scaleSize(12),
		marginTop: scaleSize(8),
		marginBottom: scaleSize(4),
		padding: scaleSize(4),
		borderRadius: scaleSize(12),
		backgroundColor: colors.bgDeep,
		borderWidth: 1,
		borderColor: colors.border,
		gap: scaleSize(4),
	},
	navigationBtn: {
		flex: 1,
		justifyContent: 'center',
		alignItems: 'center',
		paddingVertical: scaleSize(10),
		paddingHorizontal: scaleSize(6),
		borderRadius: scaleSize(9),
	},
	selectedNavigationBtn: {
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.accentBorder,
	},
	navigationBtnText: {
		fontSize: scaleSize(15),
		fontWeight: '600',
		color: colors.textDim,
		letterSpacing: 0.2,
	},
	selectedNavigationBtnText: {
		color: colors.accent,
		fontWeight: '700',
	},
	counterHost: {
		flex: 1,
		minHeight: 0,
	},
	ffaShellTitleWrap: {
		paddingHorizontal: scaleSize(12),
		paddingTop: scaleSize(10),
		paddingBottom: scaleSize(4),
	},
	ffaShellTitle: {
		color: colors.textMuted,
		textAlign: 'center',
		fontSize: scaleSize(12),
		fontWeight: '700',
		letterSpacing: 1.1,
		textTransform: 'uppercase',
	},
	ffaSpectatorWrap: {
		marginHorizontal: scaleSize(12),
		marginBottom: scaleSize(8),
		paddingVertical: scaleSize(12),
		paddingHorizontal: scaleSize(14),
		borderRadius: scaleSize(12),
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.border,
	},
	ffaSpectatorText: {
		color: colors.textSecondary,
		textAlign: 'center',
		fontSize: scaleSize(14),
		fontWeight: '600',
		lineHeight: scaleSize(20),
	},
});
