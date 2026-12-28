"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { useAccount, useReadContract, useReadContracts } from "wagmi";
import { useFormat } from "@/hooks/useFormat";
import { ADDRESSES } from "@/config/contracts";
import { daimonV2Abi } from "@/config/abis/daimonV2";
import { daimonStakingAbi } from "@/config/abis/daimonStaking";
import { ConnectButton } from "@/components/ConnectButton";
import { DataOwner } from "@/components/DataOwner";
import { Skeleton } from "@/components/Skeleton";
import { TxStatus } from "@/components/TxStatus";
import { useI18n } from "@/components/LocaleProvider";
import { useTx } from "@/hooks/useTx";
import { useNow } from "@/hooks/useNow";
import { usePrice } from "@/hooks/usePrice";
import { usePaused } from "@/components/PausedBanner";
import {
  formatUnitsNumber,
} from "@/lib/format";
import { userLocksFrom } from "@/lib/locks";

const token = { address: ADDRESSES.daimonV2, abi: daimonV2Abi } as const;
const staking = { address: ADDRESSES.daimonStaking, abi: daimonStakingAbi } as const;

// An incomplete positions list is re-read on its own this many times, this far
// apart, before the warning shows: right after a stake or a withdrawal the
// public endpoints can answer from two different blocks for a few seconds.
const AUTO_RETRIES = 2;
const AUTO_RETRY_MS = 3_000;

type LockOption = { index: number; duration: bigint; multiplierX1000: bigint; active: boolean };

