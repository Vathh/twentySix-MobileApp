import React, { useMemo, useState } from 'react';
import {
	Alert,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import screenMap from '../../helpers/dev/screen-map.json';
import { jumpToScreen } from '../../helpers/dev/jumpToScreen';
import { colors } from '../../theme/colors';
import { scaleSize } from '../../theme/uiScale';

const FILTERS = [
	{ key: 'mobile', label: 'Mobile' },
	{ key: 'web', label: 'Web' },
	{ key: 'all', label: 'Wszystkie' },
];

/** Dev Jump: lista powierzchni z screen-map.json + skok do jumpable ekranów. */
const DevScreenMapScreen = ({ navigation }) => {
	const [platform, setPlatform] = useState('mobile');
	const [query, setQuery] = useState('');

	const surfaces = useMemo(() => {
		const q = query.trim().toLowerCase();
		return (screenMap.surfaces || []).filter((s) => {
			if (platform !== 'all' && s.platform !== platform) {
				return false;
			}
			if (!q) {
				return true;
			}
			const hay = [s.id, s.title, s.screen, s.route, s.entry, s.group]
				.filter(Boolean)
				.join(' ')
				.toLowerCase();
			return hay.includes(q);
		});
	}, [platform, query]);

	const grouped = useMemo(() => {
		const map = new Map();
		for (const surface of surfaces) {
			const key = `${surface.platform} · ${surface.group || 'Inne'}`;
			if (!map.has(key)) {
				map.set(key, []);
			}
			map.get(key).push(surface);
		}
		return [...map.entries()];
	}, [surfaces]);

	const onJump = (surface) => {
		if (surface.platform !== 'mobile') {
			Alert.alert(
				'Web',
				`Otwórz w przeglądarce (local):\n/dev/screen-map\n\n${surface.route || surface.title}`,
			);
			return;
		}

		const result = jumpToScreen(navigation, surface);
		if (!result.ok) {
			Alert.alert(surface.title, result.reason);
		}
	};

	return (
		<ScrollView
			style={styles.scroll}
			contentContainerStyle={styles.content}
			keyboardShouldPersistTaps="handled"
		>
			<Text style={styles.meta}>
				v{screenMap.version} · {screenMap.updated} · {surfaces.length} widoków
			</Text>
			<Text style={styles.hint}>
				Źródło: helpers/dev/screen-map.json (sync z backend docs/screen-map.json). Jump działa
				tylko dla jumpable bez wymaganych params.
			</Text>

			<View style={styles.filters}>
				{FILTERS.map((f) => {
					const active = platform === f.key;
					return (
						<Pressable
							key={f.key}
							onPress={() => setPlatform(f.key)}
							style={[styles.filterChip, active && styles.filterChipActive]}
							accessibilityRole="button"
							accessibilityState={{ selected: active }}
						>
							<Text style={[styles.filterText, active && styles.filterTextActive]}>
								{f.label}
							</Text>
						</Pressable>
					);
				})}
			</View>

			<TextInput
				value={query}
				onChangeText={setQuery}
				placeholder="Szukaj (id, tytuł, screen…)"
				placeholderTextColor={colors.textDim}
				style={styles.search}
				autoCapitalize="none"
				autoCorrect={false}
				clearButtonMode="while-editing"
			/>

			{grouped.map(([groupName, items]) => (
				<View key={groupName} style={styles.group}>
					<Text style={styles.groupTitle}>{groupName}</Text>
					{items.map((surface, index) => {
						const canJump =
							surface.platform === 'mobile' &&
							surface.jumpable &&
							!surface.params_required &&
							!!surface.screen;
						const last = index === items.length - 1;
						return (
							<Pressable
								key={surface.id}
								onPress={() => onJump(surface)}
								style={({ pressed }) => [
									styles.row,
									pressed && styles.rowPressed,
									!last && styles.rowDivider,
								]}
								accessibilityRole="button"
								accessibilityLabel={surface.title}
							>
								<View style={styles.rowBody}>
									<View style={styles.rowTop}>
										<Text style={styles.rowTitle}>{surface.title}</Text>
										{surface.params_required ? (
											<Text style={styles.badge}>params</Text>
										) : null}
									</View>
									<Text style={styles.rowId}>{surface.id}</Text>
									<Text style={styles.rowMeta}>
										{surface.screen
											? `${surface.screen}${surface.tab ? ` · tab ${surface.tab}` : ''}`
											: surface.route || '—'}
									</Text>
									<Text style={styles.rowEntry}>{surface.entry}</Text>
								</View>
								<Ionicons
									name={canJump ? 'play-circle-outline' : 'information-circle-outline'}
									size={scaleSize(20)}
									color={canJump ? colors.accent : colors.textDim}
								/>
							</Pressable>
						);
					})}
				</View>
			))}

			{grouped.length === 0 ? (
				<Text style={styles.empty}>Nic nie pasuje do filtra.</Text>
			) : null}
		</ScrollView>
	);
};

const styles = StyleSheet.create({
	scroll: {
		flex: 1,
		backgroundColor: colors.bg,
	},
	content: {
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 40,
	},
	meta: {
		fontSize: 12,
		color: colors.textDim,
		fontWeight: '600',
	},
	hint: {
		marginTop: 6,
		marginBottom: 14,
		fontSize: 13,
		lineHeight: 18,
		color: colors.textMuted,
	},
	filters: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 8,
		marginBottom: 12,
	},
	filterChip: {
		borderWidth: 1,
		borderColor: colors.border,
		borderRadius: 10,
		paddingHorizontal: 12,
		paddingVertical: 8,
	},
	filterChipActive: {
		borderColor: colors.accent,
		backgroundColor: colors.accentMuted,
	},
	filterText: {
		fontSize: 13,
		fontWeight: '600',
		color: colors.textMuted,
	},
	filterTextActive: {
		color: colors.accent,
	},
	search: {
		borderWidth: 1,
		borderColor: colors.border,
		backgroundColor: colors.bgElevated,
		borderRadius: 10,
		paddingHorizontal: 12,
		paddingVertical: 10,
		color: colors.text,
		fontSize: 15,
		marginBottom: 16,
	},
	group: {
		marginBottom: 16,
		borderWidth: 1,
		borderColor: colors.border,
		borderRadius: 12,
		backgroundColor: colors.bgElevated,
		overflow: 'hidden',
	},
	groupTitle: {
		paddingHorizontal: 12,
		paddingVertical: 10,
		fontSize: 12,
		fontWeight: '700',
		letterSpacing: 0.6,
		textTransform: 'uppercase',
		color: colors.accent,
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: colors.border,
	},
	row: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		paddingHorizontal: 12,
		paddingVertical: 12,
	},
	rowPressed: {
		backgroundColor: colors.bgElevatedHover,
	},
	rowDivider: {
		borderBottomWidth: StyleSheet.hairlineWidth,
		borderBottomColor: colors.border,
	},
	rowBody: {
		flex: 1,
		minWidth: 0,
	},
	rowTop: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
		flexWrap: 'wrap',
	},
	rowTitle: {
		fontSize: 15,
		fontWeight: '600',
		color: colors.text,
	},
	badge: {
		fontSize: 10,
		fontWeight: '700',
		color: colors.danger,
		textTransform: 'uppercase',
	},
	rowId: {
		marginTop: 2,
		fontSize: 11,
		color: colors.textDim,
	},
	rowMeta: {
		marginTop: 2,
		fontSize: 12,
		color: colors.textMuted,
	},
	rowEntry: {
		marginTop: 4,
		fontSize: 13,
		color: colors.textMuted,
	},
	empty: {
		textAlign: 'center',
		color: colors.textMuted,
		marginTop: 24,
	},
});

export default DevScreenMapScreen;
