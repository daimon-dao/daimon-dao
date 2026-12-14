// G4c -- verification of the four proposals. Anyone can run it; Node only, no dependency.
//
//   node script/g4c/G4C_verify.mjs [--dir docs/g4c]
//       Offline. Rebuilds the four propose() calldata and descriptions from
//       G4C_params.json and compares them, byte for byte, with the published
//       files; decodes every call and prints the price band.
//
//   node script/g4c/G4C_verify.mjs [--dir docs/g4c] --rpc <BSC RPC URL> [--ids a,b,c,d]
//       Also reads chain 56 (read-only eth_call, the RPC is the reader's
//       choice): the wiring the calls rely on and, with --ids, that the four
//       proposals stored in the Governor are exactly the published ones.
//
// Exit code 0 when every line is "ok", 1 otherwise. Nothing is sent or signed.

import fs from "node:fs";
import path from "node:path";
import * as L from "../relocation/RUN2_lib.mjs";
import { ADDR, buildFiles, buildProposals, decodePropose, decodeProposalStruct, readParams, exact18, MIGRATION_DEADLINE, LIQUIDITY_DEADLINE } from "./G4C_build.mjs";

const argv = process.argv.slice(2);
const opt = (name) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
};
const dir = path.resolve(opt("dir") ?? path.join("docs", "g4c"));
const rpcUrl = opt("rpc");
const ids = opt("ids") ? opt("ids").split(",").map((x) => BigInt(x.trim())) : null;
const E18 = 10n ** 18n;

