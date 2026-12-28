// Tests of src/lib/locks.ts. Run from daimon-dapp/ with Node 24 or later:
//   node --test "test/*.test.mjs"
// No dependency: Node runs the TypeScript source directly (type stripping).
import { test } from "node:test";
import assert from "node:assert/strict";
import { userLocksFrom } from "../src/lib/locks.ts";

// Made-up addresses (no real account): a repeated byte each.
const USER = "0x" + "ab".repeat(20);
const OTHER = "0x" + "cd".repeat(20);
const UNIT = 10n ** 18n;

/** One successful read of locks(id), shaped like a multicall entry. */
function lock(owner, amount, withdrawn = false) {
  return {
    status: "success",
    result: [owner, amount, 1_700_000_000n, 1_800_000_000n, 1500n, (amount * 1500n) / 1000n, withdrawn],
  };
}
const failed = () => ({ status: "failure", error: new Error("rpc"), result: undefined });

/** n locks of OTHER, with the user's locks placed at the given ids. */
function scan(n, mine = {}) {
  return Array.from({ length: n }, (_, id) =>
    id in mine ? mine[id] : lock(OTHER, BigInt(id + 1) * UNIT)
  );
}

/** The rule this change removes: only the first 400 global ids were read. */
const OLD_MAX_LOCK_SCAN = 400;
const oldScan = (reads) => reads.slice(0, OLD_MAX_LOCK_SCAN);

test("no locks at all, totalStaked 0: empty and complete", () => {
  const r = userLocksFrom([], USER, 0n);
  assert.deepEqual(r, { locks: [], failedReads: 0, complete: true });
});

test("no locks at all, totalStaked not read: never complete", () => {
  assert.equal(userLocksFrom([], USER, undefined).complete, false);
  assert.equal(userLocksFrom(undefined, USER, undefined).complete, false);
});

test("445 locks, the user's only one at id 444: found, complete", () => {
  const reads = scan(445, { 444: lock(USER, 7n * UNIT) });
  const r = userLocksFrom(reads, USER, 7n * UNIT);
  assert.equal(r.locks.length, 1);
  assert.equal(r.locks[0].id, 444);
  assert.equal(r.locks[0].amount, 7n * UNIT);
  assert.equal(r.failedReads, 0);
  assert.equal(r.complete, true);
});

test("the defect: same case under the old 400 cap gives zero positions", () => {
  const reads = scan(445, { 444: lock(USER, 7n * UNIT) });
  const r = userLocksFrom(oldScan(reads), USER, 7n * UNIT);
  assert.equal(r.locks.length, 0);
  // ...and the completeness check now says so instead of "no positions".
  assert.equal(r.complete, false);
});

test("a lock at id 400 exactly: first id the old cap dropped", () => {
  const reads = scan(401, { 400: lock(USER, 3n * UNIT) });
  const r = userLocksFrom(reads, USER, 3n * UNIT);
  assert.deepEqual(r.locks.map((l) => l.id), [400]);
  assert.equal(r.complete, true);
  assert.equal(userLocksFrom(oldScan(reads), USER, 3n * UNIT).locks.length, 0);
});

test("a withdrawn lock is left out and the list is still complete", () => {
  const reads = scan(10, { 2: lock(USER, 5n * UNIT, true), 6: lock(USER, 4n * UNIT) });
  const r = userLocksFrom(reads, USER, 4n * UNIT);
  assert.deepEqual(r.locks.map((l) => l.id), [6]);
  assert.equal(r.complete, true);
});

test("every lock withdrawn, totalStaked 0: empty and complete", () => {
  const reads = scan(5, { 1: lock(USER, 5n * UNIT, true) });
  const r = userLocksFrom(reads, USER, 0n);
  assert.equal(r.locks.length, 0);
  assert.equal(r.complete, true);
});

test("the read of one of the user's locks failed: incomplete", () => {
  const reads = scan(445, { 12: lock(USER, 2n * UNIT), 444: failed() });
  const r = userLocksFrom(reads, USER, 9n * UNIT); // 2 found + 7 behind the failed read
  assert.deepEqual(r.locks.map((l) => l.id), [12]);
  assert.equal(r.failedReads, 1);
  assert.equal(r.complete, false);
});

test("the user's only lock failed to read: incomplete, never 'empty'", () => {
  const reads = scan(20, { 19: failed() });
  const r = userLocksFrom(reads, USER, 7n * UNIT);
  assert.equal(r.locks.length, 0);
  assert.equal(r.failedReads, 1);
  assert.equal(r.complete, false);
});

test("missing reads (holes, null, malformed) count as failed", () => {
  const reads = scan(6, { 5: lock(USER, 1n * UNIT) });
  reads[0] = undefined;
  reads[1] = null;
  reads[2] = { status: "success", result: ["0x00", 1n] };
  delete reads[3];
  const r = userLocksFrom(reads, USER, 1n * UNIT);
  assert.equal(r.failedReads, 4);
  assert.deepEqual(r.locks.map((l) => l.id), [5]);
});

test("a failed read with totalStaked not read: incomplete", () => {
  const reads = scan(8, { 3: failed() });
  assert.equal(userLocksFrom(reads, USER, undefined).complete, false);
});

test("a failed read of someone else's lock, sum still equal: complete, counted", () => {
  // totalStaked proves no lock of the user is behind the failed read.
  const reads = scan(8, { 3: failed(), 5: lock(USER, 6n * UNIT) });
  const r = userLocksFrom(reads, USER, 6n * UNIT);
  assert.equal(r.failedReads, 1);
  assert.equal(r.complete, true);
});

test("address in a different case: same positions", () => {
  const reads = scan(30, { 7: lock(USER.toLowerCase(), 2n * UNIT), 29: lock(USER, 3n * UNIT) });
  const upper = "0x" + USER.slice(2).toUpperCase();
  const r = userLocksFrom(reads, upper, 5n * UNIT);
  assert.deepEqual(r.locks.map((l) => l.id), [7, 29]);
  assert.equal(r.complete, true);
  const r2 = userLocksFrom(
    scan(30, { 7: lock(upper, 2n * UNIT), 29: lock(upper, 3n * UNIT) }),
    USER.toLowerCase(),
    5n * UNIT
  );
  assert.deepEqual(r2.locks.map((l) => l.id), [7, 29]);
  assert.equal(r2.complete, true);
});

test("totalStaked different from the sum found: incomplete either way", () => {
  const reads = scan(10, { 4: lock(USER, 5n * UNIT) });
  assert.equal(userLocksFrom(reads, USER, 6n * UNIT).complete, false);
  assert.equal(userLocksFrom(reads, USER, 4n * UNIT).complete, false);
});

test("no address: nothing found, not complete", () => {
  const r = userLocksFrom(scan(3), undefined, 0n);
  assert.equal(r.locks.length, 0);
  assert.equal(r.complete, false);
});
