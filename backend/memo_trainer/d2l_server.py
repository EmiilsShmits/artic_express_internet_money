"""
Verda GPU Memory-as-a-Model (MeMo) & Doc-to-LoRA Inference Microservice
=======================================================================

Exposes an OpenAI-compatible API (`POST /v1/chat/completions` with `model="smb-brain-{job_id}"`)
that plugs directly into `backend/app/services/llm_router.py` via `VERDA_BRAIN_URL`.

Supports three operating modes (`--mode` or `MEMO_SERVER_MODE`):
  1. `instant`     — Wraps SakanaAI `doc-to-lora` (`ModulatedPretrainedModel` with
                     `trained_d2l/gemma_demo/checkpoint-80000/pytorch_model.bin`) to
                     compile an SMB's Keenable research dossier into LoRA memory weights
                     in <1 second via `POST /v1/internalize`.
  2. `vllm_proxy`  — Proxies `POST /v1/chat/completions` to a live vLLM Multi-LoRA server
                     (`VLLM_ALLOW_RUNTIME_LORA_UPDATING=True`) and hot-loads 2-epoch MeMo
                     LoRA adapters with zero downtime via `POST /v1/load_lora_adapter`.
  3. `auto`        — Hybrid stage architecture: serves instant <1s Doc-to-LoRA immediately
                     after research finishes, then seamlessly routes to the trained 2-epoch
                     MeMo LoRA on vLLM once hot-loaded for that `smb-brain-{job_id}`!

Quickstart on Verda H100/B200:
    # Instant Mode (SakanaAI Doc-to-LoRA)
    python -m memo_trainer.d2l_server --mode instant --port 8080

    # vLLM Multi-LoRA Proxy Mode
    VLLM_ALLOW_RUNTIME_LORA_UPDATING=True vllm serve Qwen/Qwen2.5-7B-Instruct \
        --enable-lora --max-loras 32 --max-lora-rank 32 --port 8001 &
    python -m memo_trainer.d2l_server --mode vllm_proxy --vllm-url http://127.0.0.1:8001 --port 8080
"""

from __future__ import annotations

import argparse
import asyncio
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal, Optional

import httpx
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from memo_trainer import DEFAULT_D2L_CHECKPOINT, MODEL_PREFIX

