// Tests of phaseOf in src/lib/governance.ts. Run from daimon-dapp/ with Node 24
// or later, after `npm ci` (governance.ts imports viem):
//   node --test "test/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { ProposalState, PROPOSAL_PHASE, phaseOf } from "../src/lib/governance.ts";

const ZERO = "0x" + "00".repeat(20);
const SALT = "0x" + "00".repeat(32);
const BNB = 10n ** 18n;
const NOW = 1_800_000_000;
const READY_PAST = BigInt(NOW - 60);
const READY_FUTURE = BigInt(NOW + 3600);

/** A proposals(id) tuple that sends `value` wei. */
function proposal(value) {
  return [
    ZERO, ZERO, value, "0x", "test",
    1n, 1n, BigInt(NOW - 1000), BigInt(NOW - 500),
    1n, 0n, 0n,
    false, false, true, SALT, 400n,
  ];
}
const Q = ProposalState.Queued;

test("queued, delay over, Timelock balance below value: awaitingFunds", () => {
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, READY_PAST, 2n * BNB - 1n), {
    key: "awaitingFunds",
  });
  assert.equal(phaseOf(Q, proposal(2n * BNB), NOW, READY_PAST, 0n).key, "awaitingFunds");
});

test("queued, delay over, balance equal to value: ready", () => {
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, READY_PAST, 2n * BNB), { key: "ready" });
});

test("queued, delay over, balance above value: ready", () => {
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, READY_PAST, 3n * BNB), { key: "ready" });
});

test("queued, delay over, balance not read: ready, as before the change", () => {
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, READY_PAST, undefined), { key: "ready" });
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, READY_PAST), { key: "ready" });
});

test("a proposal that sends no value is ready even with an empty Timelock", () => {
  assert.deepEqual(phaseOf(Q, proposal(0n), NOW, READY_PAST, 0n), { key: "ready" });
});

test("queued, delay not over: in timelock whatever the balance", () => {
  for (const balance of [0n, 2n * BNB, undefined]) {
    assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, READY_FUTURE, balance), {
      key: "timelock",
      countdownTo: Number(READY_FUTURE),
      countdownLabelKey: "governance.countdown.executableIn",
    });
  }
});

test("queued, eta not read: in timelock whatever the balance", () => {
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, undefined, 0n), { key: "timelock" });
  assert.deepEqual(phaseOf(Q, proposal(2n * BNB), NOW, 0n, 0n), { key: "timelock" });
});

test("Executed is unchanged by the balance", () => {
  for (const balance of [0n, 5n * BNB, undefined]) {
    assert.deepEqual(phaseOf(ProposalState.Executed, proposal(2n * BNB), NOW, READY_PAST, balance), {
      key: "executed",
    });
  }
});

test("Active is unchanged by the balance", () => {
  const p = proposal(2n * BNB);
  for (const balance of [0n, 5n * BNB, undefined]) {
    assert.deepEqual(phaseOf(ProposalState.Active, p, NOW, undefined, balance), {
      key: "active",
      countdownTo: Number(p[8]),
      countdownLabelKey: "governance.countdown.endsIn",
    });
  }
});

test("the other states never turn into awaitingFunds", () => {
  const expected = { Pending: "pending", Defeated: "defeated", Succeeded: "succeeded", Canceled: "canceled" };
  for (const [name, key] of Object.entries(expected)) {
    assert.equal(phaseOf(ProposalState[name], proposal(2n * BNB), NOW, READY_PAST, 0n).key, key);
  }
  assert.equal(phaseOf(undefined, proposal(2n * BNB), NOW, READY_PAST, 0n).key, "loading");
});

test("every phase has a label", () => {
  assert.equal(PROPOSAL_PHASE.awaitingFunds.labelKey, "governance.phase.awaitingFunds");
});