let failed = 0;
const line = (ok, text) => {
  if (!ok) failed += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${text}`);
};
const iso = (ts) => new Date(Number(ts) * 1000).toISOString().replace(".000Z", " UTC").replace("T", " ");

async function main() {
  const paramsFile = path.join(dir, "G4C_params.json");
  if (!fs.existsSync(paramsFile)) throw new Error(`no G4C_params.json in ${dir}`);
  const raw = JSON.parse(fs.readFileSync(paramsFile, "utf8"));
  const p = readParams(raw);
  const proposals = buildProposals(raw);
  const files = buildFiles(raw);

  console.log(`G4c parameters (${paramsFile})`);
  console.log(`  V     ${p.valueWei} wei = ${exact18(p.valueWei)} BNB (the value of proposal 4)`);
  console.log(`  D     ${p.amountDmn} wei = ${exact18(p.amountDmn)} DMN (approved by proposal 3, added by proposal 4)`);
  console.log(`  Emin  ${p.amountEthMin} wei = ${exact18(p.amountEthMin)} BNB`);
  console.log(`  price band: ${exact18((p.amountEthMin * E18) / p.amountDmn)} .. ${exact18((p.valueWei * E18) / p.amountDmn)} BNB per DMN (+/- ${p.bandPct}% around the price at drafting)`);
  console.log(`  addLiquidityETH deadline ${p.liquidityDeadline} = ${iso(p.liquidityDeadline)}; migration deadline ${MIGRATION_DEADLINE} = ${iso(MIGRATION_DEADLINE)}`);
  console.log();

  // ---- 1. the published files are what the parameters give
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(dir, name);
    const have = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
    line(have === text, `${name}: ${have === null ? "missing" : have === text ? "equals the rebuilt file" : "DIFFERS from the rebuilt file"}`);
  }
  console.log();

  // ---- 2. every published calldata, decoded
  for (const x of proposals) {
    const file = path.join(dir, `G4C_proposal_${x.n}_calldata.hex`);
    if (!fs.existsSync(file)) continue;
    const hex = fs.readFileSync(file, "utf8").trim();
    const d = decodePropose(hex);
    console.log(`proposal ${x.n} of 4: ${x.title}`);
    console.log(`  to the Governor ${ADDR.GOVERNOR}: propose(target, value, data, description), ${(hex.length - 2) / 2} bytes, keccak256 ${L.keccakHex(hex)}`);
    console.log(`  target ${d.target}; value ${d.value} wei; data ${d.data}`);
    console.log(`  = ${x.signature} with [${x.args.join(", ")}]`);
    line(L.eqAddr(d.target, x.target) && d.value === x.value && d.data === x.data, `proposal ${x.n}: target, value and data decode to the call above (selector ${d.data.slice(0, 10)} = ${L.selector(x.signature)})`);
    line(d.description === x.description, `proposal ${x.n}: description of ${L.utf8(d.description).length} bytes, keccak256 ${L.keccakHex(L.utf8(d.description))}`);
  }
  line(proposals[2].args[1] === proposals[3].args[1] && proposals[3].args[1] === proposals[3].args[2], "the amount approved by proposal 3 = amountTokenDesired = amountTokenMin of proposal 4 (the allowance is used in full)");
  line(L.eqAddr(proposals[3].args[4], ADDR.TIMELOCK), "the LP tokens of proposal 4 go to the Timelock");
  line(BigInt(proposals[3].args[5]) === LIQUIDITY_DEADLINE, "the deadline of proposal 4 is the fixed one");
  console.log();

  // ---- 3. the chain (optional)
  if (rpcUrl) {
    const call = async (to, signature, args = []) => L.rpcUpstream(rpcUrl, "eth_call", [{ to, data: L.calldata(signature, args) }, "latest"]);
    const chainId = BigInt(await L.rpcUpstream(rpcUrl, "eth_chainId"));
    line(chainId === 56n, `chain id ${chainId}`);
    const addrOf = async (to, signature, args = []) => L.wordToAddress(L.words(await call(to, signature, args))[0]);
    const uintOf = async (to, signature, args = []) => L.words(await call(to, signature, args))[0];
    line(L.eqAddr(await addrOf(ADDR.GOVERNOR, "timelock()"), ADDR.TIMELOCK), "Governor.timelock() is the Timelock");
    line(L.eqAddr(await addrOf(ADDR.MIGRATION, "treasury()"), ADDR.TIMELOCK), "Migration.treasury() is the Timelock");
    line((await uintOf(ADDR.MIGRATION, "migrationDeadline()")) === MIGRATION_DEADLINE, "Migration.migrationDeadline() is the published deadline");
    line(L.eqAddr(await addrOf(ADDR.ROUTER, "WETH()"), ADDR.WBNB), "router.WETH() is WBNB");
    const factory = await addrOf(ADDR.ROUTER, "factory()");
    line(L.eqAddr(await addrOf(factory, "getPair(address,address)", [ADDR.DMN, ADDR.WBNB]), ADDR.DMN_PAIR), "the router's factory maps DMN / WBNB to the DMN pair");
    const [r0, r1] = L.words(await call(ADDR.DMN_PAIR, "getReserves()"));
    const token0 = await addrOf(ADDR.DMN_PAIR, "token0()");
    const [rDmn, rWbnb] = L.eqAddr(token0, ADDR.DMN) ? [r0, r1] : [r1, r0];
    const needed = (p.amountDmn * rWbnb) / rDmn;
    console.log(`  pool now: ${exact18(rDmn)} DMN / ${exact18(rWbnb)} WBNB, price ${exact18((rWbnb * E18) / rDmn)} BNB per DMN; D needs ${exact18(needed)} BNB at this price`);
    console.log(`  inside the band now: ${needed >= p.amountEthMin && needed <= p.valueWei ? "yes" : "NO (proposal 4 would revert at this price, and stay executable)"}`);
    console.log(`  Timelock now: ${exact18(BigInt(await L.rpcUpstream(rpcUrl, "eth_getBalance", [ADDR.TIMELOCK, "latest"])))} BNB, ${exact18(await uintOf(ADDR.DMN, "balanceOf(address)", [ADDR.TIMELOCK]))} DMN; fee-exempt on DMN: ${(await uintOf(ADDR.DMN, "isExcludedFromFee(address)", [ADDR.TIMELOCK])) === 1n}; allowance to the router: ${await uintOf(ADDR.DMN, "allowance(address,address)", [ADDR.TIMELOCK, ADDR.ROUTER])}`);
    if (ids) {
      if (ids.length !== 4) throw new Error("--ids needs four proposal ids, in the order of the cycle");
      for (let i = 0; i < 4; ++i) {
        const s = decodeProposalStruct(await call(ADDR.GOVERNOR, "proposals(uint256)", [ids[i]]));
        const x = proposals[i];
        line(L.eqAddr(s.target, x.target) && s.value === x.value && s.data === x.data && s.description === x.description, `Governor proposal ${ids[i]} stores proposal ${x.n} of the cycle exactly (target, value, data, description)`);
        console.log(`  voting ${iso(s.voteStart)} .. ${iso(s.voteEnd)}; state ${await uintOf(ADDR.GOVERNOR, "state(uint256)", [ids[i]])} (0 Pending, 1 Active, 2 Defeated, 3 Succeeded, 4 Queued, 5 Executed, 6 Canceled)`);
      }
    }
    console.log();
  }
  console.log(failed === 0 ? "RESULT: every check is ok" : `RESULT: ${failed} check(s) FAILED`);
  process.exit(failed === 0 ? 0 : 1);
}
main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exit(1);
});
