---
name: ciasto
description: >-
  Rytuał końca dnia twentySix (algorytm CIASTO): aktualizacja mapy ekranów,
  sync JSON web↔mobile, dopisanie UNRELEASED, commity i push obu repo. Używaj
  gdy użytkownik mówi CIASTO, „wykonaj algorytm CIASTO”, „kończymy na dziś”,
  end-of-day wrap-up albo prosi o domknięcie dnia pracy (mapa + changelog bufor
  + commit + push).
---

# CIASTO — koniec dnia twentySix

Pełna instrukcja: `twentysix-backend/.cursor/skills/ciasto/SKILL.md`.

**Zawsze najpierw przeczytaj ten plik SKILL w backendzie i wykonaj checklistę stamtąd.**

Trigger: **CIASTO**, „wykonaj algorytm CIASTO”, „kończymy na dziś”.

Sync mapy z katalogu mobile:

```bash
npm run sync:screen-map
```

Wydanie (changelog → AAB / serwer): skill **UPDATE**, nie CIASTO.
