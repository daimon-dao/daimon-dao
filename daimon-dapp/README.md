# Daimon dApp

Official Daimon DAO frontend: on-chain dashboard, vote-escrow staking and
governance, plus the page of the 1:1 migration, closed on 2026-12-28.
Next.js 15 (App Router, React 19) + TypeScript + TailwindCSS + wagmi
v2/viem. Static build compatible with Vercel.

It is a subfolder of the contracts monorepo (deliberate choice: the ABIs are
generated directly from the Foundry artifacts in `../out`, same git history,
no risk of mismatched ABIs).

## Local setup

```sh
cd daimon-dapp
npm install
npm run abis        # generates src/config/abis/ from the Foundry artifacts (../out)
npm run dev         # http://127.0.0.1:3000
```

`npm run dev` (also via `dev.cmd`) and `npm run start` listen on 127.0.0.1
only: a local Next server is otherwise reachable from the whole network, and
on Windows that exposed Next 14 to GHSA-p293-qw3h-jr36 (remote code execution,
fixed in 15.5.24+). To test on a phone, use a Vercel preview, not the local
server.

`npm run lint` (ESLint 9, flat config in `eslint.config.mjs`, Next's rule
sets) and `npm run typecheck` (`tsc --noEmit`) must both be clean before a
push; `next build` runs the same checks.

If you change the contracts: `forge build` in the root, then `npm run abis`.

## Environment variables

Copy `.env.example` to `.env.local`:

| Variable | Default | Notes |
|---|---|---|
| `NEXT_PUBLIC_CHAIN_ID` | `97` | `97` = BSC testnet, `56` = BSC mainnet. Build-time: a change needs a redeploy. |
| `NEXT_PUBLIC_WC_PROJECT_ID` | empty | WalletConnect Cloud project id. Optional: without it, only MetaMask/Trust (injected) remain. |

There are no other variables and there must never be a secret here: every
`NEXT_PUBLIC_*` value ships to the browser. The RPCs are public endpoints
(list in `RPC_URLS`, [src/config/contracts.ts](src/config/contracts.ts),
walked in order by viem's fallback transport); the WalletConnect metadata
always advertises `https://app.daimon.money` (`APP_URL`).

## Country restriction (dormant)

**The interface blocks no one**: `RESTRICTED_COUNTRIES`
([src/config/restricted.ts](src/config/restricted.ts)) is empty by decision
(2026-09-29), and DISCLAIMER_TERMS v0.4 §5 states that access is not
restricted by location. With the list empty,
[src/middleware.ts](src/middleware.ts) returns at its first line and no
request is affected, whatever headers it carries.

The mechanism stays so it can be switched on by editing that one constant:
a visitor whose `x-vercel-ip-country` (set by Vercel at its edge) is listed
then gets a plain EN/IT notice with HTTP 451 instead of the app — no app
code, no wallet, no RPC — while `/terms` and `/terms/it` stay readable.
Switching it on requires amending the terms' §5 in the same release. To test
locally, force the header:

```sh
curl -i -H "x-vercel-ip-country: IR" http://localhost:3000/
```

The contracts stay permissionless either way: any restriction would apply
to the interface only.

## Terms of use (acknowledgment)

Before any wallet interaction the dApp shows a plain summary of
DISCLAIMER_TERMS and requires an explicit "I understand and accept"
([src/components/TermsGate.tsx](src/components/TermsGate.tsx)). The
acceptance is stored only in the browser's localStorage (`daimon-terms`,
with the terms version): no cookie, nothing sent anywhere. The full text is
served at `/terms` (EN, authoritative) and `/terms/it`, generated from the
repository's `docs/DISCLAIMER_TERMS_v<version>_{EN,IT}.md`:

```sh
npm run terms       # regenerates src/content/terms.ts
```

A new terms version: bump `TERMS_VERSION` in `scripts/generate-terms.mjs`
and rerun — every visitor is asked to accept again.

## Wallet connection (three paths)

"Connect" always shows the terms first if they are not accepted. Then:

