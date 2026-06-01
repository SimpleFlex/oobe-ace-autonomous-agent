import "dotenv/config";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";

type Check = {
  requirement: string;
  ok: boolean;
  detail: string;
};

function readJson(path: string): any | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8"));
}

const latest = readJson("runs/latest.json");
const discovery = readJson("runs/sap-discovery.json");
const registration = readJson("runs/sap-registration.json");
const rpcUrl = process.env.SYNAPSE_RPC_URL ?? "";

const checks: Check[] = [
  {
    requirement: "SAP mainnet RPC configured",
    ok: rpcUrl.includes("mainnet") && !rpcUrl.includes("staging"),
    detail: rpcUrl
      ? rpcUrl.replace(/api_key=[^&]+/i, "api_key=***")
      : "SYNAPSE_RPC_URL is missing",
  },
  {
    requirement: "SAP agent registered",
    ok: Boolean(registration?.signature),
    detail: registration?.signature
      ? `registration tx ${registration.signature}`
      : "missing runs/sap-registration.json",
  },
  {
    requirement: "SAP discovery evidence exists",
    ok: Boolean(discovery?.sapProgramId),
    detail: discovery?.rpcFallback
      ? `fallback recorded at slot ${discovery.slot ?? discovery.rpcFallback.slot ?? "unknown"}`
      : discovery
        ? `${discovery.parsedAgents ?? 0} parsed agents`
        : "missing runs/sap-discovery.json",
  },
  {
    requirement: "Ace workflow ran",
    ok: Boolean(latest?.timestamp),
    detail: latest?.timestamp ?? "missing runs/latest.json",
  },
  {
    requirement: "3 distinct Ace services used",
    ok: Array.isArray(latest?.ace_services) && new Set(latest.ace_services).size >= 3,
    detail: Array.isArray(latest?.ace_services)
      ? latest.ace_services.join(", ")
      : "no ace_services found",
  },
  {
    requirement: "x402 payment mode",
    ok: String(latest?.payment_mode ?? "").startsWith("x402:"),
    detail: latest?.payment_mode ?? "missing payment_mode",
  },
  {
    requirement: "Solana signer configured for x402",
    ok: Boolean(process.env.SOLANA_PRIVATE_KEY_BASE58),
    detail: process.env.SOLANA_PRIVATE_KEY_BASE58
      ? "SOLANA_PRIVATE_KEY_BASE58 is set"
      : "SOLANA_PRIVATE_KEY_BASE58 is empty",
  },
];

const report = {
  ok: checks.every((check) => check.ok),
  checks,
  nextRequired: checks.filter((check) => !check.ok).map((check) => check.requirement),
  timestamp: new Date().toISOString(),
};

mkdirSync("runs", { recursive: true });
writeFileSync("runs/bounty-check.json", JSON.stringify(report, null, 2), "utf8");
console.log(JSON.stringify(report, null, 2));

if (!report.ok) {
  process.exitCode = 1;
}
