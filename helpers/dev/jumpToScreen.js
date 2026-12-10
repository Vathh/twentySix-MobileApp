/**
 * Dev Jump: nawigacja do ekranu z screen-map.json.
 * Działa z zagnieżdżonych tabów (Konto / Graj / …).
 */

export function jumpToScreen(navigation, surface) {
	if (!surface?.screen) {
		return { ok: false, reason: 'Brak nazwy screen — to nie jest osobny stack screen.' };
	}

	if (surface.params_required || surface.jumpable === false) {
		return {
			ok: false,
			reason: surface.note || surface.entry || 'Ten widok wymaga parametrów albo innego trybu auth.',
		};
	}

	const params = surface.params && typeof surface.params === 'object' ? surface.params : undefined;

	try {
		if (surface.root) {
			const parent = navigation.getParent?.();
			const root = parent?.getParent?.() ?? parent ?? navigation;
			root.navigate(surface.screen, params);
			return { ok: true };
		}

		if (surface.tab) {
			navigation.navigate(surface.tab, {
				screen: surface.screen,
				params,
			});
			return { ok: true };
		}

		navigation.navigate(surface.screen, params);
		return { ok: true };
	} catch (error) {
		return {
			ok: false,
			reason: error?.message || 'Nie udało się otworzyć ekranu.',
		};
	}
}
