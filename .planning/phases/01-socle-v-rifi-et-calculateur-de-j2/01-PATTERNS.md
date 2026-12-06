# Phase 1 : Socle vérifié et calculateur de J2 - Carte des patterns

**Cartographié :** 2026-12-06
**Fichiers analysés :** 33 (nouveaux ou modifiés)
**Analogues trouvés :** 14 / 33 (tous côté Python ; l'arbre `web/`, `.github/` et les fichiers de packaging n'ont aucun analogue dans le dépôt)

Tous les analogues cités sont suivis par git (`kuhn_bayes/`, `scripts/`, `tests/`, `README.md`). Aucun miroir gitignoré. Les prototypes de recherche (scratchpad de session) ne sont pas des chemins du dépôt : ils ne sont mentionnés que par renvoi à `01-RESEARCH.md`.

## Classification des fichiers

| Fichier nouveau / modifié | Rôle | Flux de données | Analogue le plus proche | Qualité |
|---|---|---|---|---|
| `kuhn_bayes/model.py` (modifié) | modèle | transformation (énumération, tirage) | lui-même (`outcomes`, `simulate_hand`, `nash_p1`) | exact |
| `kuhn_bayes/decision.py` (nouveau) | service | transformation (calcul exact) | `kuhn_bayes/model.py` (`outcomes`, Fraction) + `estimate.py` (`p1_likelihood`, `posterior_c1`) | role-match |
| `kuhn_bayes/estimate.py` (modifié) | service | batch (EM, Gibbs) | lui-même | exact |
| `scripts/export_fixtures.py` (nouveau) | script / utilitaire | file-I/O, batch | `scripts/exact_probabilities.py` (+ `compare_estimators.py`) | role-match |
| `scripts/exact_probabilities.py` (modifié) | script | requête-réponse CLI | lui-même | exact |
| `scripts/compare_estimators.py` (modifié) | script | batch | lui-même | exact |
| `scripts/gibbs_posterior.py` (modifié) | script | batch | lui-même | exact |
| `tests/test_kuhn.py` (modifié : classes `Validation`, `EMTrace`) | test | - | lui-même (`ExactProbabilities`, `Estimators`) | exact |
| `tests/test_decision.py` (nouveau) | test | - | `tests/test_kuhn.py` | exact |
| `tests/test_fixtures.py` (nouveau) | test | file-I/O | `tests/test_kuhn.py` | role-match |
| `README.md` (modifié) | doc | - | lui-même | exact |
| `pyproject.toml`, `.python-version` (nouveaux) | config | - | aucun | aucun |
| `.github/workflows/ci.yml` (nouveau) | config CI | événementiel | aucun (squelette dans RESEARCH § Scaffold web, CI) | aucun |
| `web/tests/fixtures/*.json` (générés) | fixture | file-I/O | aucun (schéma dans RESEARCH § Fixtures) | aucun |
| `web/src/core/num/{rational,field,rng}.ts` | utilitaire | transformation | aucun (analogue conceptuel : `Fraction` Python) | aucun |
| `web/src/core/bn/factor.ts` | modèle | transformation | aucun (conceptuel : `outcomes` / `p1_likelihood`) | aucun |
| `web/src/core/kuhn/{network,payoff,calculator,presets,sample}.ts` | service | transformation | conceptuel : `model.py` + `decision.py` | partiel |
| `web/src/i18n/{fr,en,t,labels,format}.ts` | utilitaire | transformation | aucun | aucun |
| `web/src/state/{scenario,locale}.svelte.ts` | store | événementiel | aucun | aucun |
| `web/src/ui/*.svelte` (Rules, GameTree, PlayableHand, NetworkFigure, PokerTable, ProfilePicker, BayesTable, EvTable, Frac) | composant | requête-réponse | aucun | aucun |
| `web/tests/*.test.ts` (golden, rational, network, sample, purity, format, i18n, store) | test | file-I/O (fixtures) | conceptuel : `tests/test_kuhn.py` | partiel |
| `web/e2e/*.spec.ts`, `web/scripts/check-dist.mjs`, `web/{package.json,vite.config.ts,tsconfig*.json,index.html,public/.nojekyll}` | config / test e2e | requête-réponse | aucun | aucun |

## Affectation des patterns

### `kuhn_bayes/model.py` (modèle, transformation) : arbre unique, gains, validation

**Analogue :** `kuhn_bayes/model.py` lui-même. Il faut conserver le style et remplacer le double codage.

