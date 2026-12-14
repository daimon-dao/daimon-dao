# G4c -- rehearsal of the final calldata in the final order (2026-12-14)

Follows `docs/2026-12-14_REHEARSAL_G4C_RUN4.md`. Run 4 rehearsed draft amounts (V 20 BNB,
band ±25%) with a creation on 15/12 and every execution on 28/12. This record is the
rehearsal of the **final files** of `docs/g4c/` (V 20 BNB, band ±35%) with a creation on
the evening of 14/12, so that the ETAs fall on 27/12, before the migration deadline.

Nothing here was sent to mainnet: the fork impersonates accounts and no key is read.
Every figure below is read from the kept evidence files of the run.

The rehearsal harness, the run-4 report, the owner runbook, G4C_draft.mjs and the rehearsal commits named here (04fb632, ee23909) are kept in the project's private records and are not published in this repository. The four calldata can be rebuilt and checked with script/g4c/G4C_verify.mjs alone.

## 1. What was run

- Harness: `script/relocation/RUN4F_harness.mjs` and `RUN4F_plan.mjs`, copies of the
  run-4 files (which are unchanged) with three differences: `gov-params` takes the final
  files and the first creation time, and sends those files' bytes; the proposals are 15
  minutes apart; the executions are in two phases around OWNER's sequence. Commit
  `04fb632`; freeze, with the final files, `ee23909`. No file changed while a fork was up.
- No Solidity changed since run 4 (`src/`, `script/`, `test/`), so the builds and suites
  of run 4 were not repeated.
- A dress run on the offline world passed first (main line 0 mismatches, two variants 0
  unexpected, end check PASS, 2,262 checks).
- Final files: `script/g4c/G4C_draft.mjs` at block 139350639 (2026-12-14 19:05:10 UTC),
  pair reserves 4,281,603,633.274923848093098954 DMN / 2.255324529935348301 WBNB:
  D = 28,125,072,066 DMN, Emin = 9.629629629514702582 BNB, price band 342385953 to
  711109289 (wei of BNB per DMN × 1e18), 526747621 at drafting.
- Fork: the approved keyless endpoint only, pinned block **139352846** (2026-12-14
  19:22:00 UTC), anvil on 127.0.0.1. No upstream error (0 trouble lines in the fork's
  log), no command repeated. The pool reserves at the pin equal those of the drafting
  block.

### A stop before this run

A first evidence attempt (pinned block 139350729) was launched with an unfinished
command line: the `--files` argument of `gov-params` was a placeholder and `--create-at`
was missing. The probe, the fork start and the pre-state passed; `gov-params` refused its
arguments and wrote no file; no transaction was sent on that fork. Under the run's rules
this was a STOP, reported to the owner, who ruled a clean restart: that fork was stopped,
its folder kept and marked aborted, and the run recorded here started again from a new
probe and a new pinned block. Nothing of the aborted attempt is evidence.

## 2. Main line (0 mismatches)

Pre-state at the pin: 409 locks, 135 stakers, total voting power 1,617,223,079,786 DMN,
quorum 161,722,307,978 DMN; one staker votes FOR with 300,000,000,000 DMN. The Timelock
holds 0 BNB and 0 DMN; the Migration holds 575,643,738,911.679490419294604928 DMN.

| # | Created (UTC) | Vote | Queued | ETA | propose gas | queue gas |
|---|---|---|---|---|---|---|
| 1 G2 | 14/12 21:30:00 | 15/12 21:30:00 to 20/12 21:30:00 | 20/12 21:30:01 | 27/12 21:30:01 | 706,674 | 117,076 |
| 2 sweep | 14/12 21:45:00 | 15/12 21:45:00 to 20/12 21:45:00 | 20/12 21:45:01 | 27/12 21:45:01 | 639,606 | 109,917 |
| 3 allowance | 14/12 22:00:00 | 15/12 22:00:00 to 20/12 22:00:00 | 20/12 22:00:01 | 27/12 22:00:01 | 729,732 | 117,076 |
| 4 liquidity | 14/12 22:15:00 | 15/12 22:15:00 to 20/12 22:15:00 | 20/12 22:15:01 | 27/12 22:15:01 | 1,115,118 | 126,941 |

The input of each propose transaction is the bytes of its file in `docs/g4c/` (keccak256
compared; the end check compares it again with the file). A vote costs 102,508 gas. The
ETAs are those of a `queue` sent one second after each vote ends: a later `queue` moves
its ETA by the same delay.

In block order:

