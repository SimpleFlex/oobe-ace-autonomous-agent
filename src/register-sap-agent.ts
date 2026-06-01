import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { sendAndConfirmTransaction, Transaction } from "@solana/web3.js";
import BN from "bn.js";
import { config, loadKeypair } from "./config.js";

const require = createRequire(import.meta.url);
const sap = require("@oobe-protocol-labs/synapse-sap-sdk");

function walletAdapter(keypair: ReturnType<typeof loadKeypair>) {
  return {
    publicKey: keypair.publicKey,
    signTransaction: async (tx: any) => {
      tx.sign(keypair);
      return tx;
    },
    signAllTransactions: async (txs: any[]) => {
      txs.forEach((tx) => tx.sign(keypair));
      return txs;
    },
  };
}

async function main() {
  const keypair = loadKeypair();
  const client = new sap.SapClient({
    rpcUrl: config.rpcUrl,
    wallet: walletAdapter(keypair),
    commitment: "confirmed",
  });

  const [agentPda] = sap.Pdas.getAgentPDA(keypair.publicKey);
  const [agentStatsPda] = sap.Pdas.getAgentStatsPDA(keypair.publicKey);
  const [globalRegistryPda] = sap.Pdas.getGlobalPDA();

  const capabilities = [
    {
      id: "ace:search-google",
      description: "Collect external market signals through Ace Data Cloud search.",
      protocol_id: "ace-data-cloud",
      version: "1.0.0",
    },
    {
      id: "ace:openai-chat",
      description: "Synthesize a structured autonomous market brief.",
      protocol_id: "ace-data-cloud",
      version: "1.0.0",
    },
    {
      id: "ace:image-generation",
      description: "Create a visual report asset for the agent output.",
      protocol_id: "ace-data-cloud",
      version: "1.0.0",
    },
  ];

  const pricing = [
    {
      tier_id: "standard",
      price_per_call: new BN(1000),
      min_price_per_call: null,
      max_price_per_call: null,
      rate_limit: 30,
      max_calls_per_session: 100,
      burst_limit: 5,
      token_type: { sol: {} },
      token_mint: null,
      token_decimals: 9,
      settlement_mode: { x402: {} },
      min_escrow_deposit: null,
      batch_interval_sec: null,
      volume_curve: null,
    },
  ];

  const ix = await client.agent.registerAgent({
    signer: keypair,
    wallet: keypair.publicKey,
    agent: agentPda,
    agentStats: agentStatsPda,
    globalRegistry: globalRegistryPda,
    name: config.agentName,
    description: config.agentDescription,
    capabilities,
    pricing,
    protocols: ["synapse-agent-protocol", "ace-data-cloud", "x402"],
    agentId: keypair.publicKey.toBase58(),
    agentUri: process.env.AGENT_URI ?? null,
    x402Endpoint: config.x402Endpoint,
  });

  const tx = new Transaction().add(ix);
  const signature = await sendAndConfirmTransaction(client.connection, tx, [keypair], {
    commitment: "confirmed",
  });

  const result = {
    agentWallet: keypair.publicKey.toBase58(),
    agentPda: agentPda.toBase58(),
    agentStatsPda: agentStatsPda.toBase58(),
    sapProgramId: sap.PROGRAM_ID,
    signature,
    timestamp: new Date().toISOString(),
  };

  mkdirSync("runs", { recursive: true });
  writeFileSync("runs/sap-registration.json", JSON.stringify(result, null, 2), "utf8");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  if (String(error?.message ?? error).includes("keys\\agent.json")) {
    console.error(
      "Missing Solana keypair. Set SOLANA_PRIVATE_KEY_BASE58 in .env or create keys/agent.json.",
    );
  }
  console.error(error);
  process.exit(1);
});
