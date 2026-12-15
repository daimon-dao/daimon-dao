# G4c -- the legacy pool's value comes home (four proposals)

## Status 2026-12-15: the four proposals are on chain (ids 1-4); see On-chain status.

The files in `docs/g4c/` are the **final** bytes of the four proposals: V = 20 BNB, band
±35%, computed at block 139350639 (2026-12-14 19:05:10 UTC). They were rehearsed, as they
are, on a mainnet fork (see "Rehearsal"). The four proposals were created on chain on
14-15/12/2026; their inputs are byte-identical to the files in docs/g4c.

## What the cycle does

When the migration window closes (2026-12-28 01:08:44 UTC, `migrationDeadline`
1798420124), two things come to the treasury (the Timelock,
`0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891`):

- the DMN nobody claimed, by `Migration.sweepUnclaimed()`;
- the BNB of the legacy DMX pool, which the owner of the old token withdraws after the
  deadline and sends to the Timelock. The project wallets claim no DMN in the process.

The treasury then pairs part of that BNB with DMN from the sweep and adds it to the
DMN / WBNB pool. The LP tokens stay in the Timelock. This is the first use named in
`TREASURY_POLICY` §6b ("Liquidity at home").

Separately from the four proposals, during the owner's operation the owner will return one past BNB transfer that a holder sent by mistake to the legacy DMX contract. It is a one-time decision for that single transfer: it is not a function of any contract and not a rule for other transfers. Nobody from the project will contact holders about it.

This cycle is tranche 1. Tranche 2 of the old pool's BNB will be proposed after 28/12,
sized on the BNB actually in the treasury.

## Why four proposals

The Governor's `propose(address,uint256,bytes,string)` takes one target and one call. The
cycle needs four calls, so it is four proposals, created in this order (planned 15 minutes
apart; actual times under On-chain status):

| # | Name | Target | Value | Call |
|---|---|---|---|---|
| 1 | G2 | DMN `0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a` | 0 | `setExcludedFromFee(Timelock, true)` |
| 2 | G4 sweep | Migration `0x76368b60514b145617385847aCFF7b7EA9764725` | 0 | `sweepUnclaimed()` |
| 3 | G4c allowance | DMN | 0 | `approve(router, D)` |
| 4 | G4c liquidity | PancakeSwap router `0x10ED43C718714eb63d5aA57B78B54704E256024E` | V | `addLiquidityETH(DMN, D, D, Emin, Timelock, deadline)` |

There is no fifth proposal setting the allowance back to zero: proposal 4 uses all of D
(`amountTokenMin` = `amountTokenDesired` = D), so the allowance is zero when it ends.

### What each one needs

- **1 (G2)** has no precondition. It must be executed before proposal 4: without the
  exemption the liquidity still executes, and the Timelock's DMN pay the 4% transfer fee
  on the way to the pool.
- **2 (sweep)** reverts `MigrationStillOpen()` until one second after the deadline, and
  can be executed once.
- **3 (allowance)** has no precondition.
- **4 (liquidity)** needs 2 and 3 executed, V in BNB in the Timelock, and the pool price
  inside the band. If any is missing it reverts, stays queued, and can be executed later.

A reverted execution changes nothing: the proposal stays executable until it is executed
or canceled.

Note: proposal 4 remains executable until its router deadline, 2027-06-30 00:00:00 UTC.

## Final parameters

V is a fixed amount of BNB, chosen below what the Timelock will hold. D and Emin follow
from V, the band b and the pool price p0 (WBNB per DMN) at drafting:

```
D    = V / (p0 x (1 + b)), rounded down to a whole DMN
Emin = D x p0 x (1 - b)
```

The router adds D and the BNB that D is worth at the pool price of the moment, and
returns the unused BNB to the Timelock. If that is more than V (price above p0 x (1 + b))
or less than Emin (price below p0 x (1 - b)) the call reverts. At an unchanged price it
uses V / (1 + b).

Read at block 139350639 (hash
`0xea4482e590d05666740f5f9d8044a0982df42876c36685022173d9c2f5d28e6d`, 2026-12-14 19:05:10
UTC; kept in `docs/g4c/G4C_draft_record.json`): DMN / WBNB pair reserves
4,281,603,633.274923848093098954 DMN / 2.255324529935348301 WBNB.