| When (fork clock, UTC) | Action | Result |
|---|---|---|
| 27/12 21:30:00 | execute G2 one second early | reverts `TooEarly()` |
| 27/12 21:30:01 | execute G2 | Executed, 133,695 gas; the Timelock is fee-exempt on DMN |
| 27/12 21:45:01 | execute the sweep | reverts `ExecutionFailed()`, inner `MigrationStillOpen()`; stays Queued; no captured field changes; 106,558 gas |
| 27/12 22:00:01 | execute the allowance | Executed, 131,474 gas; allowance = D |
| 27/12 22:15:01 | execute the liquidity | reverts `ExecutionFailed()` (the Timelock holds 0 wei, the call's value is 20 BNB); stays Queued; no captured field changes; 114,010 gas |
| 28/12 07:00:04 onwards | OWNER's sequence, steps 1 to 9 | 14 transactions, all from OWNER; 600 step checks and 35 accounting checks equal; 14,882,239 gas in all |
| 28/12 07:00:36 | execute the sweep | Executed, 239,445 gas; 575,643,738,911.679490419294604928 DMN to the Timelock, 0 left in the Migration |
| 28/12 07:00:40 | execute the liquidity | Executed, 348,655 gas |

OWNER's sequence: 2 extraction calls (10,100,904 and 2,668,716 gas), no claim, every
transaction after the deadline; the mistaken transfer (details in private notes) returned
exactly; 35,302,963,281,718,327,802 wei sent to the Timelock. DMX at `0x…dEaD` went from
39,623,338,908.466606599968290007 to 43,817,525,189.666817089924577981 (all from the
buybacks, reflection part 0); DMX at the zero address 0 before and after.

The liquidity: 28,125,072,066 DMN (all of D, no DMN fee) and 14.814814814638003972 BNB
into the pool; 5.185185185361996028 BNB returned to the Timelock; 643,534,684,226,449,926,450,726
LP minted to the Timelock; pool price 526747621 before and after.

End state: the four proposals Executed; the Timelock holds 20.488148467080323830 BNB and
547,518,666,845.679490419294604928 DMN; its allowance to the router is 0; the pool holds
32,406,675,699.274923848093098954 DMN / 17.070139344573352273 WBNB. The 23 accounting
checks of the executions are equal.

## 3. Variants (0 unexpected results)

**Last sales of 50 B DMX into the legacy pool before the deadline** (a fork-only holder;
the seller receives 12.759069 BNB). OWNER's sequence planned again from the chain: 2
extraction calls, 600 checks, 0 mismatches. The Timelock receives 22.548485916525726022
BNB (35.302963 in the main line), which covers V. The sweep and the liquidity execute; the
liquidity uses the same 14.814814 BNB and mints the same LP as the main line; the Timelock
ends with 7.733671101887722050 BNB.

**The pool price moved before the liquidity executes** (a third-party buy or sale after
the sweep; moves measured from the price at the pin, which is the drafting price):

| Move | By | Price at execution (× 1e18) | Liquidity | BNB used | BNB back to the Timelock | LP to the Timelock |
|---|---|---|---|---|---|---|
| +20% | a buy of 0.215497 BNB | 632080963 | executes | 17.777322640602823302 | 2.222677359397176698 | 704,895,561,805,462,942,206,394 |
| +40% | a buy of 0.413719 BNB | 737441536 | reverts, inner `PancakeRouter: INSUFFICIENT_A_AMOUNT`; stays Queued | | | |
| −20% | a sale of 527,033,943 DMN | 421407719 | executes | 11.852122476922398752 | 8.147877523077601248 | 575,549,706,338,755,836,294,237 |
| −40% | a sale of 1,299,455,204 DMN | 316049197 | reverts, inner `PancakeRouter: INSUFFICIENT_B_AMOUNT`; stays Queued | | | |

All of D enters the pool whenever the liquidity executes; the BNB used follows the price.
A buy of about 0.41 BNB is enough to take the price out of the band on the upper side: the
liquidity then waits, queued, until the price is back inside.

## 4. Closing checks

- End check: PASS, 2,262 checks re-evaluated from 48 kept files, 61 result lines, none
  failed (SHA-256 of `70_endcheck.json`:
  `4b4498c5d6016e077f10560eb1a0b14222e631ca0daabc5e1296cf68b86fc2f0`). It includes: the
  files of `docs/g4c/` still have the hashes read by `gov-params`; the bytes sent are the
  files' bytes; both plans recomputed byte for byte; the block order G2, sweep tried,
  allowance, liquidity tried, OWNER's sequence, sweep, liquidity; G2 and the allowance
  before the deadline, the sweep and the liquidity after it.
- `git diff audit-final -- src/` prints nothing.
- `node script/g4c/G4C_verify.mjs --dir docs/g4c`: every check is ok.

## 5. Not covered by this run

- The monitor's alerts, the fork-test phase of the Foundry suite and the other variants of
  run 4 (wrong orders, the liquidity before G2, the open allowance, front-running, stop
  and resume) were not repeated; run 4 covers them with the draft amounts.
- The conditional step of the owner runbook for DMX sales above 200 B
  (`setNumTokensSellToAddToLiquidity(max)` before the extraction) is marked "rehearsal
  pending" there.
- The run-4 harness commands named in the owner runbook for the day (a fresh fork of the
  latest block after the deadline) have not been run on a chain where G2 and the allowance
  are already executed; that day-of procedure is still to be rehearsed.