- **Inside a wallet's in-app browser** (MetaMask, Trust Wallet, Binance Web3
  wallet — a mobile device with an injected wallet): one tap goes straight to
  the wallet's own prompt. No menu, no WalletConnect. The wallet is found by
  its EIP-6963 announcement, with `window.ethereum` as the fallback, and a
  wallet that injects after load is waited for briefly. The connection asks
  for accounts with `eth_requestAccounts` only: wagmi's stock injected
  connector sends `wallet_requestPermissions` first, which mobile wallets
  handle inconsistently (one that never answers left "Connect" hanging, with
  no prompt). See [src/lib/injectedWallet.ts](src/lib/injectedWallet.ts).
- **A normal mobile browser**: the sheet offers WalletConnect (QR / deep
  link), plus a hint to open the page in the wallet's own browser.
- **Desktop**: the menu as always — the browser extension (injected, plus the
  EIP-6963 wallets wagmi discovers) and WalletConnect.

A failed connection is always said (no wallet found, a request already open
in the wallet, generic failure); only the user's own rejection stays silent.

## Languages (EN/IT)

The dApp is bilingual: **English (default) + Italian**. EN|IT selector in the
header; the choice persists in the `daimon-locale` cookie. On the first visit
with no cookie it starts in Italian only if that is the browser's primary
language (Accept-Language), otherwise English.

Implementation: lightweight dictionaries in `src/messages/{en,it}.json` + a
React provider ([src/components/LocaleProvider.tsx](src/components/LocaleProvider.tsx),
helper in [src/lib/i18n.ts](src/lib/i18n.ts)) — no i18n libraries. To
add/change text: same key in **both** files (the fallback is English; a
missing key shows up literally, so it is noticed immediately). On-chain data
and proposal descriptions are not translated; dates and countdowns are
localized.

**Numbers follow the language**, through one formatter,
[src/lib/format.ts](src/lib/format.ts), used everywhere via `useFormat()`:
EN `1,000B DMN`, `250,000 DMN`, `$0.296`, `17.2M` ("," thousands, "."
decimals, M/B); IT `1.000 mld di DMN`, `250.000 DMN`, `$0,296`, `17,2 mln`
("." thousands, "," decimals, mln/mld). Suffixes start at a million: below
it, amounts are written in full. The parts of an amount are joined by
no-break spaces, so it never splits across lines. Headline figures and
tooltips always agree. No number is
typed into a text: messages take them as placeholders (`{floor}`,
`{amount}`...). Typed amounts are read in the same language (`1.000` is one
thousand in IT, one in EN); unreadable input is rejected, never guessed.
Token amounts are truncated, never rounded up.

## Chains (testnet / mainnet)

Everything in **one file**: [src/config/contracts.ts](src/config/contracts.ts).
Both address sets are filled in: `BSC_TESTNET` (97) and `BSC_MAINNET` (56,
the 2026-09-29 launch deploy, each address checked on chain against
[`docs/launch-56/two-phase-56.json`](../docs/launch-56/two-phase-56.json)).
`NEXT_PUBLIC_CHAIN_ID` picks one at build time; RPC, explorer and the wagmi
chain follow in cascade.

The migration page opens by itself: it polls the old token for the fee
exemption of the Migration's treasury (on mainnet the Timelock, launch step
11b) and refuses to send a claim until it reads `true`, showing "the
migration opens shortly" instead. The deadline shown is the Migration's
`effectiveMigrationDeadline()`, read live.

Proposal status is always `Governor.state(id)` — never the struct's
`canceled` / `executed` / `queued` flags (see `phaseOf` in
[src/lib/governance.ts](src/lib/governance.ts)).

## Logo

The header and the terms screen show the logo with its gold edge ring, as
daimon.money does: `public/logo-ring.svg`, a copy of
`social-assets/brand/daimon-logo-ring.svg` (the .ai's plain-shape rebuild plus
the ring; both live in `social-assets/brand/` at the repo root), used by
[src/components/Logo.tsx](src/components/Logo.tsx). The ring is in the file, so
both themes show it and no CSS draws it. `public/logo.svg` is the plain logo
(`social-assets/brand/daimon-logo.svg`), still served for external links.

