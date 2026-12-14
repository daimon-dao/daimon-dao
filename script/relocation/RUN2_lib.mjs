// RUN 2 rehearsal harness -- library. No dependency: Node built-ins only.
//
// Everything here is local plumbing: keccak-256, a minimal ABI codec, CREATE
// addresses, JSON-RPC over fetch, JSON files with big integers. Nothing in
// this file reads the environment, and nothing can reach a non-loopback host
// except rpcUpstream(), which the harness calls for the read-only probe only.

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// ---------------------------------------------------------------- keccak-256
const MASK64 = (1n << 64n) - 1n;
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
// ROT[x][y]
const ROT = [
  [0, 36, 3, 41, 18],
  [1, 44, 10, 45, 2],
  [62, 6, 43, 15, 61],
  [28, 55, 25, 21, 56],
  [27, 20, 39, 8, 14],
];
const rotl = (v, n) => (n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & MASK64);

function keccakF(a) {
  for (let round = 0; round < 24; ++round) {
    const c = new Array(5);
    for (let x = 0; x < 5; ++x) c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20];
    for (let x = 0; x < 5; ++x) {
      const d = c[(x + 4) % 5] ^ rotl(c[(x + 1) % 5], 1);
      for (let y = 0; y < 5; ++y) a[x + 5 * y] ^= d;
    }
    const b = new Array(25);
    for (let x = 0; x < 5; ++x) for (let y = 0; y < 5; ++y) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(a[x + 5 * y], ROT[x][y]);
    for (let x = 0; x < 5; ++x) for (let y = 0; y < 5; ++y) a[x + 5 * y] = b[x + 5 * y] ^ (~b[((x + 1) % 5) + 5 * y] & MASK64 & b[((x + 2) % 5) + 5 * y]);
    a[0] ^= RC[round];
  }
}

/** keccak-256 of a Uint8Array; returns a Uint8Array of 32 bytes. */
export function keccak256(bytes) {
  const rate = 136;
  const padded = new Uint8Array(Math.ceil((bytes.length + 1) / rate) * rate);
  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const a = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; ++i) {
      let lane = 0n;
      for (let j = 7; j >= 0; --j) lane = (lane << 8n) | BigInt(padded[off + 8 * i + j]);
      a[i] ^= lane;
    }
    keccakF(a);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; ++i) for (let j = 0; j < 8; ++j) out[8 * i + j] = Number((a[i] >> BigInt(8 * j)) & 0xffn);
  return out;
}

// ---------------------------------------------------------------- hex / bytes
export const strip0x = (h) => (h.startsWith("0x") || h.startsWith("0X") ? h.slice(2) : h);
export function hexToBytes(hex) {
  const h = strip0x(hex);
  if (h.length % 2 !== 0 || /[^0-9a-fA-F]/.test(h)) throw new Error(`not a hex string of whole bytes: ${hex.slice(0, 20)}`);
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; ++i) out[i] = parseInt(h.substr(2 * i, 2), 16);
  return out;
}
export const bytesToHex = (b) => "0x" + Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export const keccakHex = (hexOrBytes) => bytesToHex(keccak256(typeof hexOrBytes === "string" ? hexToBytes(hexOrBytes) : hexOrBytes));
export const utf8 = (s) => new TextEncoder().encode(s);
export const word = (v) => BigInt(v).toString(16).padStart(64, "0");
export const toHex = (v) => "0x" + BigInt(v).toString(16);
export const lower = (a) => a.toLowerCase();
export const eqAddr = (a, b) => a.toLowerCase() === b.toLowerCase();
export function isAddress(a) {
  return typeof a === "string" && /^0x[0-9a-fA-F]{40}$/.test(a);
}
/** 0x41b5...f395 : the form used for addresses that must not be written whole. */
export const shortAddr = (a) => `${a.slice(0, 6)}…${a.slice(-4)}`.toLowerCase();

/** EIP-55 checksum form. */
export function checksum(addr) {
  const a = strip0x(addr).toLowerCase();
  const h = strip0x(keccakHex(utf8(a)));
  let out = "0x";
  for (let i = 0; i < 40; ++i) out += parseInt(h[i], 16) >= 8 ? a[i].toUpperCase() : a[i];
  return out;
}

// ---------------------------------------------------------------- ABI (the few types used)
export const selector = (signature) => keccakHex(utf8(signature)).slice(0, 10);
export const topic = (signature) => keccakHex(utf8(signature));

function typesOf(signature) {
  const inner = signature.slice(signature.indexOf("(") + 1, signature.lastIndexOf(")"));
  return inner === "" ? [] : inner.split(",");
}

function encodeStatic(type, value) {
  if (type === "address") {
    if (!isAddress(value)) throw new Error(`abi: not an address: ${value}`);
    return strip0x(value).toLowerCase().padStart(64, "0");
  }
  if (type === "bool") return word(value ? 1n : 0n);
  if (type === "uint256" || type === "uint112" || type === "uint32" || type === "uint8") {
    const v = BigInt(value);
    if (v < 0n || v >= 1n << 256n) throw new Error(`abi: uint out of range: ${value}`);
    return word(v);
  }
  throw new Error(`abi: unsupported type ${type}`);
}

/** ABI-encodes `values` for `types` (address, bool, uintN, address[]); returns hex without 0x. */
export function encodeArgs(types, values) {
  if (types.length !== values.length) throw new Error(`abi: ${types.length} types, ${values.length} values`);
  let head = "";
  let tail = "";
  const headSize = 32 * types.length;
  types.forEach((type, i) => {
    if (type === "address[]") {
      head += word(headSize + tail.length / 2);
      tail += word(values[i].length) + values[i].map((v) => encodeStatic("address", v)).join("");
    } else {
      head += encodeStatic(type, values[i]);
    }
  });
  return head + tail;
}