| Field | Value |
|---|---|
| V | 20,000,000,000,000,000,000 wei (20 BNB) |
| band | ±35% |
| D = Dmin | 28,125,072,066,000,000,000,000,000,000 wei (28,125,072,066 DMN) |
| Emin | 9,629,629,629,514,702,582 wei (9.629629629514702582 BNB) |
| price at drafting | 0.000000000526747621 BNB per DMN |
| price band | 0.000000000342385953 to 0.000000000711109289 BNB per DMN |
| BNB used at the drafting price | 14.814814814638003972 (5.185185185361996028 returns to the Timelock) |
| deadline | 1814313600 (2027-06-30 00:00:00 UTC), far after the expected execution |
| LP recipient | the Timelock |

## TREASURY_POLICY §5 and the allowance

§5 says: "Every allowance granted to an external contract is for the exact amount and is
closed within the same operation." With one call per proposal, the approval and its use
cannot be one operation, so the sentence cannot hold literally. Its purpose is met in
another way:

- the allowance is for the exact amount D, and proposal 4 consumes all of it: it is zero
  afterwards, with no further call;
- between the two executions (from the evening of 27/12 to the liquidity on 28/12, see the
  timeline) the router is the only spender, and the router moves tokens only from the
  caller of its own functions. No third party can use the Timelock's allowance.

Both points were tested on a mainnet fork (third-party `transferFrom` and
`addLiquidityETH` against the open allowance revert; the allowance reads 0 after
proposal 4).

## Amendment to the governance calendar

`docs/CALENDARIO_GOVERNANCE_Q1.md` writes G2 as `excludeFromFee(TIMELOCK, true)`. The
deployed function is `setExcludedFromFee(address,bool)` (selector `0x6612e66f`), and that
is what proposal 1 calls. The calendar is to be amended.

## The proposals, exactly

Governor `0x1397a7d25595B718BE6FEEDd42ed5E60F66E16De`, selector `0x82ff16c1`. The full
`propose()` calldata of each is in `docs/g4c/G4C_proposal_N_calldata.hex` (the data field
of the transaction to the Governor), its description in `G4C_proposal_N_description.txt`
(one line, ASCII, no trailing newline in the bytes sent), and the decoded fields and
hashes in `G4C_manifest.json`.

| # | Calldata bytes | Calldata keccak256 | Description bytes |
|---|---|---|---|
| 1 | 772 | `0x44c60e968b46cb67b6c9330d5235e96b738072f100ea527b16bb8c222c99158e` | 460 |
| 2 | 708 | `0x2e2d9ed475280adb562fd9ecad384395d0e6000d093a9244a31a4f81161270cc` | 461 |
| 3 | 804 | `0x8aee3bca9ee9de35661052b4292fad793f70a1d93dee89142ff9d11fc7406e42` | 490 |
| 4 | 1316 | `0x7ee4b4d54b8c586f67ea32cee33fcd8ed8228d4c802bc5eb2fe24f2d4e09508d` | 870 |

### The four descriptions