Favicon and iOS icon are handled by Next's App Router conventions:
`src/app/icon.svg` (vector favicon) and `src/app/apple-icon.png` (180×180,
opaque night-blue square). To update the logo: copy
`social-assets/brand/daimon-logo-ring.svg` to `public/logo-ring.svg`,
`social-assets/brand/daimon-logo.svg` to `public/logo.svg` and
`src/app/icon.svg`, and regenerate `apple-icon.png`. Do not go back to a
`pdftocairo -svg` conversion: it draws the dark band as a masked stroke that
browsers crop to an octagon (see `social-assets/brand/README.md`).

## Deploy on Vercel (staging)

The dApp is a subfolder of the monorepo: on Vercel set **Root Directory =
`daimon-dapp`**. The pages use dynamic rendering (wagmi cookies read
server-side), fully supported by Vercel — no extra configuration, no
`vercel.json`.

1. Push the monorepo to a **private GitHub repo**, then on
   [vercel.com](https://vercel.com) → *Add New → Project* → import the repo.
2. In *Configure Project*: Root Directory `daimon-dapp` (Edit → select the
   folder). Detected framework: Next.js; default build command and output.
3. *Environment Variables*: add `NEXT_PUBLIC_WC_PROJECT_ID` with the
   WalletConnect project id (required for the mobile QR; `.env.local` is not
   deployed). `NEXT_PUBLIC_CHAIN_ID` is not needed: the default is 97
   (testnet).
4. Deploy. The `*.vercel.app` URL is reachable but not indexed/linked. To make
   it truly private: *Settings → Deployment Protection → Vercel Authentication*
   (free) — requires a Vercel login to view the site. Note for mobile testing:
   open the URL in the phone browser (where you can log into Vercel), NOT in
   MetaMask's in-app browser; the wallet connection still goes through
   WalletConnect via deep link.
5. On WalletConnect Cloud, add the Vercel URL to the project's domain
   allowlist (WC project Settings), otherwise the relay may reject sessions
   from that domain.

For mainnet: same procedure + `NEXT_PUBLIC_CHAIN_ID=56` in the environment
(Production and/or Preview) that must run on chain 56. The variable is read at
build time: after changing it, redeploy.

## IPFS mirror (second build target)

`npm run build:ipfs` produces a static export of the same source for the
censorship-resistant mirror (`daimon.blockchain`), with no server at all:
`out-ipfs/` (the site) and `release-ipfs/daimon-dapp.car` + `CID.txt` (what
to pin, and the content hash anyone can recompute from the commit). The
Vercel build is `npm run build`, unchanged; the two targets are selected by
`DAPP_TARGET=ipfs` / `NEXT_PUBLIC_DAPP_TARGET=ipfs` (set by the build
script, never on Vercel) and the code branches on one constant,
[src/config/target.ts](src/config/target.ts). What differs on the mirror
(language in `localStorage`, wallet state in `localStorage`, relative links
and assets, the vendored font, no middleware and no security headers),
its limits, how to rebuild and verify the CID, how to test it locally
(`npm run serve:ipfs`, `e2e/`) and the publishing steps are in
[docs/IPFS_MIRROR.md](../docs/IPFS_MIRROR.md). The build's environment is
the committed `.env.ipfs`, not `.env.local`. The reference build is the
container ([Dockerfile](Dockerfile), run twice and compared by
`.github/workflows/ipfs-mirror.yml`): a local `npm run build:ipfs` is the
same build, but its CID depends on the checkout path (Next hashes the
absolute paths of the client components into the client-entry chunk ids),
so only the container's CID is published and compared.

## Operational notes

- The staking positions list reads every lock id, from 0 to `nextLockId - 1`,
  with no cap, and checks the result: the list is complete only when the
  amounts found add up to the contract's `totalStaked(user)`
  (`src/lib/locks.ts`). When they do not (a failed or missing read), the page
  shows what it found with a warning and a retry button, never "no active
  positions". The cost grows with the number of locks ever created (one
  `eth_call` per about 28 ids): an event indexer will be needed well before
  the tens of thousands (phase 2).
- Unit tests of the pure helpers (no test runner dependency):
  `node --test "test/*.test.mjs"`, with Node 24 or later.
- Countdowns use the browser clock; the "real" state is always re-checked
  on-chain by the contracts at transaction time.
- No tracker/analytics. No sensitive data in localStorage (only the theme
  preference and the terms acceptance with its version).