**En-tête et imports à conserver** (lignes 13-24) :
```python
from __future__ import annotations

import random
from dataclasses import dataclass
from fractions import Fraction
from typing import Iterator, Mapping, Optional

CARDS = ("V", "D", "R")
RANK = {"V": 0, "D": 1, "R": 2}

Prob = float | Fraction
```

**Objet-valeur** (lignes 26-31) : `@dataclass(frozen=True)` + commentaire par champ. `Leaf` et `Decision` du `TREE` suivent ce style (code complet dans RESEARCH § Code Examples, « Arbre de jeu Python »).
```python
@dataclass(frozen=True)
class P1Strategy:
    """CPDs of J1, the opponent whose parameters we want to learn."""

    bet: Mapping[str, Prob]  # theta_c = P(A1 = mise | C1 = c)
    call: Mapping[str, Prob]  # phi_c   = P(A3 = suit | C1 = c, check, J2 mise)
```

**Point d'ajout de la validation D-15** (`nash_p1`, lignes 42-47). Avant `return`, lever `ValueError("alpha must be in [0, 1/3], got …")`. Le test d'appartenance doit accepter `Fraction(1, 3)` et refuser `0.34` :
```python
def nash_p1(alpha: Prob = Fraction(1, 6)) -> P1Strategy:
    """Kuhn (1950) equilibrium family for J1, parameterised by alpha in [0, 1/3]."""
    return P1Strategy(
        bet={"V": alpha, "D": Fraction(0), "R": 3 * alpha},
        call={"V": Fraction(0), "D": alpha + Fraction(1, 3), "R": Fraction(1)},
    )
```

**Code à remplacer par une dérivation du `TREE` (D-16)**, à garder identique en sortie :
- `outcomes` (lignes 84-97) : générateur, ordre historique `mise: suit, couche` puis `check: check, mise: suit, couche`, `deal = Fraction(1, 6)`, 30 lignes dont celles à `p = 0`. Reste un générateur (`Iterator[tuple[...]]`).
- `simulate_hand` (lignes 105-113) : un seul `rng.random()` par décision, dans l'ordre racine vers feuille, tirage `rng.sample(CARDS, 2)` en tête. Le flux aléatoire doit rester identique pour les graines 0, 1, 7.
- `_is_showdown` (lignes 76-81) et `hidden_probability` (lignes 100-102) : peuvent se déduire de `Leaf.folder`.
- `simulate` (lignes 116-118) : `random.Random(seed)` injecté, aucun état global. À garder tel quel.

**Nouveauté `payoff`/`payoffs`** : comptabilité par `ACTION_COST = {"mise": 1, "suit": 1, "check": 0, "couche": 0}` (RESEARCH § Code Examples). Gain de J1 calculé depuis ses propres contributions, pas `-j2` (anti-pattern de RESEARCH).

**Contraintes de couche (CLAUDE.md projet)** : `model.py` ne dépend d'aucun module interne ; pas de réexport dans `__init__.py` (le fichier `kuhn_bayes/__init__.py` est vide, 1 ligne).

---

### `kuhn_bayes/decision.py` (service, transformation exacte)

**Analogue :** `kuhn_bayes/model.py` pour `Fraction`/générateur/dataclass, et `kuhn_bayes/estimate.py` pour la forme « vraisemblance puis posterior ».

**Imports** (copier le style de `estimate.py` ligne 12-18, avec dépendance `model.py` uniquement) :
```python
from __future__ import annotations

from dataclasses import dataclass
from fractions import Fraction
from typing import Optional

from .model import CARDS, ...
```

**Vraisemblance de J1 par carte** (`estimate.py` lignes 23-31) : même structure pour la colonne « vraisemblance » de la table de Bayes. Le décalage à respecter : ici `Fraction` en entrée, pas `float`.
```python
def p1_likelihood(hand: Hand, c: str, theta: Params, phi: Params) -> float:
    p = theta[c] if hand.a1 == "mise" else 1 - theta[c]
    if hand.j1_faces_bet:
        p *= phi[c] if hand.a3 == "suit" else 1 - phi[c]
    return p
```

**Candidats** (`estimate.py` ligne 34-35) : `[c for c in CARDS if c != hand.c2]` donne les deux lignes de la table.

**Signal « impossible »** : remplacer le repli uniforme (`estimate.py` lignes 42-45) par `None`. `bayes_table` renvoie `None` si le total est nul (D-05) ; `best_response` renvoie `None` ; contrat de fixture : branches de probabilité nulle exclues des deux côtés.

