// G4c -- the four proposals of the cycle, built from one parameter file.
//
//   node script/g4c/G4C_build.mjs --params <G4C_params.json> --out <folder>
//
// Pure: no network, no environment, no clock. It writes, for each proposal N
// (1..4), G4C_proposal_N_calldata.hex (the bytes the proposer sends to the
// Governor: propose(target, value, data, description)) and
// G4C_proposal_N_description.txt, plus G4C_manifest.json (hashes, sizes,
// decoded parameters). G4C_verify.mjs recomputes all of it.
//
// The Governor takes ONE call per proposal, so the cycle is four proposals:
//   1. DMN.setExcludedFromFee(Timelock, true)                         (G2)
//   2. Migration.sweepUnclaimed()                                      (G4)
//   3. DMN.approve(router, D)                                          (G4c)
//   4. router.addLiquidityETH{value: V}(DMN, D, D, Emin, Timelock, deadline)   (G4c)

import fs from "node:fs";
import path from "node:path";
import url from "node:url";
import * as L from "../relocation/RUN2_lib.mjs";

export const ADDR = {
  GOVERNOR: "0x1397a7d25595B718BE6FEEDd42ed5E60F66E16De",
  TIMELOCK: "0xCdaa1CFe783a4DE642ca3Ed98A38bFdC16f30891",
  DMN: "0x160864F9945C52063A7c9f5dcd57C0C89eacbE6a",
  MIGRATION: "0x76368b60514b145617385847aCFF7b7EA9764725",
  ROUTER: "0x10ED43C718714eb63d5aA57B78B54704E256024E",
  DMN_PAIR: "0x40A97Ae210a44057603186B4BE92BAe719342AFA",
  WBNB: "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c",
};
export const PROPOSE_SIGNATURE = "propose(address,uint256,bytes,string)";
export const PROPOSE_SELECTOR = "0x82ff16c1";
/** The migration deadline (DaimonMigration.migrationDeadline on chain 56). */
export const MIGRATION_DEADLINE = 1798420124n;
/** addLiquidityETH's own deadline: far after any expected execution (2027-06-30 00:00:00 UTC). */
export const LIQUIDITY_DEADLINE = BigInt(Date.UTC(2027, 5, 30, 0, 0, 0) / 1000);

const E18 = 10n ** 18n;
const pad32 = (hex) => hex + "0".repeat((64 - (hex.length % 64)) % 64);
const iso = (ts) => new Date(Number(ts) * 1000).toISOString().replace(".000Z", " UTC").replace("T", " ");
/** 18-decimals amount, exact, without trailing zeros. */
export function exact18(v) {
  const int = v / E18;
  const frac = (v % E18).toString().padStart(18, "0").replace(/0+$/, "");
  return frac === "" ? int.toString() : `${int}.${frac}`;
}

/** Calldata of Governor.propose(target, value, data, description). */
export function proposeCalldata(target, value, dataHex, description) {
  if (L.selector(PROPOSE_SIGNATURE) !== PROPOSE_SELECTOR) throw new Error("the propose selector is not 0x82ff16c1");
  const data = L.strip0x(dataHex);
  const text = L.strip0x(L.bytesToHex(L.utf8(description)));
  const tailData = L.word(data.length / 2) + pad32(data);
  const tailText = L.word(text.length / 2) + pad32(text);
  const head = L.encodeArgs(["address", "uint256", "uint256", "uint256"], [target, value, 128n, 128n + BigInt(tailData.length / 2)]);
  return PROPOSE_SELECTOR + head + tailData + tailText;
}

/** The reverse, for a check: { target, value, data, description } from propose() calldata. */
export function decodePropose(calldataHex) {
  const h = L.strip0x(calldataHex);
  if ("0x" + h.slice(0, 8) !== PROPOSE_SELECTOR) throw new Error("not a propose() call");
  const body = h.slice(8);
  const wordAt = (i) => BigInt("0x" + body.slice(64 * i, 64 * i + 64));
  const dyn = (offset) => {
    const at = Number(offset) * 2;
    const len = Number(BigInt("0x" + body.slice(at, at + 64)));
    return body.slice(at + 64, at + 64 + 2 * len);
  };
  return { target: L.wordToAddress(wordAt(0)), value: wordAt(1), data: "0x" + dyn(wordAt(2)), description: new TextDecoder().decode(L.hexToBytes(dyn(wordAt(3)))) };
}

