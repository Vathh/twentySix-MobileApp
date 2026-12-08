import React, { useEffect, useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { buildH2hLegVisitRows } from '../../helpers/gameScoring/buildH2hLegVisitRows';
import { colors } from '../../theme/colors';
import { getUiScale, scaleSize } from '../../theme/uiScale';

const HEADERS = ['Rzucone', 'Pozostało', 'Lotki', 'Pozostało', 'Rzucone'];
const VISIBLE_ROWS = 2;

const cellKeys = [
	'leftThrown',
	'leftRemaining',
	'darts',
	'rightRemaining',
	'rightThrown',
];

function cellBust(row, key) {
	return (
		(key === 'leftThrown' && row.leftBust) ||
		(key === 'rightThrown' && row.rightBust)
	);
}

const H2hLegVisitTable = ({ visits, leftPlayerId, rightPlayerId, dense = false }) => {
	const rows = useMemo(
		() => buildH2hLegVisitRows(visits, leftPlayerId, rightPlayerId),
		[visits, leftPlayerId, rightPlayerId],
	);
	const phoneDense = dense && getUiScale() <= 1;
	const scrollRef = useRef(null);

	// Stała wysokość wiersza = ta sama wartość w stylu i w maxHeight (żeby było widać dokładnie 2).
	const dataRowHeight = phoneDense ? scaleSize(34) : 52;
	const visibleRowCount = Math.min(Math.max(rows.length, 0), VISIBLE_ROWS);
	const scrollMaxHeight = dataRowHeight * visibleRowCount;

	// buildH2hLegVisitRows: najnowsze na górze — trzymaj offset 0 (nie scrollToEnd).
	useEffect(() => {
		scrollRef.current?.scrollTo({ y: 0, animated: false });
	}, [rows.length, rows[0]?.key]);

	return (
		<View style={styles.wrap}>
			<View style={[styles.headerRow, phoneDense && styles.headerRowDense]}>
				{HEADERS.map((label, index) => (
					<Text
						key={`${label}-${index}`}
						style={[
							styles.headerCell,
							phoneDense && styles.headerCellDense,
							index === 2 && styles.headerCenterCol,
						]}
						numberOfLines={1}
						adjustsFontSizeToFit
						minimumFontScale={0.7}
					>
						{label}
					</Text>
				))}
			</View>
			{visibleRowCount > 0 ? (
				<ScrollView
					ref={scrollRef}
					style={{ height: scrollMaxHeight }}
					contentContainerStyle={styles.scrollContent}
					nestedScrollEnabled
					showsVerticalScrollIndicator={rows.length > VISIBLE_ROWS}
					onContentSizeChange={() => {
						scrollRef.current?.scrollTo({ y: 0, animated: false });
					}}
				>
					{rows.map((row) => (
						<View
							key={row.key}
							style={[styles.dataRow, { height: dataRowHeight }]}
						>
							{cellKeys.map((key, index) => (
								<Text
									key={key}
									style={[
										styles.dataCell,
										phoneDense && styles.dataCellDense,
										index === 2 && styles.dartsCell,
										cellBust(row, key) && styles.bustCell,
									]}
									numberOfLines={1}
									adjustsFontSizeToFit
									minimumFontScale={0.75}
								>
									{row[key]}
								</Text>
							))}
						</View>
					))}
				</ScrollView>
			) : null}
		</View>
	);
};

const styles = StyleSheet.create({
	wrap: {
		flexGrow: 0,
		flexShrink: 0,
		width: '100%',
	},
	headerRow: {
		flexDirection: 'row',
		alignItems: 'center',
		paddingHorizontal: 4,
		paddingVertical: 6,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: colors.border,
		backgroundColor: colors.bgDeep,
	},
	headerRowDense: {
		paddingVertical: 4,
	},
	headerCell: {
		flex: 1,
		textAlign: 'center',
		fontSize: 10,
		fontWeight: '600',
		color: colors.textDim,
		textTransform: 'uppercase',
		letterSpacing: 0.3,
	},
	headerCellDense: {
		fontSize: 9,
	},
	headerCenterCol: {
		flex: 0.7,
	},
	scrollContent: {
		flexGrow: 0,
	},
	dataRow: {
		flexDirection: 'row',
		alignItems: 'center',
		paddingHorizontal: 4,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: colors.border,
	},
	dataCell: {
		flex: 1,
		textAlign: 'center',
		fontSize: 28,
		fontWeight: '700',
		fontVariant: ['tabular-nums'],
		color: colors.textSecondary,
	},
	dataCellDense: {
		fontSize: scaleSize(18),
	},
	dartsCell: {
		flex: 0.7,
		color: colors.accent,
		fontWeight: '700',
	},
	bustCell: {
		color: colors.dangerAlt,
	},
});

export default H2hLegVisitTable;
