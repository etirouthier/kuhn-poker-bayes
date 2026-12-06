# Domain Pitfalls

**Domain:** Interactive, bilingual (FR/EN) static explorable explanation of Bayesian networks on Kuhn poker (exact inference, missing-data estimation, online Bayesian learning with bandit-style agents), shipped on GitHub Pages, with an existing Python reference library.
**Researched:** 2026-12-06
**Overall confidence:** HIGH for the statistical and game-theoretic pitfalls (derived from the model, and the key ones were reproduced by running the existing `kuhn_bayes` code). MEDIUM for deployment and i18n items (known practice, one web check on GitHub Pages headers and Jekyll, not exhaustively verified).

Phase names below are a **suggested** vocabulary, to be mapped onto the roadmap:

- **P0 Reference and contracts**: extend the Python reference, single game tree, golden fixtures.
- **P1 Engine**: browser engine (game, inference, estimators, PRNG).
- **P2 Module 1**: inference, VE, clique tree.
- **P3 Module 2**: offline estimation and match.
- **P4 Module 3**: online learning and agents.
- **P5 Ship**: i18n, GitHub Pages, accessibility, polish.

## Empirical findings from running the existing code (this session)

These were run against `kuhn_bayes/` at HEAD, in a scratch directory, and are quoted in the pitfalls below.

| Check | Result | Consequence |
|-------|--------|-------------|
| J1 expected payoff, Nash J1 (alpha = 0, 1/6, 1/3) vs Nash J2, with ante 1 and the payoffs below | **-1/18 for every alpha** | Use as a hard invariant test. Also: Nash J1 is not exploitable, so J2's oracle gain equals the Nash gain (see Pitfall 11). |
| 40 replicates of 2000 hands, Gibbs 800 sweeps, 95% equal-tailed interval, true value at Nash boundary | Truth excluded **40/40** for theta_D (true 0), phi_V (true 0), phi_R (true 1). Interior values: theta_V 1/40, theta_R 5/40, phi_D 2/40. | The "phi_R CI excludes the truth" known issue is **not a sampler bug**. It is a structural property of a Beta posterior on (0,1) and a truth at 0 or 1 (Pitfall 1). |
| Hands that inform phi in a 2000-hand Nash dataset | 757 hands face a bet after check, of which 486 are hidden. Under Nash J2, J2 bets with R 616 times and with V 141 times, **never with D**. Only the V-bluff hands (about 141) can inform phi_R, and about a third of those have J1 = R. | The effective sample size for phi_R is about 50, out of 2000 hands (Pitfall 9). |
| EM at 2000 Nash hands | EM converges to phi_R about 0.92 (true 1.0), theta_D to 0.0000 within 25 iterations | MLE is an interior point or a boundary point depending on the data. Do not hard-code "converged after N iterations". |

Payoff convention used for the check (net chips for J1, ante 1 each): bet then fold, J1 +1; bet then call, J1 +-2; check-check, J1 +-1; check, J2 bets, J1 folds, J1 -1; check, J2 bets, J1 calls, J1 +-2.

---

## Critical Pitfalls

Mistakes that cause a rewrite, a wrong number on screen, or a broken core promise ("a false animation is worse than none").

### Pitfall 1: Treating "the credible interval excludes the true value" as a bug (or "fixing" it by tuning)

**What goes wrong:** At Nash, three of the six parameters sit on the boundary: theta_D = 0, phi_V = 0, phi_R = 1. A Beta(a + n_yes, b + n_no) posterior has support (0,1) open, with both shape parameters >= 1 under any proper prior. Any equal-tailed 95% interval is strictly inside (0,1). A truth of exactly 0 or 1 is therefore excluded every time (measured 40/40). The team sees "phi_R CI excludes 1.0", suspects the sampler, and either "fixes" the sampler or loosens the test until it passes.
**Why it happens:** Frequentist coverage language ("95% of intervals contain the truth") applied to a Bayesian credible interval, with the truth at a point of prior probability zero. Also, the reference README output was read as one sample, not as a distribution over replicates.
**Consequences:** (a) Wasted effort on a non-bug while a real mixing issue (if any) stays unseen. (b) The UI shows a "truth" marker outside the interval and the learner concludes the method is broken. (c) A coverage test written against Nash parameters fails permanently, or passes only after weakening.
**Prevention:**
- Test calibration with **simulation-based calibration**: draw the truth from the **same prior** the learner uses, simulate, and check coverage over many replicates (hundreds), with a binomial tolerance band. Never test coverage at boundary truths.
- A single run with 6 parameters excludes at least one truth with probability 1 - 0.95^6, about 26%, even when everything is calibrated. A single-seed coverage assertion is a flaky test by construction.
- In the UI, when the truth is shown, show the **posterior mass near the boundary** (for example P(phi_R > 0.95)) or a density plot, not only an interval. Explain in one sentence that 0 and 1 are never inside a Beta credible interval.
- Prefer a highest-posterior-density interval, or show the density, for parameters whose posterior piles up at a boundary. Equal-tailed intervals are poor there.
- Run several Gibbs chains and report R-hat and effective sample size (ESS) before blaming coverage. Single-chain output is insufficient (phi_D and phi_R are coupled through hidden folds, so mixing can be slow).
**Detection:** Coverage test red only for theta_D / phi_V / phi_R; interval upper bound always < 1; test thresholds edited after the fact.
**Phase:** P0 (fix the test design) and P4 (what the posterior panel shows).

### Pitfall 2: Game tree and payoff logic duplicated, with inconsistent pot accounting

