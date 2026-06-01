import "dotenv/config";
import { readFileSync } from "node:fs";
import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

export function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadKeypair(): Keypair {
  if (process.env.SOLANA_PRIVATE_KEY_BASE58) {
    return Keypair.fromSecretKey(bs58.decode(process.env.SOLANA_PRIVATE_KEY_BASE58));
  }

  const path = process.env.SOLANA_KEYPAIR_PATH ?? "./keys/agent.json";
  const raw = JSON.parse(readFileSync(path, "utf8")) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(raw));
}

export const config = {
  rpcUrl: requireEnv("SYNAPSE_RPC_URL"),
  agentName: process.env.AGENT_NAME ?? "MarketBriefAgent",
  agentDescription:
    process.env.AGENT_DESCRIPTION ??
    "Autonomous SAP agent that buys Ace Data Cloud services through x402.",
  x402Endpoint: process.env.AGENT_X402_ENDPOINT ?? "https://example.com/x402",
};