logger = logging.getLogger("memo_trainer.d2l_server")
logging.basicConfig(
    level=os.getenv("MEMO_LOG_LEVEL", "INFO"),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


# ---------------------------------------------------------------------------
# Request / Response Schemas (OpenAI-Compatible + Internalize + LoRA Control)
# ---------------------------------------------------------------------------


class InternalizeRequest(BaseModel):
    job_id: str = Field(..., min_length=1, description="Northstar Audit research job_id")
    dossier_text: str = Field(..., min_length=1, description="Compiled Keenable SMB research dossier")
    business_name: Optional[str] = Field(default=None, description="Optional SMB name for telemetry")
    metadata: dict[str, Any] = Field(default_factory=dict)


class InternalizeResponse(BaseModel):
    status: Literal["internalized"]
    job_id: str
    model: str
    dossier_chars: int
    internalize_ms: float
    backend: str
    active_on_gpu: bool


class LoadLoraAdapterRequest(BaseModel):
    lora_name: str = Field(..., description="Target model ID, e.g. smb-brain-<job_id>")
    lora_path: str = Field(..., description="Local filesystem path or HF repo ID to LoRA adapter")


class UnloadLoraAdapterRequest(BaseModel):
    lora_name: str = Field(..., description="Registered LoRA adapter name to unload")


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatCompletionRequest(BaseModel):
    model: str = Field(..., description="e.g. smb-brain-<job_id>")
    messages: list[ChatMessage]
    max_tokens: int = Field(default=600, ge=1, le=4096)
    temperature: float = Field(default=0.1, ge=0.0, le=2.0)
    top_p: float = Field(default=0.95, ge=0.0, le=1.0)
    stream: bool = False


@dataclass
class InternalizedBrainRecord:
    job_id: str
    model_id: str
    dossier_text: str
    business_name: Optional[str] = None
    metadata: dict[str, Any] = field(default_factory=dict)
    created_at: float = field(default_factory=time.time)
    last_internalize_ms: float = 0.0
    query_count: int = 0


# ---------------------------------------------------------------------------
# SakanaAI Doc-to-LoRA Engine Wrapper
# ---------------------------------------------------------------------------


class DocToLoRAEngine:
    """
    Wraps SakanaAI `doc-to-lora` (`ModulatedPretrainedModel`) for <1s hypernetwork
    compilation of an SMB dossier into LoRA memory weights.

    Supports lazy GPU imports so this module loads cleanly in CPU-only environments
    and falls back gracefully when `D2L_ALLOW_MOCK_FALLBACK=true` is set for local dev.
    """

    def __init__(
        self,
        checkpoint_path: str = DEFAULT_D2L_CHECKPOINT,
        allow_mock_fallback: bool = False,
        max_dossier_chars: int = 32_000,
    ) -> None:
        self.checkpoint_path = checkpoint_path
        self.allow_mock_fallback = allow_mock_fallback
        self.max_dossier_chars = max_dossier_chars

        self.model: Any = None
        self.tokenizer: Any = None
        self.device_label: str = "uninitialized"
        self.is_loaded: bool = False
        self.is_mock: bool = False
        self.load_error: Optional[str] = None

        self._gpu_lock = asyncio.Lock()
        self._active_job_id: Optional[str] = None
        self._brains: dict[str, InternalizedBrainRecord] = {}

    def load(self) -> None:
        """Load the SakanaAI Doc-to-LoRA checkpoint onto GPU."""
        ckpt = Path(self.checkpoint_path)
        try:
            import torch  # type: ignore
            from ctx_to_lora.model_loading import get_tokenizer  # type: ignore
            from ctx_to_lora.modeling.hypernet import ModulatedPretrainedModel  # type: ignore

            if not ckpt.exists():
                raise FileNotFoundError(
                    f"Doc-to-LoRA checkpoint not found at '{ckpt}'. "
                    "Clone SakanaAI/doc-to-lora and download `trained_d2l/gemma_demo/checkpoint-80000/pytorch_model.bin`, "
                    "or set D2L_CHECKPOINT_PATH."
                )

            logger.info("Loading SakanaAI Doc-to-LoRA checkpoint from %s ...", ckpt)
            t0 = time.perf_counter()
            state_dict = torch.load(str(ckpt), weights_only=False)
            self.model = ModulatedPretrainedModel.from_state_dict(
                state_dict,
                train=False,
                use_sequence_packing=False,
            )
            self.model.reset()
            self.tokenizer = get_tokenizer(self.model.base_model.name_or_path)
            self.is_loaded = True
            self.is_mock = False
            self.load_error = None
            if torch.cuda.is_available():
                self.device_label = f"cuda:{torch.cuda.get_device_name(0)}"
            else:
                self.device_label = str(getattr(self.model, "device", "cpu"))
            elapsed = (time.perf_counter() - t0) * 1000.0
            logger.info("Doc-to-LoRA ready on %s in %.1f ms", self.device_label, elapsed)
        except Exception as exc:
            self.load_error = str(exc)
            if self.allow_mock_fallback:
                logger.warning(
                    "Doc-to-LoRA GPU checkpoint unavailable (%s); running in CPU mock fallback mode.",
                    exc,
                )
                self.is_loaded = True
                self.is_mock = True
                self.device_label = "cpu:mock_fallback"
            else:
                logger.warning("Doc-to-LoRA not loaded: %s", exc)
                self.is_loaded = False

    def list_models(self) -> list[dict[str, Any]]:
        return [
            {
                "id": rec.model_id,
                "object": "model",
                "created": int(rec.created_at),
                "owned_by": "verda-doc-to-lora",
                "meta": {
                    "job_id": rec.job_id,
                    "business_name": rec.business_name,
                    "dossier_chars": len(rec.dossier_text),
                    "last_internalize_ms": round(rec.last_internalize_ms, 2),
                    "active_on_gpu": self._active_job_id == rec.job_id,
                    "query_count": rec.query_count,
                },
            }
            for rec in self._brains.values()
        ]

    def has_brain(self, job_id: str) -> bool:
        return job_id in self._brains

    async def internalize(
        self,
        job_id: str,
        dossier_text: str,
        business_name: Optional[str] = None,
        metadata: Optional[dict[str, Any]] = None,
    ) -> InternalizedBrainRecord:
        """Compile an SMB dossier into LoRA memory weights in a single hypernetwork forward pass (<1s)."""
        if not self.is_loaded:
            raise HTTPException(
                status_code=503,
                detail=f"Doc-to-LoRA engine is not loaded: {self.load_error or 'missing checkpoint'}",
            )

        trimmed = dossier_text.strip()[: self.max_dossier_chars]
        model_id = _to_model_id(job_id)

        async with self._gpu_lock:
            t0 = time.perf_counter()
            if not self.is_mock:
                await asyncio.to_thread(self._sync_internalize, trimmed)
            else:
                await asyncio.sleep(0.015)
            elapsed_ms = (time.perf_counter() - t0) * 1000.0

            rec = InternalizedBrainRecord(
                job_id=job_id,
                model_id=model_id,
                dossier_text=trimmed,
                business_name=business_name,
                metadata=metadata or {},
                last_internalize_ms=elapsed_ms,
            )
            self._brains[job_id] = rec
            self._active_job_id = job_id
            logger.info(
                "Internalized %s (%d chars) in %.1f ms [%s]",
                model_id,
                len(trimmed),
                elapsed_ms,
                self.device_label,
            )
            return rec

    def _sync_internalize(self, doc_text: str) -> None:
        self.model.reset()
        self.model.internalize(doc_text)

    async def generate(
        self,
        job_id: str,
        messages: list[ChatMessage],
        max_tokens: int = 600,
        temperature: float = 0.1,
        top_p: float = 0.95,
    ) -> tuple[str, dict[str, Any]]:
        """Run Witness inference against the internalized LoRA weights (zero dossier tokens in prompt!)."""
        if not self.is_loaded:
            raise HTTPException(
                status_code=503,
                detail=f"Doc-to-LoRA engine is not loaded: {self.load_error or 'missing checkpoint'}",
            )

        rec = self._brains.get(job_id)
        if rec is None:
            raise HTTPException(
                status_code=404,
                detail=(
                    f"No internalized SMB brain found for job_id='{job_id}'. "
                    "Call POST /v1/internalize with {job_id, dossier_text} first."
                ),
            )

        chat_payload = [{"role": m.role, "content": m.content} for m in messages]

        async with self._gpu_lock:
            reinternalize_ms = 0.0
            if self._active_job_id != job_id:
                t_re = time.perf_counter()
                if not self.is_mock:
                    await asyncio.to_thread(self._sync_internalize, rec.dossier_text)
                reinternalize_ms = (time.perf_counter() - t_re) * 1000.0
                rec.last_internalize_ms = reinternalize_ms
                self._active_job_id = job_id

            t_gen = time.perf_counter()
            if not self.is_mock:
                reply, prompt_tokens, completion_tokens = await asyncio.to_thread(
                    self._sync_generate,
                    chat_payload,
                    max_tokens,
                    temperature,
                    top_p,
                )
            else:
                reply, prompt_tokens, completion_tokens = self._mock_generate(rec.dossier_text, chat_payload)
            gen_ms = (time.perf_counter() - t_gen) * 1000.0
            rec.query_count += 1

        meta = {
            "backend": "sakana_d2l_gpu" if not self.is_mock else "sakana_d2l_mock",
            "device": self.device_label,
            "reinternalize_ms": round(reinternalize_ms, 2),
            "generate_ms": round(gen_ms, 2),
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
        }
        return reply, meta

    def _sync_generate(
        self,
        chat_payload: list[dict[str, str]],
        max_tokens: int,
        temperature: float,
        top_p: float,
    ) -> tuple[str, int, int]:
        import torch  # type: ignore

        chat_ids = self.tokenizer.apply_chat_template(
            chat_payload,
            add_special_tokens=False,
            return_attention_mask=False,
            add_generation_prompt=True,
            return_tensors="pt",
        ).to(self.model.device)

        prompt_len = int(chat_ids.shape[-1])
        do_sample = temperature > 1e-4
        gen_kwargs: dict[str, Any] = {
            "input_ids": chat_ids,
            "max_new_tokens": max_tokens,
            "do_sample": do_sample,
        }
        if do_sample:
            gen_kwargs["temperature"] = temperature
            gen_kwargs["top_p"] = top_p

        with torch.inference_mode():
            outputs = self.model.generate(**gen_kwargs)

        new_tokens = outputs[0][prompt_len:]
        completion_len = int(new_tokens.shape[-1])
        decoded = self.tokenizer.decode(new_tokens, skip_special_tokens=True).strip()
        return decoded, prompt_len, completion_len

    @staticmethod
    def _mock_generate(dossier_text: str, chat_payload: list[dict[str, str]]) -> tuple[str, int, int]:
        """Deterministic extractive mock for local CPU testing without a GPU checkpoint."""
        query = chat_payload[-1]["content"] if chat_payload else ""
        terms = [w.lower().strip("?.,!:;\"'") for w in query.split() if len(w) > 3]
        lines = [ln.strip() for ln in dossier_text.splitlines() if ln.strip()]
        scored = sorted(
            lines,
            key=lambda ln: sum(1 for t in terms if t in ln.lower()),
            reverse=True,
        )
        top_lines = scored[:5] or lines[:3]
        snippet = "\n".join(f"- {ln[:220]}" for ln in top_lines)
        reply = (
            "[Doc-to-LoRA Mock Witness Response — attach Verda H100/B200 GPU checkpoint for parametric recall]\n"
            f"Relevant evidence recalled from internalized dossier:\n{snippet}"
        )
        return reply, max(1, len(query.split())), max(1, len(reply.split()))


# ---------------------------------------------------------------------------
# vLLM Multi-LoRA Proxy Client
# ---------------------------------------------------------------------------


class VLLMMultiLoRAProxy:
    """
    Proxies OpenAI-compatible inference and runtime LoRA management to a live
    vLLM server running with `VLLM_ALLOW_RUNTIME_LORA_UPDATING=True --enable-lora`.
    """

    def __init__(self, base_url: str, api_key: str = "") -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key.strip()
        self.loaded_adapters: dict[str, dict[str, Any]] = {}
        self._client: Optional[httpx.AsyncClient] = None

    async def start(self) -> None:
        headers: dict[str, str] = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        self._client = httpx.AsyncClient(
            base_url=self.base_url,
            headers=headers,
            timeout=httpx.Timeout(60.0, connect=5.0),
        )

    async def close(self) -> None:
        if self._client is not None:
            await self._client.aclose()
            self._client = None

    def _require_client(self) -> httpx.AsyncClient:
        if self._client is None:
            raise HTTPException(status_code=503, detail="vLLM proxy HTTP client not initialized")
        return self._client

    def has_adapter(self, model_name: str) -> bool:
        return model_name in self.loaded_adapters

    async def health(self) -> dict[str, Any]:
        if self._client is None:
            return {"reachable": False, "url": self.base_url}
        try:
            resp = await self._client.get("/v1/models", timeout=3.0)
            if resp.status_code == 200:
                models = [m.get("id") for m in resp.json().get("data", [])]
                return {"reachable": True, "url": self.base_url, "models": models}
            return {"reachable": False, "url": self.base_url, "status_code": resp.status_code}
        except Exception as exc:
            return {"reachable": False, "url": self.base_url, "error": str(exc)}

    async def load_lora_adapter(self, lora_name: str, lora_path: str) -> dict[str, Any]:
        client = self._require_client()
        try:
            resp = await client.post(
                "/v1/load_lora_adapter",
                json={"lora_name": lora_name, "lora_path": lora_path},
            )
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=502, detail=f"Failed to contact vLLM at {self.base_url}: {exc}") from exc

        if resp.status_code >= 400:
            raise HTTPException(
                status_code=resp.status_code,
                detail=f"vLLM /v1/load_lora_adapter failed: {resp.text[:500]}",
            )

        self.loaded_adapters[lora_name] = {
            "lora_name": lora_name,
            "lora_path": lora_path,
            "loaded_at": int(time.time()),
        }
        return {
            "status": "loaded",
            "lora_name": lora_name,
            "lora_path": lora_path,
            "vllm_response": resp.text.strip() or "ok",
        }

    async def unload_lora_adapter(self, lora_name: str) -> dict[str, Any]:
        client = self._require_client()
        try:
            resp = await client.post(
                "/v1/unload_lora_adapter",
                json={"lora_name": lora_name},
            )
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=502, detail=f"Failed to contact vLLM at {self.base_url}: {exc}") from exc

        if resp.status_code >= 400:
            raise HTTPException(
                status_code=resp.status_code,
                detail=f"vLLM /v1/unload_lora_adapter failed: {resp.text[:500]}",
            )

        self.loaded_adapters.pop(lora_name, None)
        return {"status": "unloaded", "lora_name": lora_name}

    async def list_models(self) -> list[dict[str, Any]]:
        if self._client is None:
            return []
        try:
            resp = await self._client.get("/v1/models", timeout=5.0)
            if resp.status_code == 200:
                return list(resp.json().get("data", []))
        except Exception:
            pass
        return []

    async def chat_completions(self, req: ChatCompletionRequest) -> dict[str, Any]:
        client = self._require_client()
        payload = req.model_dump(exclude_none=True)
        try:
            resp = await client.post("/v1/chat/completions", json=payload)
        except httpx.HTTPError as exc:
            raise HTTPException(status_code=502, detail=f"vLLM proxy error: {exc}") from exc

        if resp.status_code >= 400:
            raise HTTPException(
                status_code=resp.status_code,
                detail=f"vLLM /v1/chat/completions error: {resp.text[:600]}",
            )
        data = resp.json()
        data.setdefault("x_memo_meta", {"backend": "vllm_multi_lora", "vllm_url": self.base_url})
        return data


