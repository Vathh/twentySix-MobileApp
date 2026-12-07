import { colors } from '../theme/colors';

export const VISIBILITY_STYLES = {
	organization: {
		bg: colors.accentMuted,
		text: colors.accent,
	},
	invite_only: {
		bg: colors.accentMuted,
		text: colors.accent,
	},
};

/**
 * @param {{ visibility?: string|null, visibilityLabel?: string|null, visibilityBadgeLabel?: string|null }} tournament
 * @returns {{ label: string, style: { bg: string, text: string } }|null}
 */
export function visibilityBadge(tournament) {
	if (!tournament) {
		return null;
	}
	const visibility = tournament.visibility || 'public';
	if (visibility === 'public') {
		return null;
	}
	const label =
		tournament.visibilityBadgeLabel
		|| tournament.visibilityLabel
		|| (visibility === 'organization' ? 'Tylko organizacja' : 'Tylko zaproszeni');
	return {
		label,
		style: VISIBILITY_STYLES[visibility] ?? VISIBILITY_STYLES.organization,
	};
}
