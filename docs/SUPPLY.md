# DMN supply: total and circulating

How to compute the total and the circulating supply of DMN from BNB Smart
Chain. Written for the token data sites (CoinGecko, CoinMarketCap) and for
anyone who wants to check their figures. Every number here is read from the
chain at a stated block; nothing is self-reported.

## The addresses

| | Address |
|---|---|
| DMN token (`DaimonV2`, UUPS proxy) | [`0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a`](https://bscscan.com/token/0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a) |
| Migration (`DaimonMigration`), DMX → DMN 1:1 | [`0x76368b60514b145617385847aCFF7b7EA9764725`](https://bscscan.com/address/0x76368b60514b145617385847aCFF7b7EA9764725) |
| Dead address | [`0x000000000000000000000000000000000000dEaD`](https://bscscan.com/address/0x000000000000000000000000000000000000dEaD) |
| Timelock (`DaimonTimelock`), the treasury | [`0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891`](https://bscscan.com/address/0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891) |
| Staking (`DaimonStaking`) | [`0xBb596e7308D6C5AED55cEC597D372840Cbe575b1`](https://bscscan.com/address/0xBb596e7308D6C5AED55cEC597D372840Cbe575b1) |
| PancakeSwap v2 pair DMN/WBNB | [`0x40A97Ae210a44057603186B4BE92BAe719342AFA`](https://bscscan.com/address/0x40A97Ae210a44057603186B4BE92BAe719342AFA) |

DMN has 18 decimals. All on-chain values below are in wei (10^-18 DMN).

## Definitions

**Max supply: 1,000,000,000,000 DMN.** The whole supply was minted once, at
deployment, to the Migration contract (`INITIAL_SUPPLY`). This is what the
deployed code does today: it has no mint function, so the supply can only
go down, through the burn described next, and the burn stops at the floor
`MIN_SUPPLY` = 21,000,000,000 DMN. The token is upgradeable, and only a
passed public vote followed by the seven-day delay can change its code.

**Total supply = `totalSupply()`.** The token's own counter, already net of
burns: `burnDeadBalanceToFloor()` removes DMN sent to the dead address from
`totalSupply()` (down to the floor), so burned DMN never need to be
subtracted twice.

**Circulating supply = `totalSupply()` minus the balances that nobody can
move without a vote, or ever:**

| Subtracted | Why |
|---|---|
| `balanceOf(Migration)` | The DMN that were reserved one-for-one for DMX holders during the migration. The migration closed on 2026-12-28 at 01:08:44 UTC: `claim()` no longer works, and the unclaimed DMN were swept to the Timelock by public vote on 2026-12-28 (below). The row stays because the formula and the command still read this balance. |
| `balanceOf(dead address)` | Unrecoverable. Between a buyback and the next `burnDeadBalanceToFloor()` call they still appear in `totalSupply()`; this term removes them. |
| `balanceOf(Timelock)` | The DAO treasury. Moves only by a passed Governor vote followed by the hard-coded seven-day delay. |

Not subtracted, on purpose:

- **Staked DMN** (`balanceOf(Staking)`): they belong to the individual
  holders who staked them, locked for a period each holder chose (30 to
  365 days) and withdrawable at its end; they are public holdings, not
  team or treasury holdings.
- **Pool DMN** (`balanceOf(pair)`): anyone can buy them at the market
  price at any moment; the pool is the market.
- **The token contract's own balance**: fees collected and waiting for the
  contract's automatic swap, which sells them on the market; small and
  transient.

**The migration window closed on 2026-12-28 at 01:08:44 UTC** (the
on-chain `effectiveMigrationDeadline()`, 1798420124). On 2026-12-28 the
unclaimed DMN were swept from the Migration contract to the Timelock by
`sweepUnclaimed()`, executed by public vote. The sweep did not change the
circulating figure, because both balances are subtracted. On the same day
another public vote moved DMN from the treasury into the DMN/WBNB pool:
28,125,072,066 DMN is the amount in the proposal (see
[G4C_PROPOSAL.md](G4C_PROPOSAL.md)). Those DMN count as circulating from
then on.

**The project's own legacy tokens are already out of the figure.** The
two legacy project wallets on DMX (see [TEAM_HOLDINGS.md](TEAM_HOLDINGS.md)
and the [protocol paper v0.3](protocol-paper/protocol_paper_EN.md), §11.5)
do not claim, apart from the initial-liquidity quota exchanged before the
migration window opened: their DMN stayed in the Migration contract and
reached the Timelock with the sweep, two balances the formula subtracts.
They are not counted as circulating while they sit in the treasury; like
every other DMN held there, they enter the figure only if a public vote
moves them out.

## Recompute it yourself

One command, with [Foundry](https://getfoundry.sh/)'s `cast` and `awk`.
Paste it into a shell:

```bash
RPC=${RPC:-https://bsc.drpc.org}
DMN=0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a
B=${B:-$(cast block-number --rpc-url "$RPC")}
rd() { local v; v=$(cast call "$DMN" "$@" --rpc-url "$RPC" --block "$B") || exit 1; cast from-wei "${v%% *}"; }
TS=$(rd 'totalSupply()(uint256)')
MIG=$(rd 'balanceOf(address)(uint256)' 0x76368b60514b145617385847aCFF7b7EA9764725)
DEAD=$(rd 'balanceOf(address)(uint256)' 0x000000000000000000000000000000000000dEaD)
TL=$(rd 'balanceOf(address)(uint256)' 0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891)
echo "block $B  timestamp $(cast block "$B" --rpc-url "$RPC" --field timestamp)"
echo "total        $TS"; echo "migration    $MIG"; echo "dead         $DEAD"; echo "timelock     $TL"
awk -v t="$TS" -v m="$MIG" -v d="$DEAD" -v l="$TL" 'BEGIN { printf "circulating  %.2f\n", t - m - d - l }'
```

- With no `B` it reads the latest block. `B=127249896` (or any block)
  reproduces a past reading; a block older than a few minutes needs an RPC
  that serves historical state (the default, `bsc.drpc.org`, does;
  `bsc-rpc.publicnode.com` answers only for recent blocks).
- The four `cast from-wei` lines are exact to the wei. The last line is a
  double-precision subtraction, exact to well under 0.01 DMN at this
  magnitude; for the exact circulating wei, subtract the raw integers.

## Values read on 2026-12-29

Block **142,194,537**, timestamp 1798555725 = **2026-12-29 14:48:45 UTC**,
read with direct calls (`eth_call` at that block) through one endpoint,
`bsc-dataseed.bnbchain.org`.

| | wei | DMN |
|---|---|---|
| `totalSupply()` | 1000000000000000000000000000000 | 1,000,000,000,000 |
| `balanceOf(Migration)` | 0 | 0 |
| `balanceOf(dead address)` | 0 | 0 |
| `balanceOf(Timelock)` | 530519919800317697897341985299 | 530,519,919,800.317697897341985299 |
| **Circulating** | **469480080199682302102658014701** | **469,480,080,199.682302102658014701** |

So, at that block:

- **Total supply: 1,000,000,000,000 DMN** (no burn has happened yet).
- **Circulating supply: 469,480,080,199.68 DMN**, 46.95 % of the total.
- **Max supply: 1,000,000,000,000 DMN.**

For reference, inside the circulating figure at the same block:
`balanceOf(Staking)` 424,543,316,710.24 DMN (42.45 % of the total),
`balanceOf(pair)` 32,142,275,729.48 DMN, the token contract's own balance
143,202,006.69 DMN.

During the migration the Migration balance fell with every `claim()` and
the circulating figure rose by the same amount. Since the window closed,
the circulating figure moves with the treasury's balance and with burns.
A public vote can take DMN out of the treasury; its balance also grows a
little by itself, because the treasury receives the 1 % reflection like
any other holder, and anyone can send DMN to it. A buyback sends DMN to
the dead address, which takes them out of the figure. The total supply
changes only when `burnDeadBalanceToFloor()` burns. Every figure here is a
snapshot at its block.

## Earlier reading: 2026-10-12

Block **127,249,896**, timestamp 1791825673 = **2026-10-12 17:21:13 UTC**,
read through `bsc-rpc.publicnode.com` and reproduced through
`bsc.drpc.org` with the command above.

| | wei | DMN |
|---|---|---|
| `totalSupply()` | 1000000000000000000000000000000 | 1,000,000,000,000 |
| `balanceOf(Migration)` | 658960521545839338559781021749 | 658,960,521,545.839338559781021749 |
| `balanceOf(dead address)` | 0 | 0 |
| `balanceOf(Timelock)` | 0 | 0 |
| **Circulating** | **341039478454160661440218978251** | **341,039,478,454.160661440218978251** |

So, at that block:

- **Total supply: 1,000,000,000,000 DMN** (no burn has happened yet).
- **Circulating supply: 341,039,478,454.16 DMN**, 34.10 % of the total.
- **Max supply: 1,000,000,000,000 DMN.**

For reference, inside the circulating figure at the same block:
`balanceOf(Staking)` 255,256,100,649.81 DMN (25.53 % of the total),
`balanceOf(pair)` 4,872,085,683.64 DMN, the token contract's own balance
342,384,457.44 DMN.

## How this maps to the listing forms

- **CoinGecko** (new coin listing form): Max Supply, Total Supply and
  Circulating Supply as the amounts of the 2026-12-29 reading; the dead
  address under *Burned Wallet*; the Timelock under *Vested/Locked
  Wallet*, now the only such wallet holding DMN (the Migration contract
  holds none since the sweep); no supply API (the API fields are
  optional; the project does not run one, the chain is the source).
- **CoinMarketCap** (*Add cryptoasset* form): Circulating, Total and Max
  Supply as exact unit counts (469480080199, 1000000000000,
  1000000000000); *API endpoint* fields `NA`; the three excluded addresses
  listed in the Annex A sheet as reserve addresses, with this document as
  the reference.
