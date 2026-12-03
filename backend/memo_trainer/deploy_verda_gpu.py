"""
Verda Cloud GPU Provisioning & Bootstrap CLI for Northstar MeMo / Doc-to-LoRA
=============================================================================

Provisions a sovereign European NVIDIA H100 (80GB) or B200 (180GB) instance on
Verda Cloud (`ubuntu-24.04-cuda-12.8-open-docker`, region `FIN-03`) using the
official `verda` Python SDK (with REST fallback) and outputs the exact setup
commands to launch `d2l_server.py` + `vLLM` Multi-LoRA serving.

Environment Variables:
    VERDA_CLIENT_ID      — Verda Cloud API Client ID (console.verda.com -> API)
    VERDA_CLIENT_SECRET  — Verda Cloud API Client Secret

Examples:
    # Preview provisioning payload & bootstrap bash script without creating a VM
    python -m memo_trainer.deploy_verda_gpu provision --gpu h100 --mode auto --dry-run

    # Provision a live Verda H100 instance and wait for public IP
    python -m memo_trainer.deploy_verda_gpu provision --gpu h100 --mode instant --wait

    # Provision a live Verda B200 (180GB VRAM) instance for concurrent D2L + vLLM 7B Multi-LoRA
    python -m memo_trainer.deploy_verda_gpu provision --gpu b200 --mode auto --wait

    # Print standalone GPU bootstrap bash script
    python -m memo_trainer.deploy_verda_gpu setup-script --mode auto --base-model Qwen/Qwen2.5-7B-Instruct
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import textwrap
import time
from pathlib import Path
from typing import Any, Literal, Optional

import httpx
from dotenv import load_dotenv

from memo_trainer import DEFAULT_D2L_CHECKPOINT, DEFAULT_VERDA_GPU_IMAGE

load_dotenv()
load_dotenv(Path(__file__).resolve().parents[1] / ".env")

VERDA_REST_BASE = os.getenv("VERDA_API_BASE_URL", "https://api.verda.com/v1").rstrip("/")

GPU_PRESETS: dict[str, dict[str, str]] = {
    "h100": {
        "instance_type": "1H100.80S.30V",
        "label": "1x NVIDIA HGX H100 80GB (120GB RAM, 30 vCPU, 900 GB/s NVLink)",
    },
    "b200": {
        "instance_type": "1B200.30V",
        "label": "1x NVIDIA HGX B200 180GB (170GB RAM, 30 vCPU, 1.8 TB/s NVLink)",
    },
}


# ---------------------------------------------------------------------------
# Remote GPU Bootstrap Bash Script Generator
# ---------------------------------------------------------------------------


def render_gpu_setup_script(
    mode: Literal["instant", "vllm_proxy", "auto"] = "auto",
    port: int = 8080,
    vllm_port: int = 8001,
    base_model: str = "Qwen/Qwen2.5-7B-Instruct",
    checkpoint_path: str = DEFAULT_D2L_CHECKPOINT,
    repo_url: str = "",
) -> str:
    """
    Generate a clean, idempotent bash script for Verda's `ubuntu-24.04-cuda-12.8-open-docker`
    image that installs Doc-to-LoRA, vLLM, Unsloth/PEFT, and launches `d2l_server.py`.
    """
    install_vllm_block = ""
    launch_vllm_block = ""
    if mode in ("vllm_proxy", "auto"):
        install_vllm_block = textwrap.dedent(
            """
            echo "[3/5] Installing vLLM (runtime Multi-LoRA hot-loading) + Unsloth/PEFT trainer..."
            uv pip install --python .venv/bin/python \\
                "vllm>=0.7.0" "transformers>=4.48.0" "peft>=0.14.0" "trl>=0.14.0" "datasets>=3.0.0" "accelerate>=1.2.0"
            # Optional Unsloth speedup (gracefully falls back to PEFT/TRL if wheel unavailable)
            uv pip install --python .venv/bin/python unsloth || true
            """
        ).strip()

        launch_vllm_block = textwrap.dedent(
            f"""
            echo "[5a/5] Launching vLLM Multi-LoRA server on 127.0.0.1:{vllm_port} ..."
            export VLLM_ALLOW_RUNTIME_LORA_UPDATING=True
            nohup .venv/bin/vllm serve "{base_model}" \\
                --host 127.0.0.1 \\
                --port {vllm_port} \\
                --enable-lora \\
                --max-loras 32 \\
                --max-lora-rank 32 \\
                --gpu-memory-utilization {"0.55" if mode == "auto" else "0.88"} \\
                > /var/log/verda-vllm.log 2>&1 &
            echo "Waiting for vLLM /v1/models on port {vllm_port}..."
            for i in $(seq 1 60); do
                if curl -sf "http://127.0.0.1:{vllm_port}/v1/models" >/dev/null 2>&1; then
                    echo "vLLM ready!"
                    break
                fi
                sleep 2
            done
            """
        ).strip()

    install_d2l_block = ""
    if mode in ("instant", "auto"):
        install_d2l_block = textwrap.dedent(
            f"""
            echo "[4/5] Installing SakanaAI doc-to-lora (<1s hypernetwork internalization)..."
            if [ ! -d /opt/doc-to-lora ]; then
                git clone https://github.com/SakanaAI/doc-to-lora.git /opt/doc-to-lora
            fi
            uv pip install --python .venv/bin/python -e /opt/doc-to-lora
            uv pip install --python .venv/bin/python huggingface_hub
            if [ ! -f "/opt/doc-to-lora/{checkpoint_path}" ]; then
                echo "Downloading SakanaAI Doc-to-LoRA gemma_demo checkpoint-80000..."
                .venv/bin/huggingface-cli download SakanaAI/doc-to-lora \\
                    --include "trained_d2l/gemma_demo/checkpoint-80000/*" \\
                    --local-dir /opt/doc-to-lora || echo "Set HF_TOKEN if gated Gemma weights require auth."
            fi
            """
        ).strip()

    repo_clone_line = (
        f'git clone "{repo_url}" /opt/arctic_hack'
        if repo_url
        else 'echo "Copy your backend/memo_trainer folder to /opt/arctic_hack/backend/memo_trainer via scp/rsync."'
    )

    d2l_ckpt_full = f"/opt/doc-to-lora/{checkpoint_path}" if not checkpoint_path.startswith("/") else checkpoint_path

    script = f"""#!/usr/bin/env bash