/**
 * Decodes the return data of Governor.proposals(id): proposer, target, value,
 * data, description, snapshotBlock, snapshotTotalVotingPower, voteStart,
 * voteEnd, forVotes, againstVotes, abstainVotes, canceled, executed, queued,
 * timelockSalt, quorumBpsSnapshot.
 */
export function decodeProposalStruct(returnHex) {
  const body = L.strip0x(returnHex);
  const wordAt = (i) => BigInt("0x" + body.slice(64 * i, 64 * i + 64));
  const dyn = (offset) => {
    const at = Number(offset) * 2;
    const len = Number(BigInt("0x" + body.slice(at, at + 64)));
    return body.slice(at + 64, at + 64 + 2 * len);
  };
  return {
    proposer: L.wordToAddress(wordAt(0)), target: L.wordToAddress(wordAt(1)), value: wordAt(2), data: "0x" + dyn(wordAt(3)), description: new TextDecoder().decode(L.hexToBytes(dyn(wordAt(4)))),
    snapshotBlock: wordAt(5), snapshotTotalVotingPower: wordAt(6), voteStart: wordAt(7), voteEnd: wordAt(8), forVotes: wordAt(9), againstVotes: wordAt(10), abstainVotes: wordAt(11),
    canceled: wordAt(12) === 1n, executed: wordAt(13) === 1n, queued: wordAt(14) === 1n, timelockSalt: "0x" + L.word(wordAt(15)), quorumBpsSnapshot: wordAt(16),
  };
}

/** Checks a parameter object and returns it with BigInt fields. */
export function readParams(p) {
  const big = (k) => {
    if (p[k] === undefined || p[k] === null) throw new Error(`G4C params: ${k} is missing`);
    return BigInt(p[k]);
  };
  const out = { valueWei: big("valueWei"), bandPct: big("bandPct"), amountDmn: big("amountDmn"), amountEthMin: big("amountEthMin"), liquidityDeadline: big("liquidityDeadline") };
  if (out.amountDmn <= 0n || out.valueWei <= 0n || out.amountEthMin <= 0n || out.amountEthMin > out.valueWei) throw new Error("G4C params: amounts out of order");
  if (out.liquidityDeadline !== LIQUIDITY_DEADLINE) throw new Error("G4C params: the liquidity deadline is not the fixed one");
  return out;
}

