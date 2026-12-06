# kuhn-poker-bayes

Apprendre la stratégie d'un adversaire au **Kuhn poker** avec les réseaux bayésiens,
en suivant Koller & Friedman, *Probabilistic Graphical Models* (2009) :
ch. 17 (estimation des paramètres) et ch. 19 (données partiellement observées).

Python 3.11, bibliothèque standard uniquement.

## Le problème

- 3 cartes : Valet (V) < Dame (D) < Roi (R). 2 joueurs, ante de 1 chacun.
- J1 mise ou checke. Après une mise, J2 suit ou se couche. Après un check, J2 checke
  ou mise, et J1 suit ou se couche.
- On joue **J2** et on veut apprendre les CPD de J1, supposé stationnaire :
  - θ_c = P(J1 mise | C1 = c)
  - φ_c = P(J1 suit | C1 = c, check puis mise de J2)
- La carte de J1 n'est **visible qu'à l'abattage** : si quelqu'un se couche, elle
  reste cachée (11/27 ≈ 41 % des donnes à l'équilibre).

Réseau bayésien : `C1 → C2` (tirage sans remise), `C1 → A1`, `(C2, A1) → A2`,
`(C1, A1, A2) → A3`. Données simulées avec J1 à l'équilibre de Nash de Kuhn
(α = 1/6 : θ = V 1/6, D 0, R 1/2 ; φ = V 0, D 1/2, R 1) et J2 à l'équilibre.

## Estimateurs (`kuhn_bayes/estimate.py`)

| Méthode | Principe |
|---|---|
| `naive` | Comptage sur les seules donnes révélées. **Biaisé** : θ_R estimé à 1/7 au lieu de 1/2, φ toujours 1 (on ne voit la carte que quand J1 suit). |
| `em` | Les données manquent au hasard (MAR) → maximum de vraisemblance par EM. Étape E : q_m(c) ∝ P(actions de J1 \| c). Étape M : comptages fractionnaires N̄₁/N̄. Avec un prior Beta(a, b) : MAP. |
| `gibbs` | Loi a posteriori bayésienne : on tire les cartes cachées selon q_m, puis chaque paramètre selon Beta(a + N₁, b + N₀). Les comptages sont **recalculés** à chaque passage, jamais cumulés. |

## Lancer

```bash
python3 -m unittest -v                 # tests
python3 -m scripts.exact_probabilities # probabilités exactes de chaque situation (fractions)
python3 -m scripts.compare_estimators  # naïf vs EM, trace de convergence
python3 -m scripts.gibbs_posterior     # moyennes et intervalles de crédibilité à 95 %
```

Chaque script accepte `--help` (nombre de donnes, graine, prior…).

## Résultats de référence

Probabilités exactes (α = 1/6) :

```
P(mise -> couche)          = 17/108
P(check -> mise -> couche) = 27/108
P(carte J1 cachée)         = 11/27 ≈ 0,407
```

Naïf vs EM, 10 000 donnes :

```
vrai   theta: V=0.167  D=0.000  R=0.500   phi: V=0.000  D=0.500  R=1.000
naif   theta: V=0.215  D=0.000  R=0.142   phi: V=nan    D=1.000  R=1.000
EM 200 theta: V=0.166  D=0.000  R=0.501   phi: V=0.000  D=0.486  R=1.000
```

Gibbs, 2 000 donnes, prior Beta(1, 1) :

```
param      vrai  moyenne   IC 95%
theta_V   0.167    0.187   [0.154 ; 0.221]
theta_R   0.500    0.469   [0.429 ; 0.510]
phi_R     1.000    0.887   [0.718 ; 0.994]   ← situation rare : forte incertitude
```