**What goes wrong:** `outcomes()`, `simulate_hand()`, `_is_showdown()`, `p1_likelihood()` and `Counts.add` each re-encode the tree. The simulator needs payoffs and best response, which adds more copies (EV table, regret, match engine, animation). One copy drifts (a missing ante, a sign flip, a fold branch that pays +2 instead of +1) and no test fails.
**Why it happens:** The only tests are on probabilities and estimator accuracy. There is no payoff in the Python reference at all today.
**Consequences:** Wrong EV numbers shown with confidence; best response flips; "gain vs Nash" is off by a constant that hides a bug (Nash gain +1/18 is small, so a 0.05 error is the same magnitude as the signal).
**Prevention:**
- **One declarative game tree** (data) from which enumeration, sampling, showdown, payoffs, likelihood factors, BN CPD tables and animation steps are derived. Do not port the duplication to the browser.
- Fix and document the accounting once: net chips per hand from J2's perspective, ante sunk, fold after bet = -1 (ante) for the folder, call = +-2 total. EV(call | c2, A1 = bet) = 2(2 P(win) - 1). EV(fold) = -1. EV(check | A1 = check) = 2 P(win) - 1 with P(win) over showdown only. EV(bet | A1 = check) = sum_c1 P(c1 | check, c2) [(1 - phi_c1)(+1) + phi_c1 (+-2)].
- State perspective in every table header ("net chips for J2", never "for the player"). Keep the sign convention in one function.
- Invariant tests: value -1/18 for J1 across alpha in [0, 1/3]; zero-sum (J1 + J2 = 0) on every leaf; probabilities sum to 1 (exact rationals); Monte-Carlo vs exact enumeration with a chi-square test; Nash J2 payoff = +1/18 vs any Nash J1 (all alpha) and best response vs Nash J1 = +1/18.
**Detection:** Two functions each computing "J1 wins at showdown"; any payoff literal outside the tree module; exact EV differs from Monte-Carlo EV by more than 3 sigma.
**Phase:** P0 (build the reference with payoffs first), P1.

### Pitfall 3: Wrong conditional in J2's posterior (normalising over all three cards, or conditioning on the wrong thing)

**What goes wrong:** J2's posterior on C1 must be normalised over the **two** cards other than C2 (no replacement), and must condition on A1 through J1's CPD: P(c1 | a1, c2) is proportional to P(a1 | c1) over c1 != c2. Common errors: (i) a uniform 1/3 prior including J2's own card; (ii) using the prior P(c1 | c2) after a check instead of weighting by (1 - theta_c); (iii) giving J1's action a dependency on C2 (J1 does not see C2, so theta depends on C1 only); (iv) forgetting that in the check -> J2 bet line the evidence also carries A3 (which enters through phi_c1).
**Why it happens:** The BN has an edge C1 -> C2, so the "prior" of C1 given C2 is not the marginal. Mixed up with the standard poker intuition of "range".
**Consequences:** Every EV in Module 1 is slightly off but plausible, so nothing crashes. Both VE and the clique tree agree with each other and are both wrong if they share the CPD builder.
**Prevention:** Keep an **independent brute-force oracle**: enumerate all 6 (c1, c2) pairs and all action sequences (the Python `outcomes()` already does this) and compare VE and the clique tree to it on every query, not only on the demo query. Use property tests with random CPDs, not only Nash. Add a hand-checked table (for example P(c1 | a1 = bet, c2 = D) = theta_c / (theta_V + theta_R) for c in {V, R}).
**Detection:** Posterior over C1 has non-zero mass on C2's value; posterior sums over three cards.
**Phase:** P1, P2.

### Pitfall 4: Reusing the estimation shortcut for the outside view (J2's CPD does not cancel there)

**What goes wrong:** In estimation (Modules 2 and 3), `p1_likelihood` drops P(C1), P(C2 | C1) and J2's CPD because they are identical across candidate C1 values **given an observed C2**. The "outside view" asks P(J2 wins | observed actions) with **both** cards unknown. There, the joint P(c1, c2 | a1, a2, a3) is proportional to P(c1, c2) P(a1 | c1) P(a2 | c2, a1) P(a3 | c1, a1, a2), and J2's CPD **does not cancel** because it separates different c2 values. Reusing the Python likelihood gives the wrong win probability and silently ignores J2's strategy.
**Why it happens:** Code reuse of a function whose derivation assumed C2 observed.
**Consequences:** The "J2 wins" number changes when J2's strategy changes in the true model but not in the app. The two methods (VE, clique tree) agree and are wrong.
**Prevention:** Make the outside-view query a separate, explicitly derived query. Add a test where J2's CPD is non-Nash (for example J2 never folds) and compare to enumeration. Document in the code which factors each query keeps and why.
Also: on **fold** lines the winner is decided by the fold, not the cards. P(J2 wins | J1 folded) = 1 trivially, and P(J2 wins | J2 folded) = 0. The interesting outside-view cases are the three showdown lines (bet-call, check-check, check-bet-call). Do not generate a "belief flow" animation for a trivial line.
**Detection:** Outside-view result independent of J2's CPD; non-trivial animation on a fold line.
**Phase:** P2.

### Pitfall 5: The Beta posterior with hidden cards is not conjugate, and online soft-count updating is wrong in a way that looks right

