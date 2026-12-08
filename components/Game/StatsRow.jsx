import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { scaleSize } from '../../theme/uiScale';

const StatsRow = ({ title, player1Value, player2Value }) => {
	const display = (v) => (v == null || v === '' ? '-' : String(v));

	return (
		<View style={styles.row}>
			<Text style={styles.value}>{display(player1Value)}</Text>
			<Text style={styles.label} numberOfLines={2}>
				{title}
			</Text>
			<Text style={styles.value}>{display(player2Value)}</Text>
		</View>
	);
};

const styles = StyleSheet.create({
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		marginHorizontal: scaleSize(12),
		marginBottom: scaleSize(6),
		paddingVertical: scaleSize(12),
		paddingHorizontal: scaleSize(12),
		borderRadius: scaleSize(12),
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.border,
		gap: scaleSize(8),
	},
	label: {
		flex: 1.4,
		textAlign: 'center',
		color: colors.textSecondary,
		fontSize: scaleSize(13),
		fontWeight: '600',
	},
	value: {
		flex: 1,
		textAlign: 'center',
		color: colors.text,
		fontSize: scaleSize(16),
		fontWeight: '800',
		fontVariant: ['tabular-nums'],
	},
});

export default StatsRow;
