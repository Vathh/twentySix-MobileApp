import React, { useEffect, useState } from 'react';
import {
	ActivityIndicator,
	Pressable,
	StyleSheet,
	Text,
	TextInput,
	View,
} from 'react-native';
import useAuth from '../../hooks/useAuth';
import {
	createOrganizationTournament,
	createSeasonTournament,
	updateTournament,
} from '../../helpers/tournamentManageApi';
import { colors } from '../../theme/colors';

const VISIBILITY_OPTIONS = [
	{ value: 'public', label: 'Publiczny' },
	{ value: 'organization', label: 'Tylko organizacja' },
	{ value: 'invite_only', label: 'Tylko zaproszeni' },
];

const CreateTournamentScreen = ({ navigation, route }) => {
	const { auth } = useAuth();
	const organizationId = route.params?.organizationId ?? null;
	const seasonId = route.params?.seasonId ?? null;
	const tournamentId = route.params?.tournamentId ?? null;
	const editing = tournamentId != null;
	const canEditDate = !editing || route.params?.canEditDate !== false;
	const [name, setName] = useState(route.params?.name ?? '');
	const [date, setDate] = useState(route.params?.date ?? '');
	const [description, setDescription] = useState(route.params?.description ?? '');
	const [visibility, setVisibility] = useState(route.params?.visibility ?? 'public');
	const [error, setError] = useState('');
	const [loading, setLoading] = useState(false);

	useEffect(() => {
		navigation.setOptions({ title: editing ? 'Edytuj turniej' : 'Nowy turniej' });
	}, [editing, navigation]);

	const submit = async () => {
		const trimmed = name.trim();
		if (!trimmed) {
			setError('Podaj nazwę turnieju');
			return;
		}
		if (trimmed.length > 25) {
			setError('Nazwa może mieć najwyżej 25 znaków');
			return;
		}
		if (canEditDate && !/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
			setError('Data w formacie RRRR-MM-DD');
			return;
		}

		setLoading(true);
		setError('');
		const desc = description.trim();
		const body = {
			name: trimmed,
			description: desc === '' ? null : desc,
			visibility,
			...(canEditDate ? { date: date.trim() } : {}),
		};
		const result = editing
			? await updateTournament(auth?.accessToken, tournamentId, body)
			: seasonId
				? await createSeasonTournament(auth?.accessToken, seasonId, body)
				: await createOrganizationTournament(auth?.accessToken, organizationId, body);
		setLoading(false);
		if (!result.ok) {
			setError(result.message);
			return;
		}
		if (editing) {
			navigation.goBack();
			return;
		}
		navigation.replace('TournamentDetail', { id: result.data.id });
	};

	return (
		<View style={styles.container}>
			<Text style={styles.lead}>
				{editing
					? (canEditDate
						? 'Nazwa, opis, widoczność i data rozgrywek.'
						: 'Po starcie można zmienić nazwę, opis i widoczność. Datę zmienisz po anulowaniu rozgrywek.')
					: seasonId
						? 'Turniej zostanie dodany do tego sezonu.'
						: 'Turniej jednorazowy. Nie wchodzi do żadnego sezonu.'}
			</Text>
			<TextInput
				style={styles.input}
				placeholder="Nazwa turnieju"
				placeholderTextColor={colors.placeholder}
				value={name}
				onChangeText={setName}
				maxLength={25}
				editable={!loading}
			/>
			{canEditDate ? (
				<TextInput
					style={styles.input}
					placeholder="Data RRRR-MM-DD"
					placeholderTextColor={colors.placeholder}
					value={date}
					onChangeText={setDate}
					autoCapitalize="none"
					editable={!loading}
				/>
			) : (
				<Text style={styles.lockedDate}>Data rozgrywek: {date || '—'}</Text>
			)}
			<TextInput
				style={[styles.input, styles.descriptionInput]}
				placeholder="Opis (np. link do transmisji)"
				placeholderTextColor={colors.placeholder}
				value={description}
				onChangeText={setDescription}
				maxLength={2000}
				multiline
				textAlignVertical="top"
				editable={!loading}
			/>
			<Text style={styles.fieldLabel}>Widoczność</Text>
			<View style={styles.visibilityRow}>
				{VISIBILITY_OPTIONS.map((option) => {
					const selected = visibility === option.value;
					return (
						<Pressable
							key={option.value}
							style={[styles.visibilityChip, selected && styles.visibilityChipSelected]}
							onPress={() => setVisibility(option.value)}
							disabled={loading}
						>
							<Text
								style={[
									styles.visibilityChipText,
									selected && styles.visibilityChipTextSelected,
								]}
							>
								{option.label}
							</Text>
						</Pressable>
					);
				})}
			</View>
			<Text style={styles.hint}>
				Niepubliczne turnieje nie pojawiają się w katalogu dla obcych i nie liczą się do oficjalnych statystyk.
			</Text>
			{error ? <Text style={styles.error}>{error}</Text> : null}
			<Pressable style={styles.button} onPress={submit} disabled={loading}>
				{loading ? (
					<ActivityIndicator color={colors.onAccent} />
				) : (
					<Text style={styles.buttonText}>{editing ? 'Zapisz' : 'Stwórz turniej'}</Text>
				)}
			</Pressable>
		</View>
	);
};

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: colors.bg, padding: 24 },
	lead: { color: colors.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 16 },
	descriptionInput: {
		minHeight: 96,
		paddingTop: 12,
	},
	input: {
		backgroundColor: colors.bgElevated,
		borderWidth: 1,
		borderColor: colors.border,
		borderRadius: 8,
		color: colors.text,
		paddingHorizontal: 14,
		paddingVertical: 12,
		marginBottom: 12,
		fontSize: 16,
	},
	fieldLabel: {
		color: colors.textMuted,
		fontSize: 13,
		fontWeight: '600',
		marginBottom: 8,
	},
	visibilityRow: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 8,
		marginBottom: 8,
	},
	visibilityChip: {
		borderWidth: 1,
		borderColor: colors.border,
		borderRadius: 8,
		paddingHorizontal: 12,
		paddingVertical: 8,
		backgroundColor: colors.bgElevated,
	},
	visibilityChipSelected: {
		borderColor: colors.accent,
		backgroundColor: colors.accent,
	},
	visibilityChipText: {
		color: colors.text,
		fontSize: 13,
		fontWeight: '600',
	},
	visibilityChipTextSelected: {
		color: colors.onAccent,
	},
	hint: {
		color: colors.textMuted,
		fontSize: 12,
		lineHeight: 18,
		marginBottom: 12,
	},
	lockedDate: { color: colors.textMuted, fontSize: 15, marginBottom: 16 },
	error: { color: colors.dangerText, marginBottom: 12, fontSize: 14 },
	button: {
		backgroundColor: colors.accent,
		borderRadius: 8,
		paddingVertical: 12,
		alignItems: 'center',
	},
	buttonText: { color: colors.onAccent, fontWeight: '700', fontSize: 16 },
});

export default CreateTournamentScreen;
