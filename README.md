# OOBE x Ace Autonomous Agent Bounty Submission Scaffold

This repo is a practical starting point for the Superteam listing:
Autonomous Agent Bounty: OOBE x Ace Data Cloud.

## Target Category

Primary target: Ace Data Cloud Usage category.

The agent is designed to:

- register an agent identity on Synapse Agent Protocol mainnet
- discover SAP agents/tools by capability and protocol
- execute an autonomous research workflow
- call at least three distinct Ace Data Cloud services through x402
- write an auditable run log for the demo and submission

## Workflow

Proposed agent: `MarketBriefAgent`

Trigger: a topic or token symbol is placed in `AGENT_TOPIC`.

Autonomous loop:

1. Load environment and wallet credentials.
2. Register or validate the SAP agent identity.
3. Discover SAP network tools by protocol/capability.
4. Run three Ace Data Cloud x402 calls:
   - OpenAI-compatible chat completion for planning and synthesis
   - image generation for a visual report asset
   - another distinct Ace task/API selected in `src/ace_workflow.py`
5. Persist receipts, response headers, transaction IDs, and output summaries.
6. Produce `runs/latest.json` for the video walkthrough and bounty proof.

## Setup

Copy `.env.example` to `.env` and fill the values.

```bash
npm install
python -m venv .venv
.venv\Scripts\pip install -r requirements.txt
```

## Run

Register or update the SAP agent:

```bash
npm run sap:register
```

Run the Ace x402 workflow:

```bash
npm run ace:run
```

Run everything:

```bash
npm run bounty:run
```

Check final bounty readiness:

```bash
npm run bounty:check
```

## Evidence Needed Before Submission

- SAP explorer URL for the registered agent
- transaction hashes for SAP registration/tool publication/session writes
- x402 settlement receipts from Ace Data Cloud
- `runs/latest.json`
- short screen recording showing the full trigger to payment to output flow
- public GitHub repository
- X post tagging `@OOBEonSol` and `@AceDataCloud`

## Notes

Do not submit fake volume. The bounty explicitly says final review includes transaction
patterns, behavior, and legitimacy. Keep the workflow useful, bounded, and repeatable.