/** Calldata for `signature` (e.g. "transfer(address,uint256)") with `values`. */
export function calldata(signature, values = []) {
  return selector(signature) + encodeArgs(typesOf(signature), values);
}

/** Splits return data / event data into 32-byte words as BigInt. */
export function words(hex) {
  const h = strip0x(hex);
  if (h.length % 64 !== 0) throw new Error(`abi: data is not whole words (${h.length / 2} bytes)`);
  const out = [];
  for (let i = 0; i < h.length; i += 64) out.push(BigInt("0x" + h.slice(i, i + 64)));
  return out;
}
export const wordToAddress = (w) => checksum("0x" + BigInt(w).toString(16).padStart(40, "0").slice(-40));

/** Decodes Error(string) revert data; returns null if it is something else. */
export function decodeErrorString(data) {
  if (!data || !data.startsWith("0x08c379a0")) return null;
  const body = strip0x(data).slice(8);
  const len = Number(BigInt("0x" + body.slice(64, 128)));
  return new TextDecoder().decode(hexToBytes(body.slice(128, 128 + 2 * len)));
}

// ---------------------------------------------------------------- CREATE address
function rlpBytes(b) {
  if (b.length === 1 && b[0] < 0x80) return b;
  if (b.length > 55) throw new Error("rlp: long strings not needed here");
  return Uint8Array.from([0x80 + b.length, ...b]);
}
/** Address of a contract created by `sender` with `nonce` (CREATE). */
export function createAddress(sender, nonce) {
  let n = BigInt(nonce);
  const nb = [];
  while (n > 0n) {
    nb.unshift(Number(n & 0xffn));
    n >>= 8n;
  }
  const items = [...rlpBytes(hexToBytes(sender)), ...rlpBytes(Uint8Array.from(nb))];
  if (items.length > 55) throw new Error("rlp: long lists not needed here");
  const hash = keccak256(Uint8Array.from([0xc0 + items.length, ...items]));
  return checksum(bytesToHex(hash.slice(12)));
}

// ---------------------------------------------------------------- storage slots
export const mappingSlot = (key, slot) => keccakHex("0x" + strip0x(key).toLowerCase().padStart(64, "0") + word(slot));
export const arraySlot = (slot, index) => toHex(BigInt(keccakHex("0x" + word(slot))) + BigInt(index));

// ---------------------------------------------------------------- integer math
export function isqrt(y) {
  // The pair's Math.sqrt (Babylonian), which is the floor of the square root.
  if (y < 0n) throw new Error("isqrt of a negative");
  if (y < 4n) return y === 0n ? 0n : 1n;
  let z = y;
  let x = y / 2n + 1n;
  while (x < z) {
    z = x;
    x = (y / x + x) / 2n;
  }
  return z;
}
export const min = (a, b) => (a < b ? a : b);

// ---------------------------------------------------------------- JSON-RPC
export class RpcError extends Error {
  constructor(message, detail) {
    super(message);
    this.detail = detail;
  }
}

export function isLoopbackUrl(url) {
  try {
    const u = new URL(url);
    return u.protocol === "http:" && u.hostname === "127.0.0.1";
  } catch {
    return false;
  }
}

let rpcId = 0;
async function post(url, method, params) {
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
    });
  } catch (err) {
    throw new RpcError(`${method}: fetch error (${err.cause?.code ?? err.message})`, { kind: "fetch" });
  }
  if (!res.ok) throw new RpcError(`${method}: HTTP ${res.status}`, { kind: "http", status: res.status });
  let body;
  try {
    body = await res.json();
  } catch {
    throw new RpcError(`${method}: the answer is not JSON`, { kind: "parse" });
  }
  if (body.error) throw new RpcError(`${method}: ${body.error.message}`, { kind: "rpc", code: body.error.code, data: body.error.data });
  return body.result;
}

/** A call to the LOCAL node. Refuses any URL that is not http://127.0.0.1. */
export async function rpc(url, method, params = []) {
  if (!isLoopbackUrl(url)) throw new Error("rpc(): refusing a non-loopback URL");
  return post(url, method, params);
}

/** A read-only call to the upstream, for the probe. One attempt, no retry. */
export async function rpcUpstream(url, method, params = []) {
  const allowed = ["eth_chainId", "eth_blockNumber", "eth_getBlockByNumber", "eth_getBalance", "eth_getStorageAt", "eth_call"];
  if (!allowed.includes(method)) throw new Error(`rpcUpstream(): ${method} is not a probe method`);
  return post(url, method, params);
}

// ---------------------------------------------------------------- files
/** JSON with BigInt written as decimal strings. */
export function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const text = JSON.stringify(value, (k, v) => (typeof v === "bigint" ? v.toString(10) : v), 2) + "\n";
  fs.writeFileSync(file, text, "utf8");
  return sha256File(file);
}
/** Reads such a file: strings made only of digits come back as BigInt. */
export function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"), (k, v) => (typeof v === "string" && /^-?\d+$/.test(v) ? BigInt(v) : v));
}
export const sha256File = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");

// ---------------------------------------------------------------- formatting
/** 18-decimals amount as a decimal string with `digits` decimals (truncated). */
export function fmt18(v, digits = 6) {
  const neg = v < 0n;
  const a = neg ? -v : v;
  const int = a / 10n ** 18n;
  const frac = (a % 10n ** 18n).toString().padStart(18, "0").slice(0, digits);
  return `${neg ? "-" : ""}${int.toLocaleString("en-US")}${digits > 0 ? "." + frac : ""}`;
}
export const grouped = (v) => BigInt(v).toLocaleString("en-US");