# ---------------------------------------------------------------------------
# Helpers & FastAPI App Factory
# ---------------------------------------------------------------------------


def _to_model_id(job_id: str) -> str:
    return job_id if job_id.startswith(MODEL_PREFIX) else f"{MODEL_PREFIX}{job_id}"


def _extract_job_id(model_name: str) -> str:
    return model_name[len(MODEL_PREFIX) :] if model_name.startswith(MODEL_PREFIX) else model_name


def _gpu_diagnostics() -> dict[str, Any]:
    try:
        import torch  # type: ignore

        if torch.cuda.is_available():
            props = torch.cuda.get_device_properties(0)
            return {
                "cuda_available": True,
                "device_count": torch.cuda.device_count(),
                "gpu_name": props.name,
                "vram_gb": round(props.total_memory / (1024**3), 1),
            }
        return {"cuda_available": False, "device_count": 0}
    except Exception:
        return {"cuda_available": False, "torch_installed": False}


def create_app(
    mode: Literal["instant", "vllm_proxy", "auto"] = "instant",
    checkpoint_path: str = DEFAULT_D2L_CHECKPOINT,
    vllm_url: str = "http://127.0.0.1:8001",
    vllm_api_key: str = "",
    allow_mock_fallback: bool = False,
) -> FastAPI:
    d2l_engine = DocToLoRAEngine(
        checkpoint_path=checkpoint_path,
        allow_mock_fallback=allow_mock_fallback,
    )
    vllm_proxy = VLLMMultiLoRAProxy(base_url=vllm_url, api_key=vllm_api_key)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if mode in ("instant", "auto"):
            d2l_engine.load()
        if mode in ("vllm_proxy", "auto"):
            await vllm_proxy.start()
        yield
        await vllm_proxy.close()

    app = FastAPI(
        title="Verda MeMo & Doc-to-LoRA GPU Brain Server",
        version="0.1.0",
        description=(
            "Dual-mode GPU microservice for Northstar Audit's Memory-as-a-Model (MeMo) "
            "Witness LLM: <1s SakanaAI Doc-to-LoRA internalization + vLLM Multi-LoRA hot-loading."
        ),
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health() -> dict[str, Any]:
        payload: dict[str, Any] = {
            "status": "ok",
            "mode": mode,
            "gpu": _gpu_diagnostics(),
            "d2l": {
                "loaded": d2l_engine.is_loaded,
                "mock": d2l_engine.is_mock,
                "device": d2l_engine.device_label,
                "checkpoint_path": d2l_engine.checkpoint_path,
                "internalized_brains": len(d2l_engine._brains),
                "active_job_id": d2l_engine._active_job_id,
                "load_error": d2l_engine.load_error,
            },
        }
        if mode in ("vllm_proxy", "auto"):
            payload["vllm"] = await vllm_proxy.health()
            payload["vllm_hot_loaded_adapters"] = list(vllm_proxy.loaded_adapters.keys())
        return payload

    @app.get("/v1/models")
    async def list_models() -> dict[str, Any]:
        models: list[dict[str, Any]] = []
        seen: set[str] = set()
        if mode in ("vllm_proxy", "auto"):
            for item in await vllm_proxy.list_models():
                mid = str(item.get("id", ""))
                if mid and mid not in seen:
                    seen.add(mid)
                    models.append(item)
        if mode in ("instant", "auto"):
            for item in d2l_engine.list_models():
                mid = str(item.get("id", ""))
                if mid and mid not in seen:
                    seen.add(mid)
                    models.append(item)
        return {"object": "list", "data": models}

    @app.post("/v1/internalize", response_model=InternalizeResponse)
    async def internalize_dossier(req: InternalizeRequest) -> InternalizeResponse:
        """
        Instant Mode (<1s): Compiles the SMB's Keenable dossier into LoRA weights via
        SakanaAI Doc-to-LoRA so Detective turns can query `model="smb-brain-{job_id}"`.
        """
        if mode == "vllm_proxy":
            raise HTTPException(
                status_code=400,
                detail=(
                    "Server is running in strict 'vllm_proxy' mode. Start with '--mode instant' "
                    "or '--mode auto' for <1s Doc-to-LoRA internalization, or call POST /v1/load_lora_adapter."
                ),
            )
        rec = await d2l_engine.internalize(
            job_id=req.job_id,
            dossier_text=req.dossier_text,
            business_name=req.business_name,
            metadata=req.metadata,
        )
        return InternalizeResponse(
            status="internalized",
            job_id=rec.job_id,
            model=rec.model_id,
            dossier_chars=len(rec.dossier_text),
            internalize_ms=round(rec.last_internalize_ms, 2),
            backend="sakana_d2l_gpu" if not d2l_engine.is_mock else "sakana_d2l_mock",
            active_on_gpu=(d2l_engine._active_job_id == rec.job_id),
        )

    @app.post("/v1/load_lora_adapter")
    async def load_lora_adapter(req: LoadLoraAdapterRequest) -> dict[str, Any]:
        """Hot-load a trained 2-epoch MeMo LoRA adapter into vLLM with zero downtime."""
        if mode == "instant":
            raise HTTPException(
                status_code=400,
                detail="Server is running in 'instant' mode only. Start with '--mode vllm_proxy' or '--mode auto'.",
            )
        return await vllm_proxy.load_lora_adapter(req.lora_name, req.lora_path)

    @app.post("/v1/unload_lora_adapter")
    async def unload_lora_adapter(req: UnloadLoraAdapterRequest) -> dict[str, Any]:
        """Unload a dynamically loaded LoRA adapter from vLLM."""
        if mode == "instant":
            raise HTTPException(
                status_code=400,
                detail="Server is running in 'instant' mode only. Start with '--mode vllm_proxy' or '--mode auto'.",
            )
        return await vllm_proxy.unload_lora_adapter(req.lora_name)

    @app.post("/v1/chat/completions")
    async def chat_completions(req: ChatCompletionRequest) -> dict[str, Any]:
        """
        OpenAI-compatible Witness endpoint called by `LLMRouter.query_verda_brain()`
        during Northstar Audit's 3-Turn MeMo Detective-Witness interrogation.
        """
        if req.stream:
            raise HTTPException(
                status_code=400,
                detail="Streaming is disabled on the Witness endpoint; set stream=false.",
            )

        # In vllm_proxy mode (or auto mode when a trained MeMo LoRA is hot-loaded), route to vLLM
        if mode == "vllm_proxy" or (mode == "auto" and vllm_proxy.has_adapter(req.model)):
            return await vllm_proxy.chat_completions(req)

        # Otherwise serve from Instant <1s Doc-to-LoRA hypernetwork weights
        job_id = _extract_job_id(req.model)
        if not d2l_engine.has_brain(job_id) and mode == "auto":
            # Last resort in auto mode: maybe the adapter was loaded directly into vLLM externally
            return await vllm_proxy.chat_completions(req)

        reply, meta = await d2l_engine.generate(
            job_id=job_id,
            messages=req.messages,
            max_tokens=req.max_tokens,
            temperature=req.temperature,
            top_p=req.top_p,
        )

        return {
            "id": f"chatcmpl-memo-{uuid.uuid4().hex[:12]}",
            "object": "chat.completion",
            "created": int(time.time()),
            "model": _to_model_id(job_id),
            "choices": [
                {
                    "index": 0,
                    "message": {
                        "role": "assistant",
                        "content": reply,
                    },
                    "finish_reason": "stop",
                }
            ],
            "usage": {
                "prompt_tokens": meta["prompt_tokens"],
                "completion_tokens": meta["completion_tokens"],
                "total_tokens": meta["prompt_tokens"] + meta["completion_tokens"],
            },
            "x_memo_meta": meta,
        }

    return app


def _build_default_app() -> FastAPI:
    mode_env = os.getenv("MEMO_SERVER_MODE", "instant").strip().lower()
    if mode_env not in ("instant", "vllm_proxy", "auto"):
        mode_env = "instant"
    return create_app(
        mode=mode_env,  # type: ignore[arg-type]
        checkpoint_path=os.getenv("D2L_CHECKPOINT_PATH", DEFAULT_D2L_CHECKPOINT),
        vllm_url=os.getenv("VLLM_BASE_URL", "http://127.0.0.1:8001"),
        vllm_api_key=os.getenv("VLLM_API_KEY", ""),
        allow_mock_fallback=os.getenv("D2L_ALLOW_MOCK_FALLBACK", "false").lower() in ("1", "true", "yes"),
    )


# ASGI entrypoint for `uvicorn memo_trainer.d2l_server:app`
app = _build_default_app()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Run the Verda GPU MeMo / Doc-to-LoRA OpenAI-compatible microservice."
    )
    parser.add_argument("--host", default=os.getenv("HOST", "0.0.0.0"))
    parser.add_argument("--port", type=int, default=int(os.getenv("PORT", "8080")))
    parser.add_argument(
        "--mode",
        choices=["instant", "vllm_proxy", "auto"],
        default=os.getenv("MEMO_SERVER_MODE", "instant"),
        help="Serving mode: instant (Doc-to-LoRA <1s), vllm_proxy (vLLM Multi-LoRA), or auto (hybrid).",
    )
    parser.add_argument(
        "--checkpoint",
        default=os.getenv("D2L_CHECKPOINT_PATH", DEFAULT_D2L_CHECKPOINT),
        help="Path to SakanaAI Doc-to-LoRA pytorch_model.bin checkpoint.",
    )
    parser.add_argument(
        "--vllm-url",
        default=os.getenv("VLLM_BASE_URL", "http://127.0.0.1:8001"),
        help="Upstream vLLM server URL (started with VLLM_ALLOW_RUNTIME_LORA_UPDATING=True).",
    )
    parser.add_argument(
        "--vllm-api-key",
        default=os.getenv("VLLM_API_KEY", ""),
        help="Optional Bearer token for upstream vLLM.",
    )
    parser.add_argument(
        "--allow-mock-fallback",
        action="store_true",
        default=os.getenv("D2L_ALLOW_MOCK_FALLBACK", "false").lower() in ("1", "true", "yes"),
        help="Allow CPU mock witness fallback when GPU checkpoint is absent (for local testing).",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    runtime_app = create_app(
        mode=args.mode,
        checkpoint_path=args.checkpoint,
        vllm_url=args.vllm_url,
        vllm_api_key=args.vllm_api_key,
        allow_mock_fallback=args.allow_mock_fallback,
    )
    uvicorn.run(runtime_app, host=args.host, port=args.port)


if __name__ == "__main__":
    main()
