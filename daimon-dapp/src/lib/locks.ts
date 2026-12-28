/*
 * The connected wallet's staking positions, from the raw reads of
 * DaimonStaking.locks(id) for EVERY id from 0 to nextLockId - 1.
 *
 * Pure on purpose (no React, no wagmi, no viem): the page passes what it read
 * and renders what comes back, and the tests in test/locks.test.mjs run this
 * file directly with `node --test`.
 *
 * Tuple of the public getter `locks(id)`:
 *  0 owner, 1 amount, 2 start, 3 unlockTime, 4 multiplierX1000,
 *  5 votingPowerGranted, 6 withdrawn
 *
 * COMPLETENESS. In DaimonStaking, totalStaked[user] moves in two places only:
 * stake() adds the new lock's amount and withdraw() subtracts the amount of
 * the lock it marks withdrawn. A lock's owner and amount never change, and a
 * zero amount cannot be staked. So totalStaked(user) is exactly the sum of the
 * amounts of the user's locks that are not withdrawn, and the list built here
 * is complete if and only if its amounts add up to totalStaked(user). A read
 * that failed, a read that is missing, a scan that stopped early or a
 * totalStaked that was not read all end the same way: not complete, and the
 * page must then never say "no active positions".
 */

export type UserLock = {
  id: number;
  owner: `0x${string}`;
  amount: bigint;
  unlockTime: bigint;
  multiplierX1000: bigint;
  votingPowerGranted: bigint;
  withdrawn: boolean;
};

/** One entry of a multicall answer (wagmi's useReadContracts), or a hole. */
export type LockRead =
  | { status?: "success" | "failure"; result?: unknown; error?: unknown }
  | null
  | undefined;

export type UserLocks = {
  /** The user's locks that are not withdrawn, in id order. */
  locks: UserLock[];
  /** How many of the given reads carried no usable answer. */
  failedReads: number;
  /** True only when totalStaked was read and equals the sum found. */
  complete: boolean;
};

function parseLock(read: LockRead, id: number): UserLock | null {
  if (!read || read.status === "failure") return null;
  const r = read.result;
  if (!Array.isArray(r) || r.length < 7) return null;
  const [owner, amount, , unlockTime, multiplierX1000, votingPowerGranted, withdrawn] = r;
  if (
    typeof owner !== "string" ||
    typeof amount !== "bigint" ||
    typeof unlockTime !== "bigint" ||
    typeof multiplierX1000 !== "bigint" ||
    typeof votingPowerGranted !== "bigint" ||
    typeof withdrawn !== "boolean"
  ) {
    return null;
  }
  return {
    id,
    owner: owner as `0x${string}`,
    amount,
    unlockTime,
    multiplierX1000,
    votingPowerGranted,
    withdrawn,
  };
}

/**
 * @param reads       the answers of locks(0) … locks(n - 1), index = lock id
 * @param address     the wallet whose positions are wanted
 * @param totalStaked DaimonStaking.totalStaked(address), undefined if not read
 */
export function userLocksFrom(
  reads: readonly LockRead[] | undefined,
  address: string | undefined,
  totalStaked: bigint | undefined
): UserLocks {
  const locks: UserLock[] = [];
  let failedReads = 0;
  let sum = 0n;
  const me = address?.toLowerCase();

  const list = reads ?? [];
  // A plain loop, not forEach: a sparse array's holes are reads that are
  // missing, and they must be counted.
  for (let id = 0; id < list.length; id++) {
    const lock = parseLock(list[id], id);
    if (lock === null) {
      failedReads++;
      continue;
    }
    if (me === undefined || lock.owner.toLowerCase() !== me || lock.withdrawn) continue;
    locks.push(lock);
    sum += lock.amount;
  }

  const complete = me !== undefined && totalStaked !== undefined && sum === totalStaked;
  return { locks, failedReads, complete };
}