1. `G2 - Fee exemption of the treasury (G4c cycle, proposal 1 of 4). Call: DMN.setExcludedFromFee(0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891, true). The Timelock is the DAO treasury. With the exemption, treasury operations such as adding liquidity do not pay the DMN transfer fee. No fee changes for any holder. It is executed first, before the liquidity of proposal 4. Details, decoded parameters and how to verify: docs/G4C_PROPOSAL.md in the project repository.`
2. `G4 - Sweep of the unclaimed DMN (G4c cycle, proposal 2 of 4). Call: Migration.sweepUnclaimed(). After the migration window has closed (deadline 2026-12-28 01:08:44 UTC), the DMN that were not claimed move from the Migration contract to the Timelock, the DAO treasury, as the contract provides. The call reverts before the deadline and can be executed once, after it. Details, decoded parameters and how to verify: docs/G4C_PROPOSAL.md in the project repository.`
3. `G4c - Allowance for the liquidity (G4c cycle, proposal 3 of 4). Call: DMN.approve(0x10ED43C718714eb63d5aA57B78B54704E256024E, 28125072066000000000000000000), the PancakeSwap router and 28125072066 DMN. The amount is exact and proposal 4 uses all of it, so the allowance is zero afterwards. The router moves tokens only from the caller of its own functions: no third party can use this allowance. Details, decoded parameters and how to verify: docs/G4C_PROPOSAL.md in the project repository.`
4. `G4c - Liquidity at home (G4c cycle, proposal 4 of 4). Call: PancakeSwap router 0x10ED43C718714eb63d5aA57B78B54704E256024E addLiquidityETH with value 20000000000000000000 wei (20 BNB): token DMN, amountTokenDesired = amountTokenMin = 28125072066000000000000000000 (28125072066 DMN), amountETHMin = 9629629629514702582 wei (9.629629629514702582 BNB), to = the Timelock, deadline = 1814313600 (2027-06-30 00:00:00 UTC). The treasury pairs DMN from the sweep with BNB recovered from the legacy DMX pool and receives the LP tokens. It executes only while the pool price is inside the band set by these amounts (+/- 35% around the price at drafting); outside it the call reverts and stays executable. All of the DMN amount is used; the BNB that is not used returns to the Timelock. Details, decoded parameters and how to verify: docs/G4C_PROPOSAL.md in the project repository.`

## Timeline

As for G1: voting opens 1 day after the propose block's timestamp and closes 5 days
later; `queue(id)` is open to anyone from one second after the vote ends; `execute(id)`
is open to anyone 7 days after the queue transaction. So a proposal created at time T
and queued in the first second after its vote ends is executable at T + 13 days + 1 s.
**Every second of delay in sending `queue` moves that proposal's ETA by the same amount:
each queue must be sent promptly after its vote ends.**

Planned creation, the evening of 2026-12-14 (UTC), 15 minutes apart. The proposals were
created later, in the same order, with gaps of about 22, 22 and 30 minutes; the actual
times are under On-chain status. The table below is the plan.

| # | Created | Vote opens | Vote ends | Queue from | ETA |
|---|---|---|---|---|---|
| 1 G2 | 14/12 21:30 | 15/12 21:30 | 20/12 21:30 | 20/12 21:30:01 | **27/12 21:30:01** |
| 2 sweep | 14/12 21:45 | 15/12 21:45 | 20/12 21:45 | 20/12 21:45:01 | 27/12 21:45:01 |
| 3 allowance | 14/12 22:00 | 15/12 22:00 | 20/12 22:00 | 20/12 22:00:01 | **27/12 22:00:01** |
| 4 liquidity | 14/12 22:15 | 15/12 22:15 | 20/12 22:15 | 20/12 22:15:01 | 27/12 22:15:01 |

### On-chain status (15/12/2026)

| Id | Call | Transaction hash | Block | Created (UTC) | Vote ends (UTC) | Earliest ETA (UTC) |
|---|---|---|---|---|---|---|
| 1 | `setExcludedFromFee(Timelock, true)` | `0x43facd4e939621e7262ac89da5acc3193d1620058c938f30be08354a4419524d` | 139380517 | 2026-12-14 22:49:42 | 2026-12-20 22:49:42 | 2026-12-27 22:49:43 |
| 2 | `sweepUnclaimed()` | `0xd25a7013b2cc972d9ce6f6466ad256b358d454b2cb4c40f1426a06d942ecbc9a` | 139383505 | 2026-12-14 23:12:07 | 2026-12-20 23:12:07 | 2026-12-27 23:12:08 |
| 3 | `approve(router, D)` | `0x5aa2b2d7c85d8924b2feeb5126789b1dfa8f43514a71afc6cebe76741b2952be` | 139386399 | 2026-12-14 23:33:49 | 2026-12-20 23:33:49 | 2026-12-27 23:33:50 |
| 4 | `addLiquidityETH(DMN, D, D, Emin, Timelock, deadline)` | `0x2d09519ab3941a39e73caaa6ab1800bc3a3c8aa787060351ff9023bd9a7a84f1` | 139390450 | 2026-12-15 00:04:13 | 2026-12-21 00:04:13 | 2026-12-28 00:04:14 |