export default function Staking() {
  const { t } = useI18n();
  const f = useFormat();
  const now = useNow();
  const paused = usePaused();
  const price = usePrice();
  const { address, isConnected } = useAccount();

  const [amountInput, setAmountInput] = useState("1000000");
  const [optionIndex, setOptionIndex] = useState(0);

  const approveTx = useTx();
  const stakeTx = useTx();
  const withdrawTx = useTx();
  const claimTx = useTx();

  // --- Opzioni di lock on-chain ---
  const { data: optionsLength } = useReadContract({
    ...staking,
    functionName: "lockOptionsLength",
  });
  const nOptions = Number(optionsLength ?? 0n);
  const { data: optionsData } = useReadContracts({
    contracts: Array.from({ length: nOptions }, (_, i) => ({
      ...staking,
      functionName: "lockOptions" as const,
      args: [BigInt(i)] as const,
    })),
    query: { enabled: nOptions > 0 },
  });
  const options: LockOption[] = useMemo(
    () =>
      (optionsData ?? [])
        .map((r, i) => {
          const t = r.result as readonly [bigint, bigint, boolean] | undefined;
          return t
            ? { index: i, duration: t[0], multiplierX1000: t[1], active: t[2] }
            : null;
        })
        .filter((o): o is LockOption => o !== null && o.active),
    [optionsData]
  );
  const selected = options.find((o) => o.index === optionIndex) ?? options[0];

  // --- User data ---
  const { data: userData } = useReadContracts({
    contracts: address
      ? [
          { ...token, functionName: "balanceOf", args: [address] },
          { ...token, functionName: "allowance", args: [address, ADDRESSES.daimonStaking] },
          { ...staking, functionName: "votingPower", args: [address] },
          { ...staking, functionName: "pendingReward", args: [address] },
        ]
      : [],
    query: { enabled: Boolean(address), refetchInterval: 30_000 },
  });
  const balance = userData?.[0]?.result as bigint | undefined;
  const allowance = userData?.[1]?.result as bigint | undefined;
  const myVotingPower = userData?.[2]?.result as bigint | undefined;
  const myReward = userData?.[3]?.result as bigint | undefined;

  // --- Positions: every lock id from 0 to nextLockId - 1, no cap ---
  // The user's totalStaked travels in the SAME query as the locks, as its last
  // entry: the list and the figure it is checked against (src/lib/locks.ts)
  // are then read together and replaced together.
  const {
    data: nextLockId,
    isError: nextIdError,
    isFetching: nextIdFetching,
    refetch: refetchNextId,
  } = useReadContract({ ...staking, functionName: "nextLockId" });
  const nLocks = Number(nextLockId ?? 0n);
  const positionContracts = useMemo(
    () =>
      address
        ? [
            ...Array.from({ length: nLocks }, (_, i) => ({
              ...staking,
              functionName: "locks" as const,
              args: [BigInt(i)] as const,
            })),
            { ...staking, functionName: "totalStaked" as const, args: [address] as const },
          ]
        : [],
    [nLocks, address]
  );
  const {
    data: positionsData,
    isError: positionsError,
    isFetching: positionsFetching,
    isPlaceholderData: positionsStale,
    refetch: refetchLocks,
  } = useReadContracts({
    contracts: positionContracts,
    query: {
      enabled: Boolean(address) && nextLockId !== undefined,
      // While a new scan is on its way (nextLockId grew after a stake) the
      // previous answer stays on screen instead of an empty list.
      placeholderData: keepPreviousData,
    },
  });
  const mine = useMemo(() => {
    // Split by the answer's own length, not by nLocks: a kept previous answer
    // belongs to a shorter scan.
    const all = positionsData as
      | readonly { status?: "success" | "failure"; result?: unknown }[]
      | undefined;
    if (!all || all.length === 0) return userLocksFrom(undefined, address, undefined);
    const last = all[all.length - 1];
    const totalStaked =
      last?.status === "success" && typeof last.result === "bigint" ? last.result : undefined;
    return userLocksFrom(all.slice(0, -1), address, totalStaked);
  }, [positionsData, address]);
  const myLocks = mine.locks;

  const refetchPositions = useCallback(() => {
    void refetchNextId();
    void refetchLocks();
  }, [refetchNextId, refetchLocks]);

  // The four states of the list. "empty" needs totalStaked read as 0 (that is
  // what complete means with nothing found): a failed or missing read can
  // never produce it.
  // (A kept previous answer that is no longer being replaced is a failed scan:
  // it is not "busy", so it ends as incomplete, with the retry button.)
  const positionsBusy =
    nextIdFetching ||
    positionsFetching ||
    (positionsData === undefined && !nextIdError && !positionsError);
  const positionsComplete = !positionsStale && mine.complete;
  const positionsIncomplete = isConnected && !positionsComplete && !positionsBusy;
  const [autoRetries, setAutoRetries] = useState(0);
  useEffect(() => {
    if (positionsComplete) setAutoRetries(0);
  }, [positionsComplete]);
  useEffect(() => {
    if (!positionsIncomplete || autoRetries >= AUTO_RETRIES) return;
    const id = window.setTimeout(() => {
      setAutoRetries((n) => n + 1);
      refetchPositions();
    }, AUTO_RETRY_MS);
    return () => window.clearTimeout(id);
  }, [positionsIncomplete, autoRetries, refetchPositions]);
  const positionsState: "loading" | "complete" | "empty" | "incomplete" = positionsComplete
    ? myLocks.length === 0
      ? "empty"
      : "complete"
    : positionsIncomplete && autoRetries >= AUTO_RETRIES
      ? "incomplete"
      : "loading";

  // --- Simulator (works even without a wallet, spec §6) ---
  const amount = useMemo(() => {
    try {
      // Read in the current language; unreadable input is 0 (never a guess).
      return f.parse(amountInput || "0") ?? 0n;
    } catch {
      return 0n;
    }
  }, [amountInput, f]);
  const previewVp = selected ? (amount * selected.multiplierX1000) / 1000n : 0n;
  const unlockDate = selected ? now + Number(selected.duration) : now;
  const usdValue = price.usd !== null ? price.usd * formatUnitsNumber(amount) : null;
  const sliderMax = balance !== undefined ? formatUnitsNumber(balance) : 100_000_000;

  const approved = allowance !== undefined && amount > 0n && allowance >= amount;
  // The contract would reject a stake beyond the balance: block it first.
  const insufficientBalance = isConnected && balance !== undefined && amount > balance;

  // The post-confirmation refetch is automatic (invalidation in useTx).
  async function doApprove() {
    await approveTx.send({
      ...token,
      functionName: "approve",
      args: [ADDRESSES.daimonStaking, amount],
    });
  }
  async function doStake() {
    if (!selected) return;
    await stakeTx.send({
      ...staking,
      functionName: "stake",
      args: [amount, BigInt(selected.index)],
    });
  }
  async function doWithdraw(id: number) {
    await withdrawTx.send({ ...staking, functionName: "withdraw", args: [BigInt(id)] });
  }
  async function doClaim() {
    await claimTx.send({ ...staking, functionName: "claimReward", args: [] });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold text-orochiaro">{t("staking.title")}</h1>
        <p className="mt-1 text-sm text-secondario">{t("staking.subtitle")}</p>
      </div>

      {/* Simulatore */}
      <div className="card">
        <h2 className="font-medium text-orochiaro">{t("staking.simulator")}</h2>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs text-secondario">{t("staking.amountLabel")}</label>
            <input
              className="input"
              inputMode="decimal"
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
            />
            <input
              type="range"
              min={0}
              max={sliderMax}
              step={sliderMax / 1000}
              value={Math.min(formatUnitsNumber(amount), sliderMax)}
              onChange={(e) => setAmountInput(String(Math.round(Number(e.target.value))))}
              className="mt-3 w-full accent-[#c9a227]"
            />
            <label className="mb-1 mt-4 block text-xs text-secondario">
              {t("staking.durationLabel")}
            </label>
            <div className="flex flex-wrap gap-2">
              {options.map((o) => (
                <button
                  key={o.index}
                  onClick={() => setOptionIndex(o.index)}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    selected?.index === o.index
                      ? "border-oro bg-oro/15 font-medium text-oro"
                      : "border-bordi text-secondario hover:text-testo"
                  }`}
                >
                  {t("staking.days", { n: f.number(Math.round(Number(o.duration) / 86400), 0) })} ·{" "}
                  {f.multiplier(Number(o.multiplierX1000) / 1000)}
                </button>
              ))}
              {options.length === 0 && (
                <span className="text-sm text-secondario">{t("staking.loadingOptions")}</span>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-bordi bg-bg/50 p-4">
            <p className="text-sm text-secondario">{t("staking.youGet")}</p>
            <p className="mt-1 text-2xl font-medium text-orochiaro" title={f.exact(previewVp)}>
              {f.compact(previewVp)} {t("staking.votingPower")}
            </p>
            <p className="mt-2 text-sm text-secondario">
              {t("staking.usdValue")}
              {usdValue !== null ? f.usd(usdValue) : t("staking.naTestnet")}
            </p>
            <p className="mt-2 text-sm">
              <span className="text-secondario">{t("staking.unlockOn")}</span>
              {/* Gated on the on-chain options: a date derived from the clock
                  at first paint never matches between the prerendered HTML and
                  the client (hydration mismatch). */}
              <b>{selected ? f.date(unlockDate) : "…"}</b>
            </p>
          </div>
        </div>

        {/* Azione stake */}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {!isConnected ? (
            <ConnectButton />
          ) : (
            <>
              {!approved && (
                <button
                  className="btn-outline"
                  onClick={doApprove}
                  disabled={amount === 0n || insufficientBalance || paused || approveTx.phase === "signing" || approveTx.phase === "pending"}
                  title={insufficientBalance ? t("staking.insufficientTitle") : undefined}
                >
                  {t("staking.approve")}
                </button>
              )}
              <button
                className="btn-oro"
                onClick={doStake}
                disabled={!approved || amount === 0n || insufficientBalance || paused || stakeTx.phase === "signing" || stakeTx.phase === "pending"}
                title={
                  insufficientBalance
                    ? t("staking.insufficientTitle")
                    : !approved
                      ? t("staking.approveFirst")
                      : undefined
                }
              >
                {approved ? t("staking.stake") : t("staking.stakeNumbered")}
              </button>
              {balance !== undefined && (
                <span className="text-xs text-secondario">
                  {t("staking.available", { amount: f.token(balance, "DMN") })}
                </span>
              )}
            </>
          )}
        </div>
        {insufficientBalance && (
          <p className="mt-2 text-xs text-rosso">
            {t("staking.insufficientMsg", {
              balance: balance !== undefined ? ` (${f.token(balance, "DMN")})` : "",
            })}
          </p>
        )}
        <TxStatus phase={approveTx.phase} hash={approveTx.hash} errorMessage={approveTx.errorMessage} notice={approveTx.notice} />
        <TxStatus phase={stakeTx.phase} hash={stakeTx.hash} errorMessage={stakeTx.errorMessage} notice={stakeTx.notice} />
      </div>

      {/* Posizioni + reward */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="font-medium text-orochiaro">{t("staking.positions")}</h2>
          {isConnected && <DataOwner address={address} />}
          {!isConnected ? (
            <p className="mt-3 text-sm text-secondario">{t("staking.connectPositions")}</p>
          ) : positionsState === "empty" ? (
            <p className="mt-3 text-sm text-secondario">{t("staking.noPositions")}</p>
          ) : myLocks.length === 0 ? (
            positionsState === "loading" && (
              <p className="mt-3 text-sm text-secondario">{t("staking.loadingPositions")}</p>
            )
          ) : (
            <div className="mt-3 divide-y divide-bordi">
              {myLocks.map((l) => {
                const unlocked = now >= Number(l.unlockTime);
                return (
                  <div key={l.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium" title={f.tokenExact(l.amount, "DMN")}>
                        {f.token(l.amount, "DMN")} ·{" "}
                        <span className="text-oro">{f.multiplier(Number(l.multiplierX1000) / 1000)}</span>
                      </p>
                      <p className="text-xs text-secondario" title={f.exact(l.votingPowerGranted)}>
                        {t("staking.positionVp", {
                          vp: f.compact(l.votingPowerGranted),
                          date: f.date(l.unlockTime),
                        })}
                        {!unlocked &&
                          t("staking.inTime", {
                            countdown: f.countdown(Number(l.unlockTime) - now),
                          })}
                      </p>
                    </div>
                    <button
                      className="btn-outline"
                      disabled={!unlocked || paused || withdrawTx.phase === "signing" || withdrawTx.phase === "pending"}
                      title={
                        !unlocked
                          ? t("staking.unlockableOn", { date: f.date(l.unlockTime) })
                          : undefined
                      }
                      onClick={() => doWithdraw(l.id)}
                    >
                      {t("staking.withdraw")}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          <TxStatus phase={withdrawTx.phase} hash={withdrawTx.hash} errorMessage={withdrawTx.errorMessage} notice={withdrawTx.notice} />
          {isConnected && positionsState === "incomplete" && (
            <div
              className="mt-3 rounded-xl border border-oro/50 bg-oro/10 px-4 py-3 text-sm text-oro"
              role="alert"
            >
              <p>{t("staking.incompletePositions")}</p>
              <button className="btn-outline mt-3" onClick={refetchPositions}>
                {t("staking.retry")}
              </button>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="font-medium text-orochiaro">{t("staking.rewardsTitle")}</h2>
          {isConnected && <DataOwner address={address} />}
          {!isConnected ? (
            <p className="mt-3 text-sm text-secondario">{t("staking.connectRewards")}</p>
          ) : (
            <>
              <p className="mt-3 text-2xl font-medium text-orochiaro" title={myReward !== undefined ? f.tokenExact(myReward, "BNB") : ""}>
                {myReward !== undefined ? (
                  f.token(myReward, "BNB")
                ) : (
                  <Skeleton className="h-7 w-28" />
                )}
              </p>
              <p className="mt-1 text-sm text-secondario">
                ≈{" "}
                {myReward !== undefined && price.bnbUsd !== null
                  ? f.usd(price.bnbUsd * formatUnitsNumber(myReward))
                  : t("staking.na")}
              </p>
              <button
                className="btn-oro mt-4"
                onClick={doClaim}
                disabled={!myReward || myReward === 0n || paused || claimTx.phase === "signing" || claimTx.phase === "pending"}
                title={!myReward || myReward === 0n ? t("staking.noRewards") : undefined}
              >
                {t("staking.claim")}
              </button>
              <TxStatus phase={claimTx.phase} hash={claimTx.hash} errorMessage={claimTx.errorMessage} notice={claimTx.notice} />
              {myVotingPower !== undefined && (
                <p className="mt-4 text-xs text-secondario">
                  {t("staking.totalVp", { vp: f.compact(myVotingPower) })}
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
