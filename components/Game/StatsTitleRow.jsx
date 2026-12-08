import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme/colors';
import { scaleSize } from '../../theme/uiScale';

const StatsTitleRow = ({ title }) => {
	return (
		<View style={styles.row}>
			<Text style={styles.title}>{title}</Text>
		</View>
	);
};

const styles = StyleSheet.create({
	row: {
		paddingHorizontal: scaleSize(14),
		paddingTop: scaleSize(16),
		paddingBottom: scaleSize(8),
	},
	title: {
		color: colors.accent,
		fontSize: scaleSize(11),
		fontWeight: '800',
		letterSpacing: 1.2,
		textTransform: 'uppercase',
		textAlign: 'center',
	},
});

export default StatsTitleRow;