**What goes wrong:**
- With hidden J1 cards, the exact posterior over (theta, phi) is a **mixture** of products of Betas, one component per assignment of hidden cards, not a Beta. The common shortcut is an online update that adds **fractional counts** q_m(c), computed at the time of the hand from the **current** posterior mean, into the Beta pseudo-counts and never revises them. That is neither the exact posterior nor EM; it is path-dependent (order of hands changes the result), over-uses early noisy beliefs, and gives wrong credible widths.
- The posterior is **not a product of independent Betas across cards**. A hidden hand with C2 = D has candidates {V, R}, which couples theta_V and theta_R (and phi_V with phi_R after a fold). Drawing each card's parameter independently from its own Beta discards that correlation, which matters for Thompson sampling (joint draw) and for the plug-in EV (EV is nonlinear in theta and involves products theta_c * phi_c).
- Python's own docstring warns: counts are recomputed each sweep and never accumulated. A JS "optimisation" that keeps running soft counts across sweeps reintroduces exactly this error and fakes certainty.
**Prevention:**
- Define the target as the exact posterior and pick one correct algorithm: data-augmentation Gibbs (re-draw hidden cards given parameters, re-draw parameters given completed counts, recompute counts from scratch each sweep), warm-started between hands. Sufficient statistics make this cheap: aggregate the hidden hands by type (there are only 6 hidden types: 3 values of C2 times {bet-fold, check-bet-fold}) and draw the number assigned to each candidate card with a binomial, not hand by hand. This also removes the O(hands x sweeps) cost listed in CONCERNS.md.
- Validate on small cases against an **exact posterior by enumeration of hidden-card assignments** (feasible for a handful of hidden hands) and by a **grid** posterior on a reduced model. Do not validate Gibbs only against the simulator that generated the data (CONCERNS.md already flags this gap).
- Label what the UI shows: "expected counts" (fractional) vs observed counts. Never display a hard-assigned hidden card as if it were observed. Hidden cards are revised as data accumulate; a hand showing "probably D" on hand 12 may be "probably R" on hand 200.
- Thompson draws must be **joint** draws of (theta, phi) from the same posterior sample, with enough sweeps between draws that autocorrelation does not make the agent accidentally greedy (a stuck chain) or accidentally random.
**Detection:** Result depends on hand order; posterior width does not shrink like 1/sqrt(n) on revealed data; theta_V and theta_R posterior correlation is exactly 0; Thompson samples identical across consecutive hands.
**Phase:** P1 (algorithm), P4.

### Pitfall 6: Animations and visuals that lie (messages are not probabilities; scripted rather than trace-driven)

**What goes wrong:**
- **Messages and intermediate factors are unnormalised.** Summing out A3 gives a factor of all ones; summing out C2 gives a table that does not sum to 1; clique-tree messages delta_{i->j} are not marginals. Drawing them as "probability flowing" with particles whose mass looks like a distribution teaches the wrong thing. Only calibrated beliefs (after normalising by P(evidence)) are probabilities.
- **The clique tree for this network is tiny and may not show the loop the way the PROJECT.md describes.** Moralisation of C1->C2, C1->A1, (C2,A1)->A2, (C1,A1,A2)->A3 marries C2-A1 and C1-A2 (and the A3 parents). The moral graph is already chordal, so there is **no fill-in** and the maximal cliques are {C1, C2, A1, A2} and {C1, A1, A2, A3}, separator {C1, A1, A2}. Two maximal cliques, so the loop C1 -> C2 -> A2 and C1 -> A1 -> A2 is absorbed inside the first clique. A hand-drawn chain with three or more cliques (for example {C1,C2,A1}-{C2,A1,A2}-{C1,A1,A2,A3}) would not be a tree of maximal cliques; compute the tree from the graph and animate what the code computed. Each table is large (the first clique has 3 x 3 x 2 x 2 entries, many structurally zero because C1 != C2), so show non-zero rows by default.
- **Elimination order**: the result is order-independent, the cost is not. A wrong claim ("this order is required") or a fixed order hidden from the learner is a lie by omission. Eliminate A3 first (barren node given no A3 evidence: it sums to 1, which is the lesson "irrelevant nodes can be dropped"). Eliminating C1 first creates a 5-variable factor, which is a good contrast, but only if fill edges are drawn (elimination changes the graph; showing the node simply vanishing is wrong).
- **A2 and A3 have context-dependent semantics.** A2 is {call, fold} after a bet and {bet, check} after a check; A3 only exists after (check, bet). Rendering one CPD table "P(A2 | C2, A1)" with identical column labels, or an A3 table in lines where A3 does not occur, is misleading. Model them explicitly (structural zeros or a "not applicable" state) and hide inapplicable nodes in the animation.
- **Hand-authored animation scripts** drift from the engine. If the animation timeline is written separately from the computation, it will eventually show a number the engine does not produce.
- **Rounding and normalisation in tables**: three-decimal tables whose rows do not sum visibly to 1; "0.000" for 1/1000 and for exact 0.
**Prevention:**
- The engine emits an **event trace** (factor created, product, marginalise, message sent, normalise) and the animation is a pure function of that trace. No numbers are typed into the animation layer.
- Visually separate unnormalised factors (table icon, "weight") from beliefs (probability bar). Show P(evidence) explicitly as the normaliser.
- Cross-check VE, clique tree and brute-force enumeration (three independent code paths) in the test suite, and show "same result" in the UI only from that live comparison, not as static text.
- Show exact fractions on demand (click) next to the decimal; keep exact rationals in Module 1 (see Pitfall 13).
- Respect `prefers-reduced-motion`: provide a step-by-step mode with the same trace.
**Detection:** A message arrow labelled with a value that is not computed by the engine; animation code containing numeric literals; fill edges missing after eliminating a variable.
**Phase:** P2 (and P5 for motion/accessibility).