set -euo pipefail

echo "================================================================="
echo "  Northstar Audit — Verda GPU MeMo / Doc-to-LoRA Bootstrap"
echo "  Image: {DEFAULT_VERDA_GPU_IMAGE} | Mode: {mode}"
echo "================================================================="

nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader || true

echo "[1/5] Installing uv & base Python 3.12 runtime..."
if ! command -v uv >/dev/null 2>&1; then
    curl -LsSf https://astral.sh/uv/install.sh | sh
    export PATH="$HOME/.local/bin:$PATH"
fi

mkdir -p /opt/arctic_hack/backend
cd /opt/arctic_hack/backend
if [ ! -d /opt/arctic_hack/backend/memo_trainer ]; then
    {repo_clone_line}
fi

if [ ! -d .venv ]; then
    uv venv --python 3.12 .venv
fi

echo "[2/5] Installing FastAPI + Verda Inference + OpenAI SDK dependencies..."
uv pip install --python .venv/bin/python \\
    "fastapi>=0.115.0" "uvicorn[standard]>=0.32.0" "pydantic>=2.9.0" \\
    "httpx>=0.27.0" "openai>=1.55.0" "python-dotenv>=1.0.1" "torch>=2.5.0"

{install_vllm_block}

{install_d2l_block}

{launch_vllm_block}

echo "[5/5] Starting Verda GPU MeMo / Doc-to-LoRA Server on 0.0.0.0:{port} (mode={mode})..."
export PYTHONPATH="/opt/arctic_hack/backend:/opt/doc-to-lora:${{PYTHONPATH:-}}"
export MEMO_SERVER_MODE="{mode}"
export D2L_CHECKPOINT_PATH="{d2l_ckpt_full}"
export VLLM_BASE_URL="http://127.0.0.1:{vllm_port}"

