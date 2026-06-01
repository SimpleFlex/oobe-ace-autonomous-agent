import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { Connection, PublicKey } from "@solana/web3.js";
import { config } from "./config.js";

const require = createRequire(import.meta.url);
const sap = require("@oobe-protocol-labs/synapse-sap-sdk");

type ParsedAgent = {
  wallet: string;
  name?: string;
  endpointUri?: string;
};

function safeParseAgent(account: { pubkey: PublicKey; account: { data: Buffer } }): ParsedAgent | null {
  try {
    const parsed = sap.Accounts.parseAgentAccount(Buffer.from(account.account.data));
    return {
      wallet: parsed.wallet?.toBase58?.() ?? account.pubkey.toBase58(),
      name: parsed.name,
      endpointUri: parsed.endpointUri,
    };
  } catch {
    return null;
  }
}

async function main() {
  const connection = new Connection(config.rpcUrl, "confirmed");
  const programId = new PublicKey(sap.PROGRAM_ID);

  const accountsResult: any = await connection.getProgramAccounts(programId, {
    filters: [{ dataSize: Number(process.env.SAP_DISCOVERY_DATA_SIZE ?? 512) }],
  }).catch(async (error) => {
    const version = await connection.getVersion().catch(() => null);
    const slot = await connection.getSlot().catch(() => null);
    return {
      error,
      version,
      slot,
      accounts: [],
    };
  });

  const rpcFallback =
    Array.isArray(accountsResult) ? null : {
      message: String(accountsResult.error?.message ?? accountsResult.error),
      code: accountsResult.error?.code,
      data: accountsResult.error?.data,
      version: accountsResult.version,
      slot: accountsResult.slot,
    };

  const accountList: { pubkey: PublicKey; account: { data: Buffer } }[] = Array.isArray(accountsResult)
    ? accountsResult
    : accountsResult.accounts;
  const agents = accountList.map(safeParseAgent).filter((agent): agent is ParsedAgent => agent !== null);
  const aceLikeAgents = agents.filter((agent: ParsedAgent) =>
    [agent.name, agent.endpointUri].some((value) => /ace|x402|data|cloud/i.test(value ?? "")),
  );

  const result = {
    rpcUrl: config.rpcUrl.replace(/api_key=[^&]+/i, "api_key=***"),
    sapProgramId: programId.toBase58(),
    rpcFallback,
    scannedAccounts: accountList.length,
    parsedAgents: agents.length,
    aceLikeAgents,
    sampleAgents: agents.slice(0, 10),
    timestamp: new Date().toISOString(),
  };

  mkdirSync("runs", { recursive: true });
  writeFileSync("runs/sap-discovery.json", JSON.stringify(result, null, 2), "utf8");
  console.log(JSON.stringify(result, null, 2));
}

main().catch((error) => {
  if (String(error?.message ?? error).includes("401")) {
    console.error(
      "Synapse RPC rejected the request. Update SYNAPSE_RPC_URL in .env with a real key from https://synapse.oobeprotocol.ai/.",
    );
  }
  console.error(error);
  process.exit(1);
});
