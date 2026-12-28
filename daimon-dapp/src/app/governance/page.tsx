"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount, useBalance, useReadContract, useReadContracts } from "wagmi";
import { isAddress, isHex } from "viem";
import { ADDRESSES } from "@/config/contracts";
import { daimonGovernorAbi } from "@/config/abis/daimonGovernor";
import { daimonTimelockAbi } from "@/config/abis/daimonTimelock";
import { daimonStakingAbi } from "@/config/abis/daimonStaking";
import { ConnectButton } from "@/components/ConnectButton";
import { TxStatus } from "@/components/TxStatus";
import { useI18n } from "@/components/LocaleProvider";
import { useTx } from "@/hooks/useTx";
import { useNow } from "@/hooks/useNow";
import { usePaused } from "@/components/PausedBanner";
import { shortAddress } from "@/lib/format";
import { useFormat } from "@/hooks/useFormat";
import {
  PROPOSAL_PHASE,
  ProposalState,
  phaseOf,
  timelockOperationId,
  type ProposalTuple,
} from "@/lib/governance";

const governor = { address: ADDRESSES.daimonGovernor, abi: daimonGovernorAbi } as const;
const timelock = { address: ADDRESSES.daimonTimelock, abi: daimonTimelockAbi } as const;
const staking = { address: ADDRESSES.daimonStaking, abi: daimonStakingAbi } as const;

export default function Governance() {
  const { t } = useI18n();
  const { isConnected } = useAccount();
  const [showAdvanced, setShowAdvanced] = useState(false);
  // true for a few seconds after proposalCount GROWS: closes the form, shows
  // the banner and highlights the just-created card. Driven by the count (not
  // by the form component) so it works even if the user closed the form before
  // confirmation — the proposal #1 bug scenario.
  const [justCreated, setJustCreated] = useState(false);

  const { data: countData, isLoading: countLoading } = useReadContracts({
    contracts: [
      { ...governor, functionName: "proposalCount" },
      { ...governor, functionName: "proposalThreshold" },
    ],
  });
  const proposalCount = Number((countData?.[0]?.result as bigint | undefined) ?? 0n);

  const prevCount = useRef<number | null>(null);
  useEffect(() => {
    if (countData?.[0]?.result === undefined) return; // count not yet read
    if (prevCount.current === null) {
      prevCount.current = proposalCount;
      return;
    }
    if (proposalCount > prevCount.current) {
      prevCount.current = proposalCount;
      setShowAdvanced(false);
      setJustCreated(true);
      const t = window.setTimeout(() => setJustCreated(false), 8000);
      return () => window.clearTimeout(t);
    }
    prevCount.current = proposalCount;
  }, [proposalCount, countData]);
  // Il quorum bps NON si legge piu' live: ogni proposta porta il proprio
  // quorumBpsSnapshot (indice 16 del tuple, fix #37) e la card usa quello.
  const threshold = countData?.[1]?.result as bigint | undefined;

  // Sort from most recent
  const ids = useMemo(
    () => Array.from({ length: proposalCount }, (_, i) => BigInt(proposalCount - 1 - i)),
    [proposalCount]
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-orochiaro">{t("governance.title")}</h1>
          <p className="mt-1 text-sm text-secondario">{t("governance.subtitle")}</p>
        </div>
        <button className="btn-outline" onClick={() => setShowAdvanced((v) => !v)}>
          {showAdvanced ? t("governance.advancedClose") : t("governance.advancedOpen")}
        </button>
      </div>

      {showAdvanced && <CreateProposal threshold={threshold} />}

      {justCreated && (
        <div className="card border-verde/50 text-sm text-verde">
          {t("governance.created")}
        </div>
      )}

      {countLoading ? (
        <div className="card text-sm text-secondario">{t("governance.loading")}</div>
      ) : proposalCount === 0 ? (
        <div className="card text-sm text-secondario">{t("governance.none")}</div>
      ) : (
        <div className="space-y-4">
          {ids.map((id, i) => (
            <ProposalCard
              key={id.toString()}
              id={id}
              highlight={justCreated && i === 0}
            />
          ))}
        </div>
      )}

      {!isConnected && (
        <div className="card flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-secondario">{t("governance.connectToVote")}</p>
          <ConnectButton />
        </div>
      )}
    </div>
  );
}

