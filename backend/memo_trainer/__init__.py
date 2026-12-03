"""
Verda GPU MeMo (Memory as a Model) Training & Serving Module
============================================================

Built for the Arctic Express Hackathon (Keenable x CREEM x Verda x Boat x Anthropic).

Components:
- `d2l_server.py`: Dual-mode FastAPI GPU microservice supporting:
    1) Instant Mode (<1s live stage minting via SakanaAI Doc-to-LoRA hypernetwork)
    2) vLLM Multi-LoRA Proxy Mode (zero-downtime runtime LoRA hot-loading)
    3) Auto Hybrid Mode (instant D2L immediately -> upgrades seamlessly to trained MeMo LoRA)
- `train_memo_lora.py`: Faithful MeMo (arXiv:2605.15156) 5-step Reflections QA synthesis
  via Verda Inference API + 2-epoch LoRA fine-tuning (Unsloth / PEFT+TRL fallback) +
  vLLM runtime adapter hot-loading + Naive-RAG vs MeMo distractor benchmark.
- `deploy_verda_gpu.py`: CLI to provision a Verda H100/B200 GPU instance
  (`ubuntu-24.04-cuda-12.8-open-docker`) via the official `verda` Python SDK or REST API
  and bootstrap `d2l_server.py` + `vLLM`.
"""

from __future__ import annotations

__all__ = [
    "MEMO_PAPER_ARXIV",
    "MODEL_PREFIX",
    "DEFAULT_VERDA_INFERENCE_BASE_URL",
    "DEFAULT_VERDA_REASONING_MODEL",
    "DEFAULT_VERDA_FAST_MODEL",
    "DEFAULT_D2L_CHECKPOINT",
    "DEFAULT_VERDA_GPU_IMAGE",
]

MEMO_PAPER_ARXIV = "2605.15156"
MODEL_PREFIX = "smb-brain-"
DEFAULT_VERDA_INFERENCE_BASE_URL = "https://inference.verda.com/v1"
DEFAULT_VERDA_REASONING_MODEL = "kimi-k3-1-pro"
DEFAULT_VERDA_FAST_MODEL = "deepseek-4-1-flash-1017"
DEFAULT_D2L_CHECKPOINT = "trained_d2l/gemma_demo/checkpoint-80000/pytorch_model.bin"
DEFAULT_VERDA_GPU_IMAGE = "ubuntu-24.04-cuda-12.8-open-docker"
