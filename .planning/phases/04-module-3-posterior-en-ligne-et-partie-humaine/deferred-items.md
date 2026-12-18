# Deferred items (phase 04)

## Found during plan 04-14 (out of scope, not caused by it)

Both specs fail the same way on the untouched base commit c189564 (built from `git archive` into the scratchpad and run through the same wrapper), on desktop and mobile:

- `web/e2e/live.spec.ts:181` "arreter un saut de 100 sous processeur ralenti ..." : the jump finishes (or its progress bar disappears) before the test can read `lv-progress` / click `lv-cancel`; the test depends on the CPU throttle making the computation slow, and it does not on this machine.
- `web/e2e/mobile.spec.ts:405` "390 px : les commandes du module 2 gardent des cibles de 44 px ..." : `scrollIntoViewIfNeeded` on `em-reset` / `em-prev` (module 2 EM controls) times out at 30 s.

Load-sensitive, passed when rerun alone on the 04-14 build (failed once in a 19.7 min full run, where `inference.spec.ts` alone took 11 min): `live-board.spec.ts:125`, `repetitions.spec.ts:34`, `repetitions.spec.ts:137`.