function ProposalCard({
  id,
  highlight = false,
}: {
  id: bigint;
  highlight?: boolean;
}) {
  const { t } = useI18n();
  const f = useFormat();
  const now = useNow();
  const paused = usePaused();
  const { address, isConnected } = useAccount();
  const voteTx = useTx();
  const queueTx = useTx();
  const executeTx = useTx();
  // Choice expressed in THIS session (the contract only stores hasVoted, not
  // the vote direction: for past votes we show the generic badge).
  const [castChoice, setCastChoice] = useState<number | null>(null);

  const { data: proposal } = useReadContract({
    ...governor,
    functionName: "proposals",
    args: [id],
    query: { refetchInterval: 30_000 },
  });
  const { data: stateData } = useReadContract({
    ...governor,
    functionName: "state",
    args: [id],
    query: { refetchInterval: 30_000 },
  });

  const p = proposal as unknown as ProposalTuple | undefined;

  // Timelock eta, only for a proposal state() reports as Queued (never from
  // the struct's queued flag).
  const opId =
    p && stateData === ProposalState.Queued ? timelockOperationId(p) : undefined;
  const { data: operation } = useReadContract({
    ...timelock,
    functionName: "operations",
    args: opId ? [opId] : undefined,
    query: { enabled: Boolean(opId), refetchInterval: 30_000 },
  });
  const readyTs = operation ? (operation as readonly [bigint, boolean, boolean])[0] : undefined;

  // The Timelock pays the proposal's value from its own BNB: read its balance
  // for a Queued proposal that sends any. Not read (or failed) = undefined,
  // and the card then behaves as it did without this read.
  const { data: timelockBalance } = useBalance({
    address: ADDRESSES.daimonTimelock,
    query: {
      enabled: stateData === ProposalState.Queued && p !== undefined && p[2] > 0n,
      refetchInterval: 30_000,
    },
  });

  // user's voting power AT THE SNAPSHOT + hasVoted (spec §7)
  const { data: voterData } = useReadContracts({
    contracts:
      address && p
        ? [
            { ...staking, functionName: "votingPowerAt", args: [address, p[5]] },
            { ...governor, functionName: "hasVoted", args: [id, address] },
          ]
        : [],
    query: { enabled: Boolean(address && p) },
  });
  const snapshotVp = voterData?.[0]?.result as bigint | undefined;
  const hasVoted = voterData?.[1]?.result as boolean | undefined;

  if (!p)
    return (
      <div className="card text-sm text-secondario">
        {t("governance.loadingProposal", { id: id.toString() })}
      </div>
    );

  // (post-creation highlight: gold ring for a few seconds)

  const phase = phaseOf(stateData as number | undefined, p, now, readyTs, timelockBalance?.value);
  const info = PROPOSAL_PHASE[phase.key];

  const forVotes = p[9];
  const againstVotes = p[10];
  const abstainVotes = p[11];
  const totalVotes = forVotes + againstVotes + abstainVotes; // only for the bars' %
  // Quorum: for + abstain, EXCLUDING against (consistent with the Governor —
  // against votes do not count toward quorum). The bps are the ones captured
  // at proposal creation (fix #37), not the live value: a quorum change in
  // flight does not move the bar of existing proposals.
  const quorumBps = p[16];
  const quorumVotes = forVotes + abstainVotes;
  const quorumNeeded = (p[6] * quorumBps) / 10000n;
  const quorumPct =
    quorumNeeded > 0n ? Math.min(Number((quorumVotes * 10000n) / quorumNeeded) / 100, 100) : 0;

  const canVote =
    phase.key === "active" &&
    isConnected &&
    snapshotVp !== undefined &&
    snapshotVp > 0n &&
    hasVoted === false;

  function bar(v: bigint): number {
    return totalVotes > 0n ? Number((v * 10000n) / totalVotes) / 100 : 0;
  }

  // The post-confirmation refetch is automatic (invalidation in useTx).
  // send() never rejects: null = not sent (e.g. rejected signature).
  async function vote(support: number) {
    const h = await voteTx.send({ ...governor, functionName: "castVote", args: [id, support] });
    if (h) setCastChoice(support);
  }
  async function doQueue() {
    await queueTx.send({ ...governor, functionName: "queue", args: [id] });
  }
  async function doExecute() {
    await executeTx.send({ ...governor, functionName: "execute", args: [id] });
  }

  const alreadyVoted = hasVoted === true || voteTx.phase === "success";
  const choiceLabel =
    castChoice === 1
      ? t("governance.choiceYes")
      : castChoice === 0
        ? t("governance.choiceNo")
        : castChoice === 2
          ? t("governance.choiceAbstain")
          : "";
  const noSnapshotPower =
    isConnected && snapshotVp !== undefined && snapshotVp === 0n;

  return (
    <div className={`card ${highlight ? "border-oro/70 ring-1 ring-oro/50" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-orochiaro">
            {/* The description is the proposer's on-chain content: NOT translated. */}
            #{id.toString()} — {p[4] || t("governance.noDescription")}
          </p>
          <p className="mt-1 text-xs text-secondario">
            {t("governance.proposedBy", {
              proposer: shortAddress(p[0]),
              target: shortAddress(p[1]),
            })}
          </p>
        </div>
        <div className="text-right">
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${info.badgeClass}`}>
            {t(info.labelKey)}
          </span>
          {phase.countdownTo && phase.countdownTo > now && (
            <p className="mt-1 text-xs text-secondario">
              {phase.countdownLabelKey ? t(phase.countdownLabelKey) : ""}{" "}
              {f.countdown(phase.countdownTo - now)}
            </p>
          )}
        </div>
      </div>

      {/* Vote bars */}
      {(phase.key === "active" || totalVotes > 0n) && (
        <div className="mt-4 space-y-2 text-xs">
          <VoteBar label={t("governance.yes")} value={forVotes} pct={bar(forVotes)} color="bg-verde" />
          <VoteBar label={t("governance.no")} value={againstVotes} pct={bar(againstVotes)} color="bg-rosso" />
          <VoteBar label={t("governance.abstained")} value={abstainVotes} pct={bar(abstainVotes)} color="bg-secondario" />
          <div className="pt-1">
            <div className="mb-1 flex justify-between text-secondario">
              <span>
                {t("governance.quorum", {
                  votes: f.compact(quorumVotes),
                  needed: f.compact(quorumNeeded),
                  pct: f.percent(Number(quorumBps) / 100),
                })}
              </span>
              <span>{f.percent(quorumPct, 0)}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-bg">
              <div className="h-full rounded-full bg-oro" style={{ width: `${quorumPct}%` }} />
            </div>
          </div>
        </div>
      )}

      {/* Voting power allo snapshot */}
      {isConnected && phase.key === "active" && (
        <p className="mt-3 text-xs text-secondario">
          {t("governance.yourVp")}{" "}
          <b className="text-testo" title={t("governance.vpTooltip")}>
            {snapshotVp !== undefined ? f.compact(snapshotVp) : "…"} ⓘ
          </b>
        </p>
      )}
      {noSnapshotPower && phase.key === "active" && (
        <p className="mt-1 text-xs text-secondario">{t("governance.cantVote")}</p>
      )}

      {/* Actions per phase */}
      <div className="mt-4 flex flex-wrap gap-2">
        {phase.key === "active" && alreadyVoted && (
          <span className="rounded-full bg-verde/20 px-3 py-1.5 text-sm font-medium text-verde">
            {t("governance.voted", { choice: choiceLabel })}
          </span>
        )}
        {phase.key === "active" && !alreadyVoted && (
          <>
            <button className="btn-oro" disabled={!canVote || paused} onClick={() => vote(1)}
              title={!canVote ? t("governance.needVpTooltip") : undefined}>
              {t("governance.voteYes")}
            </button>
            <button className="btn-outline" disabled={!canVote || paused} onClick={() => vote(0)}
              title={!canVote ? t("governance.needVpTooltip") : undefined}>
              {t("governance.voteNo")}
            </button>
            <button className="btn-outline" disabled={!canVote || paused} onClick={() => vote(2)}
              title={!canVote ? t("governance.needVpTooltip") : undefined}>
              {t("governance.voteAbstain")}
            </button>
          </>
        )}
        {phase.key === "succeeded" && (
          <button className="btn-oro" disabled={!isConnected || paused || queueTx.phase === "pending"} onClick={doQueue}>
            {t("governance.queueBtn")}
          </button>
        )}
        {phase.key === "timelock" && (
          <button
            className="btn-outline"
            disabled
            title={
              readyTs
                ? t("governance.executableFrom", { date: f.date(readyTs) })
                : undefined
            }
          >
            {t("governance.executeLocked")}
          </button>
        )}
        {phase.key === "awaitingFunds" && (
          <button
            className="btn-outline"
            disabled
            title={t("governance.awaitingFundsTitle", {
              available:
                timelockBalance !== undefined ? f.tokenExact(timelockBalance.value, "BNB") : "…",
              needed: f.tokenExact(p[2], "BNB"),
            })}
          >
            {t("governance.executeBtn")}
          </button>
        )}
        {phase.key === "ready" && (
          <button className="btn-oro" disabled={!isConnected || paused || executeTx.phase === "pending"} onClick={doExecute}>
            {t("governance.executeBtn")}
          </button>
        )}
      </div>
      <TxStatus phase={voteTx.phase} hash={voteTx.hash} errorMessage={voteTx.errorMessage} notice={voteTx.notice} />
      <TxStatus phase={queueTx.phase} hash={queueTx.hash} errorMessage={queueTx.errorMessage} notice={queueTx.notice} />
      <TxStatus phase={executeTx.phase} hash={executeTx.hash} errorMessage={executeTx.errorMessage} notice={executeTx.notice} />
    </div>
  );
}