**Fonctions attendues** : `bayes_table`, `action_values` (termes par carte, branches φ pour « mise » après check), `best_response` (égalité exacte, `tie`, `margin`), `game_value`. Le calcul de l'EV ne dépend que de φ, jamais de la CPD de J2 (RESEARCH Pitfall 10).

---

### `kuhn_bayes/estimate.py` (service, batch) : None, ValueError, EM avec log-vraisemblance

**Analogue :** lui-même.

**`posterior_c1`** (lignes 38-45) : retour `Optional[dict[str, float]]` ; `em` et `gibbs` lèvent `ValueError` explicite si `None`.
```python
    cands = candidates(hand)
    w = {c: p1_likelihood(hand, c, theta, phi) for c in cands}
    z = sum(w.values())
    if z == 0:  # observation impossible under current params: fall back to uniform
        return {c: 1 / len(cands) for c in cands}   # <- à remplacer par `return None`
    return {c: v / z for c, v in w.items()}
```

**`naive`** (lignes 66-76) : remplacer `nan = float("nan")` et `_ratio(..., nan)` par `None` par paramètre (`MaybeParams`). `_ratio` (lignes 61-63) a déjà le paramètre `default`, qui passera à `None`.

**`em`** (lignes 79-103) : signature à étendre (`tol`), retour `tuple[Params, Params]` remplacé par `EMResult(theta, phi, trace: list[EMStep], converged)`. Le callback `on_iteration(k, theta, phi)` est conservé (ligne 85, 101-102). Boucle à garder :
```python
    for k in range(1, iterations + 1):
        counts = Counts()
        for h in hands:
            for c, q in posterior_c1(h, theta, phi).items():
                counts.add(h, c, q)
        theta = {c: _ratio(counts.bet[c], a, b, theta[c]) for c in CARDS}
        phi = {c: _ratio(counts.call[c], a, b, phi[c]) for c in CARDS}
        if on_iteration:
            on_iteration(k, theta, phi)
```
Log-vraisemblance et log-posterior : formules dans RESEARCH § Refactor Python (EM). Test de monotonie sur `log_posterior`, jamais sur la loglik seule quand a, b > 0.

**`gibbs`** (lignes 106-138) : ajouter en tête de fonction les `ValueError` (`iterations < 1`, `burn_in < 0`, `burn_in >= iterations`, `a <= 0`, `b <= 0`) avant `random.Random(seed)`. Conserver `rng = random.Random(seed)` et le recomptage à chaque balayage.

**Docstrings** : en anglais. Corriger la docstring d'`em` (« Beta(a, b) prior: MAP ») : a et b sont des pseudo-comptages.

---

### `scripts/export_fixtures.py` (script, file-I/O + batch)

**Analogue :** `scripts/exact_probabilities.py` (sortie déterministe, Fraction, argparse) ; forme CLI de `scripts/compare_estimators.py`.

**Squelette de script** (`exact_probabilities.py` lignes 1-17 et 30-31) :
```python
"""Exact probabilities (fractions) of each observable situation under the Nash strategies."""

from __future__ import annotations

import argparse
...
def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--alpha", type=Fraction, default=Fraction(1, 6), help="J1 bluff parameter in [0, 1/3]")
    args = parser.parse_args()
...
if __name__ == "__main__":
    main()
```
À copier : docstring de module = `description`, `main()`, garde `__main__`, lancement par `python3 -m scripts.export_fixtures`. Ajouter `--check` (`action="store_true"`).

**Règles propres à l'export (RESEARCH § Fixtures)** : `json.dumps(obj, sort_keys=True, indent=1, ensure_ascii=False) + "\n"`, écriture binaire LF ; Fraction en `"n/d"` (`"0"`, `"1"` sans dénominateur), flottants en nombres JSON, « pas de donnée » en `null` ; `{"schema": 1, "generator": "scripts/export_fixtures.py", ...}` sans horodatage ni hash ni version de Python ; `--check` compare octet à octet, signale absents et en trop, sortie 1. Chaque invariant (somme nulle, −1/18, monotonie) vérifié avant écriture.

**Gestion d'erreur** : `try/except ValueError as e: parser.error(str(e))` autour de la bibliothèque seulement (voir Patterns partagés).

---

### `scripts/exact_probabilities.py`, `scripts/compare_estimators.py`, `scripts/gibbs_posterior.py` (modifiés)