### Pitfall 7: Drift between the Python reference and the JS engine (and the reference does not yet contain the new features)

**What goes wrong:** The Python library has no payoffs, no best response, no variable elimination, no clique tree, no Thompson, no VOI, no regret. A JS rewrite makes the JS code the only implementation of the new logic, so "concordance with Python" (a stated requirement and the core value) covers only the three estimators. Meanwhile there are classic port traps: `Array.prototype.sort()` without a comparator sorts **numbers lexicographically** (breaks the credible-interval quantiles in `summarize`); `toFixed` rounding differs from Python's `round`; JS objects reorder integer-like keys; Python `random.Random` and `betavariate`/`gammavariate` cannot be matched bit for bit by a JS PRNG (different gamma algorithms), so **Gibbs outputs will never match sample by sample**.
**Prevention:**
- Choose the comparison **by quantity type**: exact rationals and deterministic algorithms (probabilities, EV, best response, VE and clique-tree tables, EM traces with a fixed iteration count) must match **exactly or to 1e-12** against fixtures; stochastic outputs (Gibbs, Monte-Carlo) are compared **in distribution** (posterior mean and SD within Monte-Carlo error, KS test on Beta sampler output).
- Extend the Python reference **before** the browser engine (P0): add payoffs, EV, best response, brute-force posterior, and a convergence-aware EM (log-likelihood trace). Generate **golden fixtures** (JSON) from Python (with FR-named keys as the contract), commit them, and run them in the JS test suite in CI. Regenerate only on deliberate change.
- Do not carry the card order as strings: V < D < R is **not** alphabetical order ("D" < "R" < "V"). Compare via an explicit rank everywhere.
- Fix the known Python issues in the reference first, or the fixtures freeze the bugs: validate alpha in [0, 1/3]; raise on burn_in >= iterations and on non-positive prior for Gibbs; report zero-likelihood hands; add an EM tolerance and return the trace; replace the NaN-returning `naive` with an explicit "no data" value.
- Pyodide would remove drift in estimators but not in the new logic (the trace-emitting inference engine still must be written), costs a 10 MB+ download and a worker, and cannot use `SharedArrayBuffer` interrupts on GitHub Pages (Pitfall 16). The project's logic is small (about 200 lines of estimators); prefer a typed JS/TS engine validated against Python fixtures, unless the roadmap research strongly says otherwise.
**Detection:** A fixture with only the Nash case; a test comparing Gibbs samples bit for bit; `sort()` without a comparator; a JS number literal where Python had a Fraction.
**Phase:** P0, P1.

### Pitfall 8: Regret and gain measured so noisily (or against the wrong baseline) that agent comparisons mean nothing