/** The four proposals: target, value, inner call, description, and the propose() calldata. */
export function buildProposals(params) {
  const p = readParams(params);
  const D = p.amountDmn;
  const tail = "Details, decoded parameters and how to verify: docs/G4C_PROPOSAL.md in the project repository.";
  const calls = [
    {
      key: "g2",
      title: "G2 - Fee exemption of the treasury",
      target: ADDR.DMN, value: 0n,
      signature: "setExcludedFromFee(address,bool)", args: [ADDR.TIMELOCK, true],
      description:
        `G2 - Fee exemption of the treasury (G4c cycle, proposal 1 of 4). Call: DMN.setExcludedFromFee(${ADDR.TIMELOCK}, true). The Timelock is the DAO treasury. ` +
        "With the exemption, treasury operations such as adding liquidity do not pay the DMN transfer fee. No fee changes for any holder. " +
        "It is executed first, before the liquidity of proposal 4. " + tail,
    },
    {
      key: "sweep",
      title: "G4 - Sweep of the unclaimed DMN",
      target: ADDR.MIGRATION, value: 0n,
      signature: "sweepUnclaimed()", args: [],
      description:
        "G4 - Sweep of the unclaimed DMN (G4c cycle, proposal 2 of 4). Call: Migration.sweepUnclaimed(). After the migration window has closed " +
        `(deadline ${iso(MIGRATION_DEADLINE)}), the DMN that were not claimed move from the Migration contract to the Timelock, the DAO treasury, as the contract provides. ` +
        "The call reverts before the deadline and can be executed once, after it. " + tail,
    },
    {
      key: "approve",
      title: "G4c - Allowance for the liquidity",
      target: ADDR.DMN, value: 0n,
      signature: "approve(address,uint256)", args: [ADDR.ROUTER, D],
      description:
        `G4c - Allowance for the liquidity (G4c cycle, proposal 3 of 4). Call: DMN.approve(${ADDR.ROUTER}, ${D}), the PancakeSwap router and ${exact18(D)} DMN. ` +
        "The amount is exact and proposal 4 uses all of it, so the allowance is zero afterwards. The router moves tokens only from the caller of its own functions: no third party can use this allowance. " + tail,
    },
    {
      key: "liquidity",
      title: "G4c - Liquidity at home",
      target: ADDR.ROUTER, value: p.valueWei,
      signature: "addLiquidityETH(address,uint256,uint256,uint256,address,uint256)", args: [ADDR.DMN, D, D, p.amountEthMin, ADDR.TIMELOCK, p.liquidityDeadline],
      description:
        `G4c - Liquidity at home (G4c cycle, proposal 4 of 4). Call: PancakeSwap router ${ADDR.ROUTER} addLiquidityETH with value ${p.valueWei} wei (${exact18(p.valueWei)} BNB): token DMN, ` +
        `amountTokenDesired = amountTokenMin = ${D} (${exact18(D)} DMN), amountETHMin = ${p.amountEthMin} wei (${exact18(p.amountEthMin)} BNB), to = the Timelock, deadline = ${p.liquidityDeadline} (${iso(p.liquidityDeadline)}). ` +
        "The treasury pairs DMN from the sweep with BNB recovered from the legacy DMX pool and receives the LP tokens. " +
        `It executes only while the pool price is inside the band set by these amounts (+/- ${p.bandPct}% around the price at drafting); outside it the call reverts and stays executable. ` +
        "All of the DMN amount is used; the BNB that is not used returns to the Timelock. " + tail,
    },
  ];
  return calls.map((c, i) => {
    const data = L.calldata(c.signature, c.args);
    const calldata = proposeCalldata(c.target, c.value, data, c.description);
    const back = decodePropose(calldata);
    if (!L.eqAddr(back.target, c.target) || back.value !== c.value || back.data !== data || back.description !== c.description) throw new Error(`proposal ${i + 1}: the calldata does not decode to its inputs`);
    if (/[^\x20-\x7e]/.test(c.description)) throw new Error(`proposal ${i + 1}: the description is not plain ASCII`);
    return {
      n: i + 1, key: c.key, title: c.title, target: c.target, value: c.value, signature: c.signature, args: c.args.map((a) => (typeof a === "bigint" ? a : String(a))),
      data, dataKeccak: L.keccakHex(data), description: c.description, descriptionBytes: BigInt(L.utf8(c.description).length), descriptionKeccak: L.keccakHex(L.utf8(c.description)),
      calldata, calldataBytes: BigInt((calldata.length - 2) / 2), calldataKeccak: L.keccakHex(calldata),
    };
  });
}

/** The files of one build, as { name: text }. */
export function buildFiles(params) {
  const proposals = buildProposals(params);
  const p = readParams(params);
  const files = {};
  for (const x of proposals) {
    files[`G4C_proposal_${x.n}_calldata.hex`] = x.calldata + "\n";
    files[`G4C_proposal_${x.n}_description.txt`] = x.description + "\n";
  }
  const manifest = {
    governor: ADDR.GOVERNOR, proposeSignature: PROPOSE_SIGNATURE, proposeSelector: PROPOSE_SELECTOR,
    params: { ...p, priceXLow: (p.amountEthMin * E18) / p.amountDmn, priceXHigh: (p.valueWei * E18) / p.amountDmn },
    proposals: proposals.map((x) => ({ n: x.n, title: x.title, target: x.target, value: x.value, signature: x.signature, args: x.args, data: x.data, dataKeccak: x.dataKeccak, descriptionBytes: x.descriptionBytes, descriptionKeccak: x.descriptionKeccak, calldataBytes: x.calldataBytes, calldataKeccak: x.calldataKeccak })),
  };
  files["G4C_manifest.json"] = JSON.stringify(manifest, (k, v) => (typeof v === "bigint" ? v.toString(10) : v), 2) + "\n";
  return files;
}

// ------------------------------------------------------------------ command line
if (process.argv[1] && path.resolve(process.argv[1]) === url.fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  const opt = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const paramsFile = opt("params");
  const out = opt("out");
  if (!paramsFile || !out) {
    console.error("usage: node script/g4c/G4C_build.mjs --params <G4C_params.json> --out <folder>");
    process.exit(2);
  }
  const files = buildFiles(JSON.parse(fs.readFileSync(paramsFile, "utf8")));
  fs.mkdirSync(out, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    fs.writeFileSync(path.join(out, name), text, "utf8");
    console.log(`wrote ${name}  sha256 ${L.sha256File(path.join(out, name))}`);
  }
}
