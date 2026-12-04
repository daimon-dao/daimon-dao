# Post-quantum readiness note

State of 4 December 2026. This note records what was read, where, and how
anyone can repeat it.

**In one sentence: there are no signature checks in the code; security rests on
the chain's accounts, the same for every contract on BNB Chain.**

This is not a claim that Daimon is "quantum-safe". The contracts have no
signature scheme of their own that would need replacing. Every account that
calls them, and BNB Smart Chain itself, still signs with elliptic-curve keys
(secp256k1 ECDSA). What that means in practice is in
[section 4](#4-what-depends-on-the-chain).

## 1. When and where the facts were read

| | |
|---|---|
| Date | 2026-12-04, 14:45:53 to 14:51:53 UTC |
| Chain | BNB Smart Chain, chain id 56 |
| Blocks | **137397411 to 137398211** |
| Method | read-only calls at the latest block; the block number was noted before and after each value |
| Endpoint | `https://bsc-dataseed.bnbchain.org` (public) |
| Source | this repository at the tag `audit-final` (`87ac723`) |

No transaction was sent and no wallet or key was used.

## 2. The source check

The five contracts in `src/` (`DaimonV2`, `DaimonTimelock`, `DaimonGovernor`,
`DaimonStaking`, `DaimonMigration`) were searched for `ecrecover`, `ECDSA`,
`EIP712`, `permit`, `BySig` (which covers `castVoteBySig` and `delegateBySig`),
`isValidSignature`, `SignatureChecker`, `DOMAIN_SEPARATOR` and `Nonces`.
**The search returns nothing.**

| Feature | In `src/`? | What the code has instead |
|---|---|---|
| `ecrecover` / ECDSA library | No | no import, no call |
| EIP-712 domain or typed data | No | — |
| `permit` (ERC-2612) on DMN | No | `approve`, `increaseAllowance`, `decreaseAllowance` only |
| `castVoteBySig` | No | `castVote(uint256,uint8)` only; the weight is read for the sender |
| `delegateBySig`, or any delegation | No | voting power comes from the staker's own locks and cannot be delegated |
| EIP-1271 contract signatures | No | — |

Every permission in the five contracts is decided by who sends the transaction
(`msg.sender`): a role, the guardian, the governance address, or the owner of a
staking lock.

`git diff audit-final -- src/` is empty: the source in this repository is the
audited source.

## 3. Facts on chain

Each row is a call anyone can repeat on [BscScan](https://bscscan.com): open the
contract's address, tab **Contract**, then **Read Contract** (Timelock,
Governor, Staking, Migration, pair) or **Read as Proxy** (DMN and the guardian
Safe). "Blocks" is the block number before and after the read.

### Addresses

| Name | Address |
|---|---|
| DMN (`DaimonV2`, UUPS proxy) | `0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a` |
| Timelock (`DaimonTimelock`) | `0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891` |
| Governor (`DaimonGovernor`) | `0x1397a7d25595B718BE6FEEDd42ed5E60F66E16De` |
| Staking (`DaimonStaking`) | `0xBb596e7308D6C5AED55cEC597D372840Cbe575b1` |
| Migration (`DaimonMigration`) | `0x76368b60514b145617385847aCFF7b7EA9764725` |
| Guardian (Safe multisig) | `0x37F45839765AD3418E29c97d5D92407Ddbf5c7a8` |
| PancakeSwap v2 pair DMN/WBNB | `0x40A97Ae210a44057603186B4BE92BAe719342AFA` |
| Deployer | `0x4D38C9FE5250235dc99D3e098cd515B008aCa26e` |
| Zero address | `0x0000000000000000000000000000000000000000` |

### Role identifiers (the first argument of `hasRole`)

| Role | Value |
|---|---|
| Timelock `PROPOSER_ROLE` | `0xb09aa5aeb3702cfd50b6b62bc4532604938f21248a27a1d5ca736082b6819cc1` |
| Timelock `EXECUTOR_ROLE` | `0xd8aa0f3194971a2a116679f7c2090f6939c8d4e01a2a8d7e41d55e5351469e63` |
| Timelock `CANCELLER_ROLE` | `0xfd643c72710c63c0180259aba6b2d05451e3591a24e58b62239378085726f783` |
| DMN `GOVERNANCE_ROLE` | `0x71840dc4906352362b0cdaf79870196c8e42acafade72d5d5a6d59291253ceb1` |
| DMN `GUARDIAN_ROLE` | `0x55435dd261a4b9b3364963f7738a7a662ad9c84396d64be3365284bb7f0a5041` |
| `DEFAULT_ADMIN_ROLE` (both) | `0x0000000000000000000000000000000000000000000000000000000000000000` |

### Timelock — Read Contract

| Function (argument) | Value | Blocks |
|---|---|---|
| `getMinDelay()` | 604800 = 7 days | 137397467 – 137397472 |
| `guardianAuthorityExpiry()` | 1885252112 = 2029-09-28 01:08:32 UTC | 137397472 – 137397478 |
| `getRoleAdmin(role)`, each of the four roles | `DEFAULT_ADMIN_ROLE` | 137397478 – 137397632 |
| `hasRole(PROPOSER_ROLE, account)` | **true** for the Governor; false for the Timelock, the guardian Safe, the deployer, the zero address | 137397484 – 137397526 |
| `hasRole(EXECUTOR_ROLE, account)` | **true** for the Governor; false for the other four | 137397531 – 137397574 |
| `hasRole(CANCELLER_ROLE, account)` | **true** for the Governor, the Timelock and the guardian Safe; false for the deployer and the zero address | 137397580 – 137397626 |
| `hasRole(DEFAULT_ADMIN_ROLE, account)` | **true** for the Timelock itself; false for the other four | 137397632 – 137397681 |

The Governor holds the canceller role because `Governor.cancel`, which only the
guardian can call, needs it.

### DMN — Read as Proxy

| Function (argument) | Value | Blocks |
|---|---|---|
| Implementation (shown at the top of "Read as Proxy") | `0xa7bc2d4d35e49bdfc8329e3673d7de520832941c`, the same as in the [launch record](MAINNET_LAUNCH_RECORD.md) | 137397687 – 137397692 |
| EIP-1967 admin slot | zero address: the proxy has no separate admin | 137397692 – 137397695 |
| `hasRole(GOVERNANCE_ROLE, account)` (this role authorises upgrades) | **true** for the Timelock; false for the Governor, the guardian Safe, the deployer, the zero address | 137397700 – 137397741 |
| `hasRole(GUARDIAN_ROLE, account)` | **true** for the guardian Safe; false for the other four | 137397746 – 137397790 |
| `hasRole(DEFAULT_ADMIN_ROLE, account)` | false for all five | 137397794 – 137397834 |
| `getRoleAdmin(GOVERNANCE_ROLE)`, `getRoleAdmin(GUARDIAN_ROLE)` | `GOVERNANCE_ROLE` | 137397695 – 137397746 |
| `marketingWallet()` | the Timelock | 137397834 – 137397839 |
| `stakingContract()` / `migrationContract()` | Staking / Migration | 137397839 – 137397848 |
| `guardianExpiry()` | 1885252112, equal to the Timelock and the Governor | 137397860 – 137397865 |
| `isPaused()` | false | 137397865 – 137397870 |
| `totalSupply()` | 1,000,000,000,000 DMN | 137397870 – 137397877 |
| `balanceOf(deployer)` | 0 | 137397877 – 137397922 |

### Staking, Migration, Governor — Read Contract

None of the three has an `owner` or `admin` function.

| Contract | Function (argument) | Value | Blocks |
|---|---|---|---|
| Staking | `isGovernance(Timelock)` | **true** | 137397935 – 137397940 |
| Staking | `isGovernance(account)` for the Governor, the guardian Safe, the deployer, the zero address | false | 137397930 – 137397969 |
| Staking | `totalStakedAmount()` | 402,955,750,925.13 DMN, 40.30% of the supply | 137397969 – 137397975 |
| Migration | `governance()` / `treasury()` | the Timelock / the Timelock | 137398014 – 137398026 |
| Governor | `guardian()` | the guardian Safe | 137397411 – 137397421 |
| Governor | `timelock()` / `staking()` | the Timelock / Staking | 137397421 – 137397432 |
| Governor | `guardianAuthorityExpiry()` | 1885252112 | 137397432 – 137397437 |
| Governor | `quorumBps()` | 1000 = 10% | 137397437 – 137397443 |
| Governor | `proposalCount()` | 1 | 137397449 – 137397460 |

### Guardian Safe — Read as Proxy

| Function (argument) | Value | Blocks |
|---|---|---|
| `VERSION()` | 1.4.1 | 137398158 – 137398163 |
| `getThreshold()` | 2 | 137398163 – 137398168 |
| `getOwners()` | 3 owners | 137398174 – 137398178 |
| `getModulesPaginated(0x0000000000000000000000000000000000000001, 10)` | no modules | 137398178 – 137398184 |
| `isOwner(deployer)` | false | 137398123 – 137398128 |

### Pair DMN/WBNB (the LP token) — Read Contract

| Function (argument) | Value | Blocks |
|---|---|---|
| `totalSupply()` | 97828093424055675224914 | 137398066 – 137398071 |
| `balanceOf(Timelock)` | 97828093424055675223914 | 137398071 – 137398077 |
| `balanceOf(zero address)` | 1000, the minimum every PancakeSwap v2 pair locks for ever when it is created | 137398077 – 137398083 |
| `balanceOf(deployer)`, `balanceOf(guardian Safe)` | 0, 0 | 137398083 – 137398108 |

### What the facts say

- No contract has an owner.
- The treasury has no key. The LP tokens sit in the Timelock, a contract. Only
  the Governor can schedule and execute on it, after a public vote and a delay
  of 7 days, which is a floor written in the code.
- DMN is the only upgradeable contract. An upgrade can be authorised only by the
  Timelock, so only by a proposal that passed and waited the delay.
- The deployer holds no role, no DMN and no LP tokens, and is not an owner of
  the guardian Safe.
- The guardian can cancel a proposal and pause the token for windows of at most
  14 days. It cannot propose, execute, upgrade, change a parameter or move
  funds. Its authority ends on 2029-09-28, a date that cannot be changed and is
  the same in the token, the Timelock and the Governor.

### Limits of these reads

- `hasRole` and `isGovernance` answer for the accounts asked: the Governor, the
  Timelock, the guardian Safe, the deployer and the zero address. The contracts
  do not list their role holders. The complete history is in the `RoleGranted`,
  `RoleRevoked` and `GovernanceSet` events (BscScan, tab **Events**), which were
  not read for this note.
- The deployed bytecode was not compared with the source again for this note.
  The contracts are verified on BscScan.
- The OpenZeppelin library files that `src/` imports were not opened for this
  note. `src/` imports none of their signature utilities.

## 4. What depends on the chain

The contracts add no signature dependency of their own. What remains is shared
with every contract on BNB Smart Chain:

- **Accounts use elliptic-curve keys.** Every transaction on BNB Smart Chain is
  signed with secp256k1 ECDSA. Whoever holds an account's key can do whatever
  that account is allowed to do: transfer its DMN, vote with its locks, claim
  its rewards. A change of signature scheme for accounts is a matter for the
  chain, not for these contracts.
- **The guardian is a Safe.** The Safe (version 1.4.1, a third-party contract
  outside `src/`) checks the signatures of its owners, 2 out of 3, and those
  owners are ordinary accounts. Its powers are the two listed above and end on
  2029-09-28. The Safe can replace its own owners. The guardian itself can be
  replaced by a governance proposal.
- **Staked DMN stays with its address until unlock.** A staking lock has no
  transfer function: only the address that created it can withdraw it, and only
  after it unlocks (up to 365 days). A staker cannot move a running lock to a
  new address. 40.30% of the supply was staked at the time of the read.
- **Roles can be moved by a public process.** A role can be granted to a new
  address by a proposal: 1 day before voting, 5 days of voting and 7 days in
  the Timelock, 13 days at least, all visible on chain.

## 5. How to verify

Source, with a clone of this repository:

```sh
git diff audit-final -- src/
git grep -n -i -E "ecrecover|ECDSA|EIP712|permit|BySig|isValidSignature|SignatureChecker|DOMAIN_SEPARATOR|Nonces" audit-final -- src/
```

Both commands print nothing.

Chain, with a browser:

1. Open an address from the table above on `https://bscscan.com/address/<address>`.
2. Tab **Contract**, then **Read Contract**, or **Read as Proxy** for DMN and
   the guardian Safe.
3. Open the function, paste the arguments from the tables (a role identifier,
   an address) and press **Query**.
4. Compare the answer with the "Value" column. The values are those of blocks
   137397411 to 137398211; anything governance has changed since then is in the
   Governor's proposals and in the events of each contract.