The planned times above were superseded by these actual times; calldata and descriptions are unchanged.

All four ETAs are before the migration deadline (28/12 01:08:44 UTC).

Note: all times in this document use the nominal deadline, 2026-12-28 01:08:44 UTC. A
protocol pause before then would shift the effective deadline by the paused time.

### Execution order

1. **Evening of 27/12: G2 (proposal 1), then the allowance (proposal 3)**, each from its
   ETA. Neither has a precondition.
2. The sweep (proposal 2) and the liquidity (proposal 4) cannot execute that evening: the
   sweep reverts until the deadline has passed, and the liquidity reverts while the
   Timelock does not hold V. Both stay queued.
3. **28/12: the owner's operation** on the legacy pool, which ends by sending the BNB to
   the Timelock.
4. **28/12: the sweep (proposal 2)**, at any time after the deadline (01:08:44 UTC). In
   the rehearsal it follows the owner's operation; it does not depend on it.
5. **Then the liquidity (proposal 4)**, after both.

G2 must be Executed before the BNB reach the Timelock: from that moment anyone can execute
the liquidity, and without the exemption it would pay the 4% DMN transfer fee.

## Creating them (for the proposer)

Done on 14-15/12/2026 (see On-chain status); the steps are kept as the record of the procedure.

1. Check the files: `node script/g4c/G4C_verify.mjs --dir docs/g4c`.
2. Send the four, in order, 15 minutes apart: 0 BNB to the Governor
   `0x1397a7d25595B718BE6FEEDd42ed5E60F66E16De` with the hex data of
   `G4C_proposal_N_calldata.hex` (MetaMask with hex data, as for G1). Before each
   signature: to = the Governor, value 0, data starts with `0x82ff16c1`, the size above.
3. Afterwards compare each transaction's input with the file
   (`G4C_verify.mjs --rpc <BSC RPC URL> --ids <id1,id2,id3,id4>`), and record id,
   transaction and block here.

Gas measured on the fork: propose 706,674 / 639,606 / 729,732 / 1,115,118; a vote 102,508;
queue 117,076 / 109,917 / 117,076 / 126,941; execute 133,695 (G2) / 239,445 (sweep) /
131,474 (allowance) / 348,655 (liquidity).

## Rehearsal on a mainnet fork

`docs/2026-12-14_REHEARSAL_G4C_FINAL.md`: the four final files sent byte for byte to the
Governor on a fork of block 139352846, at the planned creation times; voted, queued; G2
and the allowance executed at their ETAs on 27/12; the sweep and the liquidity tried that
evening and reverted, staying queued; the owner's operation on 28/12; then the sweep and
the liquidity. Every check equal to its expected value at tolerance 0. Also rehearsed:
sales of 50 B DMX into the legacy pool before the deadline, and the pool price moved by
±20% (the liquidity executes) and ±40% (it reverts and stays queued).

`docs/2026-12-14_REHEARSAL_G4C_RUN4.md` is the earlier rehearsal (draft amounts, creation
on 15/12): every wrong execution order, the liquidity before G2, the open allowance
against third parties, four bands, a price push in front of the execution, and sales into
the legacy pool before the deadline.

The rehearsal harness, the run-4 report, the owner runbook, G4C_draft.mjs and the rehearsal commits named here (04fb632, ee23909) are kept in the project's private records and are not published in this repository. The four calldata can be rebuilt and checked with script/g4c/G4C_verify.mjs alone.

## How to verify, before voting

```sh
# offline: rebuilds the four calldata from G4C_params.json and compares byte for byte
node script/g4c/G4C_verify.mjs --dir docs/g4c

# with a BSC RPC of your choice (read-only): the wiring the calls rely on and,
# now that the proposals exist, that the Governor stores exactly the published ones
node script/g4c/G4C_verify.mjs --dir docs/g4c --rpc <BSC RPC URL> --ids 1,2,3,4
```

`G4C_params.json` holds five public numbers (V, the band, D, Emin, the deadline); D and
Emin can be recomputed from the pair's reserves at block 139350639 with the formula above.
The script needs Node only, sends nothing and signs nothing.