nohup .venv/bin/python -m memo_trainer.d2l_server \\
    --host 0.0.0.0 \\
    --port {port} \\
    --mode "{mode}" \\
    --checkpoint "{d2l_ckpt_full}" \\
    --vllm-url "http://127.0.0.1:{vllm_port}" \\
    > /var/log/verda-memo-server.log 2>&1 &

sleep 3
curl -s "http://127.0.0.1:{port}/health" || true
echo ""
echo "Done! Point your backend/.env to:"
echo "  VERDA_BRAIN_URL=http://$(curl -s ifconfig.me || hostname -I | awk '{{print $1}}'):{port}"
"""
    return script.strip() + "\n"


# ---------------------------------------------------------------------------
# Verda SDK / REST Adapter
# ---------------------------------------------------------------------------


class VerdaCloudProvisioner:
    """Thin wrapper over the official `verda` Python SDK with clean REST fallback."""

    def __init__(self, client_id: str, client_secret: str) -> None:
        self.client_id = client_id.strip()
        self.client_secret = client_secret.strip()
        self._sdk_client: Any = None
        self._access_token: Optional[str] = None
        self._backend: str = "rest"

        if not self.client_id or not self.client_secret:
            raise ValueError(
                "Missing Verda API credentials. Export VERDA_CLIENT_ID and VERDA_CLIENT_SECRET "
                "(create them in Verda Console -> API -> OAuth2 Clients) or run with --dry-run."
            )

        try:
            from verda import VerdaClient  # type: ignore

            self._sdk_client = VerdaClient(self.client_id, self.client_secret)
            self._backend = "verda_python_sdk"
        except ImportError:
            self._backend = "verda_rest_fallback"

    def _rest_headers(self) -> dict[str, str]:
        if not self._access_token:
            resp = httpx.post(
                f"{VERDA_REST_BASE}/oauth2/token",
                json={
                    "grant_type": "client_credentials",
                    "client_id": self.client_id,
                    "client_secret": self.client_secret,
                },
                timeout=20.0,
            )
            resp.raise_for_status()
            self._access_token = resp.json()["access_token"]
        return {
            "Authorization": f"Bearer {self._access_token}",
            "Content-Type": "application/json",
        }

    def list_ssh_key_ids(self) -> list[str]:
        if self._sdk_client is not None:
            return [key.id for key in self._sdk_client.ssh_keys.get()]
        resp = httpx.get(f"{VERDA_REST_BASE}/ssh-keys", headers=self._rest_headers(), timeout=20.0)
        resp.raise_for_status()
        return [str(k["id"]) for k in resp.json()]

    def list_instances(self) -> list[dict[str, Any]]:
        if self._sdk_client is not None:
            instances = self._sdk_client.instances.get()
            return [
                {
                    "id": getattr(inst, "id", None),
                    "hostname": getattr(inst, "hostname", None),
                    "instance_type": getattr(inst, "instance_type", None),
                    "status": getattr(inst, "status", None),
                    "ip": getattr(inst, "ip", None),
                    "location": getattr(inst, "location", None),
                }
                for inst in instances
            ]
        resp = httpx.get(f"{VERDA_REST_BASE}/instances", headers=self._rest_headers(), timeout=20.0)
        resp.raise_for_status()
        return list(resp.json())

    def create_instance(
        self,
        instance_type: str,
        image: str,
        hostname: str,
        description: str,
        location: str = "FIN-03",
        ssh_key_ids: Optional[list[str]] = None,
    ) -> dict[str, Any]:
        keys = ssh_key_ids if ssh_key_ids is not None else self.list_ssh_key_ids()
        if self._sdk_client is not None:
            kwargs: dict[str, Any] = {
                "instance_type": instance_type,
                "image": image,
                "ssh_key_ids": keys,
                "hostname": hostname,
                "description": description,
            }
            if location:
                kwargs["location"] = location
            inst = self._sdk_client.instances.create(**kwargs)
            return {
                "id": getattr(inst, "id", None),
                "hostname": getattr(inst, "hostname", hostname),
                "instance_type": instance_type,
                "image": image,
                "location": location,
                "status": getattr(inst, "status", "provisioning"),
                "ip": getattr(inst, "ip", None),
                "backend": self._backend,
            }

        payload = {
            "instance_type": instance_type,
            "image": image,
            "ssh_key_ids": keys,
            "hostname": hostname,
            "description": description,
            "location_code": location,
        }
        resp = httpx.post(f"{VERDA_REST_BASE}/instances", headers=self._rest_headers(), json=payload, timeout=30.0)
        resp.raise_for_status()
        data = resp.json()
        if isinstance(data, str):
            return {"id": data, "hostname": hostname, "instance_type": instance_type, "image": image, "backend": self._backend}
        data["backend"] = self._backend
        return data

    def wait_for_running(self, instance_id: str, timeout_sec: int = 300) -> dict[str, Any]:
        deadline = time.time() + timeout_sec
        while time.time() < deadline:
            if self._sdk_client is not None:
                inst = self._sdk_client.instances.get_by_id(instance_id)
                status = str(getattr(inst, "status", ""))
                ip = getattr(inst, "ip", None)
                if status.lower() == "running" and ip:
                    return {"id": instance_id, "status": status, "ip": ip}
            else:
                resp = httpx.get(
                    f"{VERDA_REST_BASE}/instances/{instance_id}",
                    headers=self._rest_headers(),
                    timeout=20.0,
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if str(data.get("status", "")).lower() == "running" and data.get("ip"):
                        return {"id": instance_id, "status": data["status"], "ip": data["ip"]}
            time.sleep(5)
        raise TimeoutError(f"Timed out waiting for Verda instance {instance_id} to reach 'running' with an IP.")

    def delete_instance(self, instance_id: str) -> dict[str, Any]:
        if self._sdk_client is not None:
            from verda.constants import Actions  # type: ignore

            self._sdk_client.instances.action(instance_id, Actions.DELETE)
            return {"status": "deleted", "instance_id": instance_id, "backend": self._backend}

        resp = httpx.put(
            f"{VERDA_REST_BASE}/instances",
            headers=self._rest_headers(),
            json={"id": instance_id, "action": "delete"},
            timeout=20.0,
        )
        resp.raise_for_status()
        return {"status": "deleted", "instance_id": instance_id, "backend": self._backend}


# ---------------------------------------------------------------------------
# CLI Commands
# ---------------------------------------------------------------------------


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Provision and bootstrap Verda Cloud H100/B200 GPUs for Northstar MeMo / Doc-to-LoRA."
    )
    sub = parser.add_subparsers(dest="command", required=True)

    # provision
    p_prov = sub.add_parser("provision", help="Provision a Verda H100/B200 GPU instance")
    p_prov.add_argument("--gpu", choices=["h100", "b200"], default="h100", help="GPU preset (h100 or b200)")
    p_prov.add_argument("--instance-type", default="", help="Override exact Verda instance_type string (e.g. 1H100.80S.30V)")
    p_prov.add_argument("--image", default=DEFAULT_VERDA_GPU_IMAGE, help="OS/CUDA image")
    p_prov.add_argument("--location", default="FIN-03", help="Verda datacenter region (e.g. FIN-03, FIN-01)")
    p_prov.add_argument("--hostname", default="northstar-memo-gpu", help="Instance hostname")
    p_prov.add_argument("--mode", choices=["instant", "vllm_proxy", "auto"], default="auto")
    p_prov.add_argument("--port", type=int, default=8080)
    p_prov.add_argument("--base-model", default="Qwen/Qwen2.5-7B-Instruct")
    p_prov.add_argument("--repo-url", default="", help="Optional public Git repo URL to clone onto the GPU VM")
    p_prov.add_argument("--wait", action="store_true", help="Wait until the instance is running with a public IP")
    p_prov.add_argument("--dry-run", action="store_true", help="Print the provisioning plan and setup script without API calls")

    # setup-script
    p_script = sub.add_parser("setup-script", help="Print or save the GPU bootstrap bash script")
    p_script.add_argument("--mode", choices=["instant", "vllm_proxy", "auto"], default="auto")
    p_script.add_argument("--port", type=int, default=8080)
    p_script.add_argument("--vllm-port", type=int, default=8001)
    p_script.add_argument("--base-model", default="Qwen/Qwen2.5-7B-Instruct")
    p_script.add_argument("--repo-url", default="")
    p_script.add_argument("--output", default="", help="Optional file path to write the bash script")

    # list
    sub.add_parser("list", help="List existing Verda Cloud instances")

    # terminate
    p_term = sub.add_parser("terminate", help="Delete/terminate a Verda GPU instance")
    p_term.add_argument("--instance-id", required=True, help="Verda instance UUID to terminate")

    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()

    if args.command == "setup-script":
        script = render_gpu_setup_script(
            mode=args.mode,
            port=args.port,
            vllm_port=args.vllm_port,
            base_model=args.base_model,
            repo_url=args.repo_url,
        )
        if args.output:
            out = Path(args.output)
            out.write_text(script, encoding="utf-8")
            out.chmod(0o755)
            print(f"Wrote executable GPU bootstrap script to {out.resolve()}")
        else:
            print(script)
        return

    if args.command == "provision":
        preset = GPU_PRESETS[args.gpu]
        instance_type = args.instance_type.strip() or preset["instance_type"]
        plan = {
            "instance_type": instance_type,
            "hardware_spec": preset["label"],
            "image": args.image,
            "location": args.location,
            "hostname": args.hostname,
            "description": f"Arctic Express Northstar Audit — MeMo / Doc-to-LoRA ({args.mode})",
            "server_port": args.port,
        }
        setup_script = render_gpu_setup_script(
            mode=args.mode,
            port=args.port,
            base_model=args.base_model,
            repo_url=args.repo_url,
        )

        if args.dry_run:
            print("=== DRY RUN: Verda Cloud GPU Provisioning Plan ===")
            print(json.dumps(plan, indent=2))
            print("\n=== Next Step After Provisioning (Upload & Bootstrap) ===")
            print("scp -r backend/memo_trainer root@<VERDA_IP>:/opt/arctic_hack/backend/")
            print("ssh root@<VERDA_IP> 'bash -s' < setup_verda_memo.sh")
            print(f"\n=== Generated Bootstrap Script (mode={args.mode}) ===")
            print(setup_script)
            return

        provisioner = VerdaCloudProvisioner(
            client_id=os.getenv("VERDA_CLIENT_ID", ""),
            client_secret=os.getenv("VERDA_CLIENT_SECRET", ""),
        )
        created = provisioner.create_instance(
            instance_type=instance_type,
            image=args.image,
            hostname=args.hostname,
            description=plan["description"],
            location=args.location,
        )
        print("Created Verda GPU instance:")
        print(json.dumps(created, indent=2))

        ip = created.get("ip")
        if args.wait and created.get("id"):
            print(f"Waiting for instance {created['id']} to reach running state...")
            ready = provisioner.wait_for_running(str(created["id"]))
            ip = ready.get("ip")
            print("Instance is RUNNING:", json.dumps(ready, indent=2))

        target_host = ip or "<VERDA_INSTANCE_IP>"
        script_path = Path("setup_verda_memo.sh")
        script_path.write_text(setup_script, encoding="utf-8")
        script_path.chmod(0o755)
        print(f"\nSaved bootstrap script to {script_path.resolve()}")
        print("Run these commands to deploy & launch the GPU Brain Server:")
        print(f"  ssh root@{target_host} 'mkdir -p /opt/arctic_hack/backend'")
        print(f"  scp -r backend/memo_trainer root@{target_host}:/opt/arctic_hack/backend/")
        print(f"  ssh root@{target_host} 'bash -s' < {script_path.name}")
        print("\nThen set in backend/.env:")
        print(f"  VERDA_BRAIN_URL=http://{target_host}:{args.port}")
        return

    provisioner = VerdaCloudProvisioner(
        client_id=os.getenv("VERDA_CLIENT_ID", ""),
        client_secret=os.getenv("VERDA_CLIENT_SECRET", ""),
    )

    if args.command == "list":
        print(json.dumps(provisioner.list_instances(), indent=2))
        return

    if args.command == "terminate":
        print(json.dumps(provisioner.delete_instance(args.instance_id), indent=2))
        return

    sys.exit(1)


if __name__ == "__main__":
    main()