**What goes wrong:**
- Realised per-hand chips have standard deviation about 1.4 and the Nash edge is +1/18, about 0.056 chips/hand. A 100-hand session is dominated by luck: a better agent regularly loses to a worse one, and a **human** curve is one sample compared to agent **means** (apples to oranges).
- "Regret" is undefined until the baseline is stated. Against **Nash** the value can be negative (exploiting); against the **oracle best response to the true (theta, phi)** it is >= 0 in expectation per hand and is the right notion; against the **hindsight best fixed strategy** it is a different quantity again.
- Regret differs by J1 draw: when J1 is drawn from a prior, a near-Nash J1 is almost unexploitable and every agent shows ~0 regret; a very exploitable J1 shows huge regret. A single J1 draw says little.
**Prevention:**
- Use the **expected (pseudo-)regret computed from true parameters**: per hand, regret = V*(c2, a1) - Q(c2, a1, action taken), where V* and Q use the true theta, phi. This is a Rao-Blackwellised measure with far lower variance than realised chips. Show **both** and label them ("luck-adjusted" vs "realised chips").
- Use **common random numbers**: pre-draw the deal, J1's uniform draws and agent-independent noise per hand index from separate seeded streams (deal, J1, agent), so changing the agent does not change the cards. Derive sub-streams by hashing (seed, stream id, hand index), not `seed + i`.
- Compare agents on the **same J1 and the same deals**, report mean and a band over many J1 draws and many seeds, never one curve per agent. For the human, show the same deals as a counterfactual replay for each agent.
- Report **normalised** regret (fraction of the oracle's exploitation gain) alongside absolute, so near-Nash J1 draws do not look like a tie.
- State the horizon: regret curves over 50, 500 and 5000 hands tell different stories (see Pitfall 10).
**Detection:** Agent ranking flips with the seed; a human "beats" the oracle; regret curve goes negative against the oracle baseline (a bug, since the oracle is optimal in expectation).
**Phase:** P4 (design the metric in P0 so Python and JS agree).

### Pitfall 9: Identifiability and positivity: phi is only learnable on certain lines, and data-dependent

**What goes wrong:** phi_c is defined only on check -> J2 bet lines, and J1's card is revealed only if J1 calls. What can be learned depends on J2's policy:
- Under Nash J2, J2 never bets with D after a check. In that line c2 in {V, R}. phi_R is informed only through the V-bluff hands (c2 = V, J1 in {D, R}); in a 2000-hand dataset that is about 141 hands, of which about a third have J1 = R, so **effective n about 50 for phi_R**. Wide intervals are correct, not a bug.
- If J2's data-generating policy **never bluffs** (for example the best response to the current estimate, which usually checks V and D after a check), phi_R is **not informed at all**: the posterior equals the prior forever. A greedy agent can lock itself out of the information it would need (a real exploration failure, and the point of Module 3). In Module 2 the historical data's J2 policy must be shown to the learner, because identifiability depends on it.
- The theta parameters are identifiable from P(A1 = bet | C2 = c2) alone (a well-conditioned 3x3 system: card c2 excluded), even with hidden cards, but with small bet frequencies the inversion is noisy. phi is identified only **through** theta (the counts of J1 holding c in the check-bet line are determined by theta and J2's bet CPD), so phi's uncertainty inherits theta's.
- At theta_D = 0 (Nash), 0 * anything is 0: D never bets, so hidden bet-fold hands with C2 = V assign essentially all mass to R, and the "D bets" evidence is nil. Estimators approaching the boundary behave differently (EM goes to exactly 0.0000 within 25 iterations in our run; Beta posteriors never reach it).
**Prevention:**
- Display the **number of hands informing each parameter** (revealed and hidden, per line) next to each posterior; a parameter with 0 informative hands shows "no data: prior", not a point estimate. Replace the Python behaviour "keep the previous value when there is no data" and the NaN output with an explicit state.
- In Module 2, make the J2 policy that generated the history a visible, editable input, and offer a case where a parameter becomes unidentifiable so the learner sees the interval fail to shrink.
- In Module 3, never let an agent's policy make a parameter permanently unobservable without that being visible on screen (a "learning stuck" indicator).
- Test: an identifiability fixture (J2 never bets after check) where phi posterior == prior to numerical precision.
**Detection:** phi interval identical to the prior; EM output for phi independent of the data; "converged" with a flat likelihood in some direction.
**Phase:** P3, P4.

---

## Moderate Pitfalls

### Pitfall 10: Thompson, epsilon-greedy and greedy defined inconsistently, so differences are artefacts

**What goes wrong:**
- **Greedy = best response to the posterior mean** is a plug-in rule. EV is nonlinear in theta (ratio theta_c / sum theta) and contains products theta_c * phi_c, so E[EV] differs from EV(E[params]), more so with a correlated posterior. If VOI uses the full posterior predictive but greedy uses a plug-in, VOI's advantage mixes "information value" with "using the posterior properly". Add a **Bayes-greedy (posterior-predictive)** baseline to isolate the effect, or label greedy honestly as "certainty equivalent".
- **Thompson**: one joint posterior draw per hand (not per decision, not per parameter), the same draw used for all decision nodes in the hand; the draw must come from the real (non-conjugate, correlated) posterior (Pitfall 5). Thompson regret is heavy-tailed; a single run can look bad or lucky.
- **Epsilon-greedy**: uniform exploration on poker actions is mostly pure loss (folding an R is a sure -1 versus +2 with no information), and only some actions are informative (calling a bet reveals C1; J2 betting after a check informs phi; folding hides). A fixed epsilon never stops paying; a decaying schedule that was tuned post hoc to one J1 draw is cheating. State epsilon and its schedule, and show a sweep.
- **Information is partly free.** J1's A1 is observed before J2 acts, so evidence on theta arrives regardless of J2's action. Only the **reveal of C1** and the **phi line** depend on J2's choice. This is a contextual, partially observed bandit: regret must be computed per context (c2, a1) with the oracle's context-specific best response.
**Prevention:** One definition file shared by Python fixtures and JS for each agent (inputs, what is a draw, per hand or per decision, schedule). Compare agents on common random numbers (Pitfall 8). Sample size: many J1 draws and seeds, with bands.
**Detection:** Agent order depends on the J1 draw; Thompson identical to greedy (a stuck chain) or to random (no burn-in or autocorrelation).
**Phase:** P4.

### Pitfall 11: Value of information without a horizon, and Nash J1 giving nothing to learn

**What goes wrong:**
- **VOI needs units and a horizon.** One-step expected improvement in decision value from observing the outcome of an action, compared to the cost of the exploratory action, only makes sense multiplied by the number of remaining hands (or a discount). Without a stated horizon the VOI agent's exploration is arbitrary. A myopic VOI (knowledge gradient) is also known to be zero when no single observation can change the decision, which stalls exactly when information is most needed. The one-step posterior predictive also requires sampling the hidden-card outcomes, so it inherits Pitfall 5.
- **A Nash J1 is not exploitable.** J2's best response to Nash J1 yields exactly +1/18, the same as Nash J2, so "oracle minus Nash" is 0, regret is 0, and Module 2's "gain vs Nash vs oracle" shows three identical bars. At Nash, J2 is also indifferent between actions at D, so the best response is **not unique**; a UI that flips between tied actions (floating point noise decides) looks buggy.
- **Priors and dominated strategies.** J1 drawn from independent uniform priors on theta, phi gives strategies that are strictly dominated (phi_R < 1: folding the best card; phi_V > 0: calling with the worst) most of the time. Is that the intended adversary? Decide and say so; and use the **same prior** for generating J1 and for the learner's prior when the goal is calibrated demonstration (otherwise "learning" results are mostly about prior mismatch).
**Prevention:** Fix a horizon parameter visible in the UI. For Module 2 choose a non-Nash default J1 (for example theta_D substantially above 0), keep Nash as a labelled special case, and tie-break best responses deterministically (documented rule, with an epsilon tolerance, and the tie shown as "indifferent"). Test: best-response EV at Nash equals +1/18 within 1e-12 on exact rationals.
**Detection:** Zero regret for everyone; flickering recommended action; learner prior silently different from the generator's.
**Phase:** P3, P4.

### Pitfall 12: MAR and ignorability: true in this model, but easy to break through leakage and misexplanation

**What goes wrong:**
- **Hiding is MAR here**, because the indicator "C1 hidden" is a deterministic function of the observed actions (a fold by someone). It depends on C1 only through A3 (J1's fold) and, indirectly, through C2 (J2's fold depends on C2, which is correlated with C1 by no replacement). It holds **given that C2 is observed and in the data**. If an estimator (or a teaching scenario "the observer does not see J2's card") omits C2, the missingness depends on an unobserved variable and the "MAR shortcut" no longer applies (compare Pitfall 4).
- **Module 3 does not break MAR**, even though J2's choices decide which cards are revealed, provided J2's policy is a function of **observed history** (past hands, current C2, A1) plus independent randomness. Adaptive designs are ignorable for likelihood and Bayesian inference (Rubin: MAR + distinct parameters). The failure modes are practical: (i) an agent or the simulator using the **true C1** (VOI computed from the true card instead of the posterior; an oracle code path leaking into an agent); (ii) the UI showing C1 to the human when it is hidden, so the human acts on information the posterior never sees; (iii) the stopping rule depending on hidden data.
- **Frequentist caveat**: with adaptive sampling, estimator bias and interval coverage computed as if the sample were non-adaptive can be off (sample means under Thompson sampling are known to be biased). The Bayesian posterior is fine; naive complete-case estimators and "EM coverage" claims under adaptive data are not. Do not report frequentist coverage of adaptive-data estimators as a headline result.
- **The naive estimator is biased through a subtle route**: revealed cards are selected by J2's call (depends on C2, which depends on C1) and by J1's call (depends on C1 through phi). Explain it with the actual mechanism and show the table "who is revealed", not just "folds hide cards".
- A3 absent because J2 did not bet is **not missing data**; treating it as missing and adding fractional counts for phi inflates the sample size. The Python `j1_faces_bet` guard is correct; keep it in the single tree.
**Prevention:** Enforce information barriers in code: agents get an observation object that structurally has no field for hidden C1 (type-level separation), the UI reads from the same object. Test: change the true hidden card on hands where it is hidden and assert that all agent decisions and posterior updates are unchanged (metamorphic test). Add the CONCERNS.md-recommended test with a card-dependent folding rule to **demonstrate** the MAR failure (naive and EM both biased), as a pedagogical contrast.
**Detection:** Agent code importing the true state; behaviour changes when the hidden card is altered.
**Phase:** P1 (observation type), P3, P4.

### Pitfall 13: Floats vs exact rationals, log-space and Beta sampling edge cases

**What goes wrong:**
- JS has no `Fraction`. `Number` is exact only to 2^53 and decimal sliders give non-rational floats (0.1 + 0.2). Showing "11/27" computed in floating point and rounded for display is fine; asserting equality on floats is not. Mixed float/exact pipelines silently degrade to floats.
- Likelihood products over thousands of hands underflow; EM convergence needs the observed-data **log-likelihood**, which must be computed in log space (or via grouped counts: sum over hand types of count * log p) with 0 * log 0 = 0 handled explicitly.
- Beta sampling by two gamma draws fails for shape < 1 (priors such as Beta(0.5, 0.5) or Jeffreys): the boost U^(1/a) underflows and both gammas become 0, producing 0/0 = NaN. Draws of exactly 0 or 1 then produce zero-likelihood hidden hands (`z == 0`), where the Python code silently falls back to a uniform posterior. Prior with a = 0 crashes Gibbs in Python and is accepted by EM (known issue).
**Prevention:**
- Two explicit numeric tiers: **exact tier** (Module 1 tables, EV, best response at slider-quantised parameters such as multiples of 1/60, using BigInt rationals with gcd reduction and a normalised sign) and **float tier** (estimation, sampling). Never convert silently. Sliders produce rationals by construction, so Module 1 stays exact.
- Log-likelihood on grouped sufficient statistics; clamp or reject parameter draws at 0 and 1 and **count and surface** zero-likelihood hands instead of falling back to uniform.
- Test the Beta sampler (mean, variance, KS) for shapes below and above 1 and for very large shapes. Make prior validation identical across estimators (the same error for EM and Gibbs).
- Seeded PRNG (mulberry32, sfc32 or PCG) in the browser; `Math.random` is not seedable, so reproducibility and shareable seeds need an explicit generator.
**Detection:** NaN in a table; `-Infinity` log-likelihood; Gibbs "stuck" at a boundary value.
**Phase:** P1.

### Pitfall 14: EM without a convergence criterion, and showing "iteration k" as if it were a result

**What goes wrong:** A fixed 200 iterations is a guess (Python `em`). In the browser it becomes a UI knob, and the learner sees a different answer at 3, 21 and 200 iterations. EM can also be very slow near a boundary or a flat likelihood (non-identifiable directions), and can stop at a non-global optimum when initialised at 0.5 on a multimodal likelihood.
**Prevention:** Compute the observed-data log-likelihood per iteration; stop when its change is below a tolerance; show the monotone log-likelihood curve (EM never decreases it, so a decrease is a bug; this is a free correctness check in the UI and the tests). For MAP, monitor the log-posterior. Multiple initialisations in tests. Annotate the "stuck" iteration that moves less than the tolerance.
**Detection:** Log-likelihood decreases; estimate depends on the iteration slider after 200.
**Phase:** P0 (Python), P1, P3.

### Pitfall 15: Pedagogy: too much at once, and results taught from single runs

**What goes wrong:** Three modules, six parameters, two inference algorithms, four agents, two languages, and animation can overload the learner. Known failure modes of explorable explanations: the controls are all visible from the start (nothing is a guided path); the animation is the only explanation; the number of moving parts means the learner cannot tell which control caused what; one random run is read as a general fact ("EM beats naive", "Thompson wins").
**Prevention:**
- Progressive disclosure: start each module with one scenario (the Queen facing a bet) and one control; expose theta/phi sliders, other cards, and seeds only after the first answer is understood.
- One idea per screen; every animation answers one question stated above it ("why is P(King | bet) higher than before?").
- Always show uncertainty over replicates for stochastic comparisons (bands), with a "run 100 more" control; avoid conclusions from one seed (also see Pitfall 8).
- Keep the nomenclature stable. The Python parameter phi_c (P(call | c)) collides with K&F's phi for factors; use another symbol for factors in the UI (for example f or psi) and keep theta, phi for the CPDs, or the learner will read "phi" two ways. Use consistent names for tables (CPD, factor, message, belief).
- Offer exact numbers on demand, not by default; a probability table of 36 entries on screen (the 4-variable clique has C1 != C2 structural zeros) is too much, so show non-zero rows by default.
**Detection:** User test where a new reader cannot say what to click first; screenshot with more than about 3 simultaneous panels.
**Phase:** P2, P3, P4 (design reviews), P5.

---

## Minor Pitfalls

### Pitfall 16: GitHub Pages deployment gotchas

**What goes wrong:**
- **Base path**: a project site is served at `https://<user>.github.io/<repo>/`. Root-relative URLs (`/assets/app.js`, `/fixtures/x.json`) 404 there although they work on a local dev server. Either set the bundler `base` to `/<repo>/` or to a relative base (`./`), and load data with `new URL('./x.json', import.meta.url)` or a base-aware helper, never a literal leading slash.
- **Jekyll** ignores paths starting with an underscore (some bundlers emit `_assets/`, `_app/`). With branch-based deployment, add an empty `.nojekyll` at the root of the published output; with an Actions-based Pages deployment this is not needed but harmless.
- **Client-side routing**: history-API routing returns 404 on refresh or deep link (Pages has no rewrite). Use hash routing, a query parameter (`?m=2&lang=fr&seed=7`), or a single page, which also makes scenarios shareable.
- **Case sensitivity**: file names are case sensitive on Pages (Linux), not on macOS or Windows dev machines. Test the built artefact in CI on Linux.
- **Headers**: GitHub Pages cannot set custom HTTP headers, so cross-origin isolation (COOP/COEP, needed for `SharedArrayBuffer`, and for Pyodide's worker interrupts and some threaded WASM) is unavailable; the common workaround is a service worker that injects headers (`coi-serviceworker`), which is a hack with a reload on first visit. If Pyodide is considered, plan for a long run being **uninterruptible** and a 10 MB+ first-load cost.
- **Caching**: stale service workers or unhashed file names serve old JS after a deploy and break the fixtures contract (old engine, new fixtures). Hash file names; avoid a service worker unless needed.
- **CI**: deploy only after the golden-fixture and build tests pass; Pages is public the moment it is deployed.
**Prevention:** One smoke test on the built, base-prefixed artefact (served under a sub-path) in CI; a deploy workflow that fails on a 404 for any asset.
**Phase:** P5 (but choose base and routing in P1 so it is not retrofitted).

### Pitfall 17: i18n (FR/EN) traps specific to this project

**What goes wrong:**
- Domain identifiers are French in the Python code (V, D, R; mise, check, suit, couche). English poker uses J, Q, K and bet, check, call, fold. If display strings leak into logic (comparing `"suit"` to a translated label, sorting cards by label), switching language breaks the game, and `sort()` by label breaks the rank order.
- Fixtures carry FR keys; the UI must map **canonical ids** (language neutral, internal) to **labels** (per language) at the edge only.
- Number formatting: "0,167" (FR) vs "0.167" (EN) in the display, but parsing user input must accept both separators. Use `Intl.NumberFormat` for display, a single parser for input. Fractions "11/27" and "theta_c" stay as they are. Use a real minus sign or a thin space for readability.
- French text is about 15-30% longer: fixed-width labels on graph nodes and buttons overflow. Design node labels for the longer language; use short keys in the graph and long text in tooltips.
- Mathematical typesetting (KaTeX or MathJax) must be localised too (decimal comma in formulas is usually not used; keep dot in formulas and say so once), and fonts add weight to the first load.
- Missing keys fall back silently to the other language or show the key. Add a CI test that the FR and EN key sets are identical and that no key is empty; a lint that forbids string literals in components.
- `<html lang>` and `aria-label`s must follow the language; language persists by URL parameter or `localStorage`, with the URL taking precedence, so a shared link opens in the sender's language.
- Pluralisation and gender ("la dame", "le roi", "le valet": articles change with the card; do not concatenate "the" + card). Use full-sentence templates.
**Prevention:** Message catalogue with ICU-style templates, ids not strings in logic, a visual regression pass in both languages. The same applies to animation captions generated from the trace (Pitfall 6): captions should be templates over trace events, not built by concatenation.
**Phase:** P1 (identifier discipline), P5.

### Pitfall 18: Accessibility and colour use in probability visuals

**What goes wrong:** Red/green for win/lose, colour-only encoding of cards, hover-only tables ("tables au clic" must also work with keyboard), motion without a pause, canvas content with no text alternative.
**Prevention:** Redundant encodings (shape and label), keyboard focusable nodes opening the tables, pause/step controls, reduced-motion support, and a text description of each animation step generated from the same trace.
**Phase:** P2, P5.

### Pitfall 19: Performance and long computations on the main thread

**What goes wrong:** Gibbs with thousands of hands and sweeps blocks the UI (the Python reference needs about 12 s for 2000 hands x 3000 sweeps; JS would be faster but not instant). Thompson needs a fresh posterior draw each hand; VOI needs nested simulation.
**Prevention:** Aggregate by hand type (Pitfall 5), run in a Web Worker, expose progress, and cache posterior draws between hands (warm start). Keep seeds deterministic across worker and main thread.
**Phase:** P1, P4.

### Pitfall 20: Quantile and summary-statistic details

**What goes wrong:** `summarize` uses `int(p * n)` indices, which is slightly biased and different from the common interpolated quantiles; a JS port with `Math.round` or a default numeric `sort()` gives different intervals. Posterior means of a boundary-pinned parameter are not "estimates of the truth".
**Prevention:** Specify the quantile definition in the reference and in fixtures; numeric comparator in `sort`; show median and interval together with a density.
**Phase:** P1.

---

## Phase-Specific Warnings

| Phase Topic | Likely Pitfall | Mitigation |
|-------------|---------------|------------|
| P0 Reference and contracts | Fixtures freeze Python bugs (alpha range, Gibbs crashes, EM no tolerance, NaN) (7); no payoffs in the reference (2); coverage tests at boundary truths (1) | Fix and extend Python first; write the payoff and EV functions with the -1/18 invariants; define SBC-style calibration tests; generate golden fixtures from the fixed reference |
| P1 Engine | Game-tree duplication (2); numeric tiers (13); PRNG/streams (8, 13); card rank vs string order (7, 17); observation type that hides C1 (12) | One declarative tree; BigInt rationals plus floats with explicit conversion; seeded PRNG with hashed sub-streams; typed observation object; Beta sampler tests |
| P2 Module 1 | Wrong conditional on C1 (3); J2's CPD forgotten in outside view (4); unnormalised messages shown as probabilities, hand-authored animation, wrong clique tree (6) | Brute-force oracle on every query; trace-driven animation; compute the clique tree from the graph (2 maximal cliques here) and draw fill-in when it exists; trivial fold lines not animated |
| P3 Module 2 | Identifiability and J2's data policy (9); Nash J1 gives nothing to see and ties (11); naive-bias explanation (12); EM stopping (14) | Show per-parameter informative-hand counts; non-Nash default J1; deterministic tie-breaking and "indifferent" display; log-likelihood trace and tolerance |
| P4 Module 3 | Non-conjugate posterior (5); inconsistent agent definitions (10); VOI horizon (11); noisy regret and wrong baseline (8); leakage (12); learning stuck by policy (9) | Gibbs with sufficient statistics, validated on enumeration; one definition per agent shared with the reference; expected pseudo-regret with common random numbers and bands; metamorphic leakage test; Bayes-greedy baseline |
| P5 Ship | Base path, Jekyll, routing, headers (16); i18n catalogue, number format, text expansion (17); accessibility (18) | Sub-path smoke test in CI; hash or query routing; FR/EN key parity test; reduced-motion and keyboard paths |

## Cheap invariant tests worth writing early

1. Exact: sum of all leaf probabilities = 1 for random CPDs (Fractions), and J1 + J2 payoff = 0 on every leaf.
2. Exact: J1 value -1/18 for all alpha in [0, 1/3]; best-response value of J2 vs Nash J1 = +1/18.
3. VE, clique tree and brute-force enumeration agree on **every** query (random CPDs, not only Nash), exactly on rationals.
4. EM observed-data log-likelihood is non-decreasing; EM equals the exact MLE found by brute-force optimisation on tiny datasets.
5. Gibbs posterior (small data, few hidden hands) equals the exact enumerated posterior within Monte-Carlo error; posterior correlation theta_V / theta_R is non-zero when hidden hands with C2 = D exist.
6. Metamorphic: altering a hidden card changes no agent decision and no posterior.
7. Calibration: draw truth from the prior, simulate, coverage over hundreds of replicates inside a binomial band.
8. Same deals under different agents (common random numbers) produce identical card sequences.
9. FR/EN catalogue key parity; sub-path artefact smoke test.

## Sources

- Executed locally against `/workspaces/monorepo/projects/kuhn-poker-bayes/kuhn_bayes/` (scratch scripts, not committed): game value -1/18 for alpha in {0, 1/6, 1/3}; 40-replicate boundary coverage; informative-hand counts; EM trace. Confidence HIGH (reproduced).
- `/workspaces/monorepo/projects/kuhn-poker-bayes/.planning/codebase/CONCERNS.md` and `kuhn_bayes/model.py`, `kuhn_bayes/estimate.py` (known issues, MAR argument, duplicated tree). HIGH.
- Koller & Friedman, *Probabilistic Graphical Models* (2009), ch. 9-10 (VE, clique trees; messages are unnormalised), ch. 17-19 (parameter estimation, partially observed data, EM). Referenced from PROJECT.md; used from memory, not re-read. MEDIUM-HIGH.
- Rubin (1976), *Inference and missing data* (ignorability: MAR plus distinct parameters); known results on bias of sample means under adaptive data collection (Thompson sampling). From memory. MEDIUM.
- Kuhn (1950) equilibrium family and game value -1/18 (confirmed numerically above). HIGH.
- GitHub Pages: [community discussion on COOP/COEP headers](https://github.com/orgs/community/discussions/13309) (no custom headers; service-worker workaround) and [GitHub blog, Bypassing Jekyll on GitHub Pages](https://github.blog/news-insights/bypassing-jekyll-on-github-pages/) (underscore paths, `.nojekyll`). MEDIUM (web search this session; base-path behaviour from search summaries and general practice).
