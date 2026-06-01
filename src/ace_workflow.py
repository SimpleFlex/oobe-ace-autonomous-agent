import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from acedatacloud import AceDataCloud
from dotenv import load_dotenv


def env(name: str, default: str | None = None) -> str | None:
    value = os.getenv(name)
    if value is None or value == "":
        return default
    return value


def require_env(name: str) -> str:
    value = env(name)
    if value is None:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def to_jsonable(value: Any) -> Any:
    if value is None or isinstance(value, str | int | float | bool):
        return value
    if isinstance(value, list | tuple):
        return [to_jsonable(item) for item in value]
    if isinstance(value, dict):
        return {str(key): to_jsonable(item) for key, item in value.items()}
    if hasattr(value, "model_dump"):
        return to_jsonable(value.model_dump())
    if hasattr(value, "dict"):
        return to_jsonable(value.dict())
    return str(value)


def build_client() -> AceDataCloud:
    api_token = env("ACE_API_KEY") or env("ACEDATACLOUD_API_TOKEN")
    if api_token and api_token.startswith(("http://", "https://")):
        raise RuntimeError(
            "ACE_API_KEY must be an Ace Data Cloud token, not a Synapse RPC URL. "
            "Create one at https://platform.acedata.cloud."
        )
    payment_mode = env("ACE_PAYMENT_MODE", "auto")

    if payment_mode in ("token", "auto") and api_token:
        return AceDataCloud(api_token=api_token)

    if payment_mode in ("x402", "auto"):
        from acedatacloud_x402 import (
            EVMAccountSigner,
            SolanaKeypairSigner,
            create_x402_payment_handler,
        )

        network = env("ACE_NETWORK", "solana")
        if network in ("base", "skale"):
            signer = EVMAccountSigner.from_private_key(require_env("ACE_X402_PRIVATE_KEY"))
            return AceDataCloud(
                payment_handler=create_x402_payment_handler(
                    network=network,
                    evm_signer=signer,
                )
            )

        if network == "solana":
            signer = SolanaKeypairSigner.from_base58(require_env("SOLANA_PRIVATE_KEY_BASE58"))
            return AceDataCloud(
                payment_handler=create_x402_payment_handler(
                    network=network,
                    solana_signer=signer,
                )
            )

        raise RuntimeError(f"Unsupported ACE_NETWORK: {network}")

    raise RuntimeError(
        "Configure either ACE_API_KEY/ACEDATACLOUD_API_TOKEN or ACE_PAYMENT_MODE=x402 with wallet credentials."
    )


def payment_mode_label() -> str:
    payment_mode = env("ACE_PAYMENT_MODE", "auto")
    if payment_mode == "x402":
        return f"x402:{env('ACE_NETWORK', 'solana')}"
    if payment_mode == "token":
        return "token"
    if env("ACE_API_KEY") or env("ACEDATACLOUD_API_TOKEN"):
        return "token"
    return f"x402:{env('ACE_NETWORK', 'solana')}"


def extract_text(response: Any) -> str:
    data = to_jsonable(response)
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError):
        return json.dumps(data, indent=2)


def main() -> None:
    load_dotenv()

    topic = env("AGENT_TOPIC", "Solana agent payments and x402 adoption")
    out_dir = Path(env("ACE_OUTPUT_DIR", "./runs") or "./runs")
    out_dir.mkdir(parents=True, exist_ok=True)

    client = build_client()

    search_results = client.search.google(query=topic)
    search_payload = to_jsonable(search_results)

    brief = client.openai.chat.completions.create(
        model=env("ACE_CHAT_MODEL", "gpt-4o-mini"),
        messages=[
            {
                "role": "system",
                "content": (
                    "You are MarketBriefAgent, an autonomous research agent. "
                    "Write a concise market brief with opportunities, risks, and next actions."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Topic: {topic}\n\n"
                    "Use these search results as context:\n"
                    f"{json.dumps(search_payload, ensure_ascii=False)[:8000]}"
                ),
            },
        ],
        max_tokens=700,
    )

    brief_text = extract_text(brief)

    image_result = client.images.generate(
        provider=env("ACE_IMAGE_PROVIDER", "nano-banana"),
        model=env("ACE_IMAGE_MODEL", "nano-banana"),
        prompt=(
            "Clean editorial report cover, modern data dashboard style, "
            f"for this analyst brief topic: {topic}"
        ),
        wait=env("ACE_IMAGE_WAIT", "false").lower() == "true",
    )

    run = {
        "agent": env("AGENT_NAME", "MarketBriefAgent"),
        "topic": topic,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "payment_mode": payment_mode_label(),
        "ace_services": [
            "search.google",
            "openai.chat.completions.create",
            "images.generate",
        ],
        "outputs": {
            "search": search_payload,
            "brief_text": brief_text,
            "brief_raw": to_jsonable(brief),
            "image": to_jsonable(image_result),
        },
    }

    latest = out_dir / "latest.json"
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
    archived = out_dir / f"run-{stamp}.json"

    payload = json.dumps(run, indent=2, ensure_ascii=False)
    latest.write_text(payload, encoding="utf-8")
    archived.write_text(payload, encoding="utf-8")

    print(
        json.dumps(
            {
                "ok": True,
                "runLog": str(latest),
                "archivedRunLog": str(archived),
                "services": run["ace_services"],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