- `exact_probabilities.py` : `--alpha` (`type=Fraction`, ligne 14) doit produire un message propre hors [0, 1/3] : `type=` argparse qui lève `argparse.ArgumentTypeError`, ou `try/except ValueError` autour de `nash_p1(args.alpha)` (ligne 17) avec `parser.error`.
- `compare_estimators.py` : `fmt` (lignes 11-12) formate `params[c]:.3f` ; avec `naive` → `None`, afficher « pas de donnée ». `em(...)` (ligne 39) ignore le retour, donc l'appel reste valide ; l'appel `th, ph = naive(hands)` (ligne 30) doit suivre le nouveau type.
```python
def fmt(params: dict) -> str:
    return "  ".join(f"{c}={params[c]:.3f}" for c in CARDS)
```
- `gibbs_posterior.py` : appel `gibbs(hands, args.iterations, args.burn_in, *args.prior, seed=args.gibbs_seed)` (ligne 22) enveloppé pour convertir `ValueError` en `parser.error`. Sortie en français, ASCII sans accent comme l'existant (« donnees », « cachee »).

---

### `tests/test_kuhn.py` (modifié), `tests/test_decision.py`, `tests/test_fixtures.py` (nouveaux)

**Analogue :** `tests/test_kuhn.py`.

**Imports et structure** (lignes 1-8) : `unittest` de la stdlib, une classe par sujet, noms `test_<comportement>`, pas de pytest.
```python
import unittest
from fractions import Fraction

from kuhn_bayes.estimate import em, gibbs, naive, posterior_c1, summarize
from kuhn_bayes.model import CARDS, NASH_P2, Hand, hidden_probability, nash_p1, outcomes, simulate
```

**Test de valeurs exactes** (lignes 9-18), modèle pour `test_decision.py` (6 situations de RESEARCH, ex æquo, −1/18) :
```python
    def test_hidden_card_probability(self):
        # 17/108 (J1 mise, J2 couche) + 27/108 (check, J2 mise, J1 couche) = 11/27
        self.assertEqual(hidden_probability(nash_p1(), NASH_P2), Fraction(11, 27))
```

**Fixture de classe partagée** (lignes 33-37), à réutiliser pour `EMTrace` : `setUpClass` simule 10 000 mains une fois.
```python
    @classmethod
    def setUpClass(cls):
        cls.p1 = nash_p1()
        cls.hands = simulate(10_000, cls.p1, seed=0)
```

**À modifier** : ligne 44 `theta, phi = em(self.hands, iterations=200)` devient `result = em(...)` avec `.theta` / `.phi`. Ligne 40 `theta, _ = naive(self.hands)` : reste valide si `naive` garde un tuple. Ajouter `assertRaises(ValueError)` pour α, burn-in, prior ; `assertIsNone` pour `naive` et `posterior_c1`.

**Durée** : `python3 -m unittest` dure 16-20 s ; garder les nouveaux tests rapides (petites simulations, `tol=0` pour les traces de fixture).

---

### `README.md` (modifié)