function VoteBar({
  label,
  value,
  pct,
  color,
}: {
  label: string;
  value: bigint;
  pct: number;
  color: string;
}) {
  const f = useFormat();
  return (
    <div>
      <div className="mb-0.5 flex justify-between">
        <span>{label}</span>
        <span title={f.exact(value)}>
          {f.compact(value)} ({f.percent(pct, 1)})
        </span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-bg">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function CreateProposal({ threshold }: { threshold?: bigint }) {
  const { t } = useI18n();
  const f = useFormat();
  const { address, isConnected } = useAccount();
  const paused = usePaused();
  const tx = useTx();
  const [target, setTarget] = useState("");
  const [value, setValue] = useState("0");
  const [calldata, setCalldata] = useState("0x");
  const [description, setDescription] = useState("");

  const { data: myVp } = useReadContract({
    ...staking,
    functionName: "votingPower",
    args: address ? [address] : undefined,
    query: { enabled: Boolean(address) },
  });

  // BNB value, read in the current language; unreadable blocks the submit
  // (it used to become 0 silently).
  const wei = f.parse(value || "0");
  const valid =
    isAddress(target) && isHex(calldata) && description.trim().length > 0 && wei !== null;
  const enoughVp =
    myVp !== undefined && threshold !== undefined && (myVp as bigint) >= threshold;

  // No confirmation callback here: closing the form, the banner and the
  // highlight are driven by the increase of proposalCount in the parent, so
  // they work even if this component is unmounted before the on-chain
  // confirmation.
  async function submit() {
    if (wei === null) return;
    await tx.send({
      ...governor,
      functionName: "propose",
      args: [target as `0x${string}`, wei, calldata as `0x${string}`, description],
    });
  }

  return (
    <div className="card border-oro/40">
      <h2 className="font-medium text-orochiaro">{t("governance.newProposal")}</h2>
      <p className="mt-1 text-xs text-secondario">
        {t("governance.thresholdInfo", {
          threshold: threshold !== undefined ? f.compact(threshold) : "…",
        })}
        {myVp !== undefined && (
          <>
            {" "}
            {t("governance.yourVpShort", { vp: f.compact(myVp as bigint) })}
            {enoughVp ? t("governance.enough") : t("governance.insufficient")}.
          </>
        )}
      </p>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs text-secondario">{t("governance.targetLabel")}</label>
          <input className="input" placeholder="0x…" value={target} onChange={(e) => setTarget(e.target.value.trim())} />
        </div>
        <div>
          <label className="mb-1 block text-xs text-secondario">{t("governance.valueLabel")}</label>
          <input className="input" value={value} onChange={(e) => setValue(e.target.value)} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs text-secondario">{t("governance.calldataLabel")}</label>
          <input className="input font-mono" placeholder="0x…" value={calldata} onChange={(e) => setCalldata(e.target.value.trim())} />
        </div>
        <div className="md:col-span-2">
          <label className="mb-1 block text-xs text-secondario">{t("governance.descriptionLabel")}</label>
          <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
      </div>
      <button
        className="btn-oro mt-4"
        onClick={submit}
        disabled={!isConnected || !valid || !enoughVp || paused || tx.phase === "signing" || tx.phase === "pending"}
      >
        {t("governance.createBtn")}
      </button>
      <TxStatus phase={tx.phase} hash={tx.hash} errorMessage={tx.errorMessage} notice={tx.notice} />
    </div>
  );
}