À mettre à jour (D-15, D-18) : ligne `phi: V=nan` (ligne 57 d'après RESEARCH) à remplacer par « pas de donnée » / `None` ; section sur l'intervalle de φ_R qui exclut 1 ; documentation des fonctions de gains, EV, meilleure réponse, log-vraisemblance, fixtures et `--check`. Ajouter que `a`, `b` de l'EM sont des pseudo-comptages. Relire le fichier avant édition (non lu ici).

---

### Fichiers web et CI (aucun analogue dans le dépôt)

Pour tout `web/`, `.github/workflows/ci.yml`, `pyproject.toml` et `.python-version`, le planificateur utilise `01-RESEARCH.md` comme seule source, sans citer de chemin de prototype comme analogue du dépôt :

| Fichier | Section de RESEARCH à suivre |
|---|---|
| `pyproject.toml`, `.python-version` | § Refactor Python, « Packaging (D-19) » (`[tool.setuptools] packages = ["kuhn_bayes"]`) |
| `.github/workflows/ci.yml` | § Scaffold web, CI, déploiement (3 jobs, SHA épinglées, `concurrency` sur `deploy`) |
| `web/vite.config.ts`, scripts npm, tsconfig | § Scaffold web (`base` via `VITE_BASE`, import depuis `vitest/config`, `tests/**` ajouté à `tsconfig.app.json`) |
| `web/src/core/num/*` | § Moteur TS (`Rational` BigInt, `Field<T>`, `Rng` mulberry32) |
| `web/src/core/bn/factor.ts`, `kuhn/network.ts`, `calculator.ts` | § Pattern 2, § Code Examples (table de Bayes dérivée des facteurs), § Moteur TS |
| `web/src/core/kuhn/payoff.ts` | § Code Examples « Gains calculés depuis les contributions de chaque camp » |
| `web/src/core/kuhn/presets.ts` | § Chiffres exacts, profils D-08 (Nash, Bluffeur, Passif, Trop prudent, Collant, Libre ; pas 1/12) |
| `web/src/i18n/*`, `web/src/state/*` | § Don't Hand-Roll (dictionnaires typés, `satisfies`), Pitfalls 4 et 5 (stores séparés) |
| `web/tests/*.test.ts` | § Validation Architecture ; contrat de fixture dans § Moteur TS (a, b, c) |
| `web/e2e/*`, `web/scripts/check-dist.mjs` | § Scaffold web, « Smoke test sous le sous-chemin » |

Le seul rattachement conceptuel au code existant : tout nombre affiché par l'UI doit venir du moteur, qui doit reproduire en chaînes exactes les valeurs de `outcomes()`, `posterior_c1` et `decision.py` via les fixtures.

## Patterns partagés

### Arithmétique et typage
**Source :** `kuhn_bayes/model.py` lignes 13-23
**S'applique à :** `model.py`, `decision.py`, `export_fixtures.py`
`from __future__ import annotations` en tête, `Fraction` pour l'exact, `float` pour l'estimation, `Optional[X]` (pas `X | None`) dans les signatures, `@dataclass(frozen=True)` pour les objets-valeurs. Réutiliser `CARDS`, `RANK` et les littéraux `"mise"/"check"/"suit"/"couche"` (pas d'énumération).

### Bibliothèque silencieuse, scripts qui impriment
**Source :** `kuhn_bayes/*.py` (aucun `print`) ; `scripts/*.py` (tous les `print`)
**S'applique à :** tout nouveau code de `kuhn_bayes/` (aucun `print` ; observation par callback `on_iteration`) et `scripts/` (sortie en français).

### Aléa injecté
**Source :** `kuhn_bayes/model.py` lignes 116-118 et `estimate.py` ligne 121
```python
rng = random.Random(seed)
```
**S'applique à :** tout tirage (Python) ; côté TS, interface `Rng` injectée, aucun `Math.random` dans `src/core/**`.

### Erreurs : `ValueError` en bibliothèque, `parser.error` en script (nouveau, D-15)
**Source :** à créer ; style des scripts : `argparse.ArgumentParser(description=__doc__)` (`scripts/exact_probabilities.py` ligne 13)
**S'applique à :** `nash_p1`, `gibbs`, `em`, tous les scripts. Pas de `try/except` autour d'une entrée déjà validée par argparse ; un `try/except ValueError as e: parser.error(str(e))` autour de l'appel à la bibliothèque est permis. « Pas de donnée » = `None`, jamais NaN ni repli uniforme.

### Conventions de langue
**Source :** CLAUDE.md projet, docstrings de `model.py`
Identifiants et docstrings en anglais ; vocabulaire du domaine (V/D/R, `mise`/`check`/`suit`/`couche`) conservé ; sortie des scripts et documents de phase en français.

### Tests
**Source :** `tests/test_kuhn.py`
`unittest` seul, découverte par `python3 -m unittest` depuis la racine, comparaisons exactes en `Fraction` avec `assertEqual`, flottants avec `assertAlmostEqual`.

## Aucun analogue trouvé

| Fichier | Rôle | Flux | Raison |
|---|---|---|---|
| `web/**` (tout le moteur TS, UI Svelte, i18n, stores) | divers | divers | Le dépôt ne contient que du Python ; suivre RESEARCH |
| `.github/workflows/ci.yml` | config CI | événementiel | Pas de dossier `.github/` existant |
| `pyproject.toml`, `.python-version` | config | - | Pas de packaging existant |
| `web/tests/fixtures/*.json` | fixture | file-I/O | Générés par `export_fixtures.py`, schéma dans RESEARCH § Fixtures |
| `scripts/check-dist.mjs` (dans `web/scripts/`), `web/e2e/*.spec.ts` | test e2e | requête-réponse | Aucun test navigateur ni Node existant |

## Métadonnées

**Périmètre de recherche des analogues :** `kuhn_bayes/`, `scripts/`, `tests/`, `README.md`, racine du dépôt (`git ls-files`, absence de `.github/` et de `web/`)
**Fichiers lus :** `model.py`, `estimate.py`, `compare_estimators.py`, `exact_probabilities.py`, `gibbs_posterior.py`, `tests/test_kuhn.py`, CONTEXT.md, RESEARCH.md
**Non lu :** `README.md` (à lire avant l'édition D-18)
**Date d'extraction :** 2026-12-06
