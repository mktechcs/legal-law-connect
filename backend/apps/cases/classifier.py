"""
Legal Law Connect - BERT Classifier Module
==========================================
Loads the fine-tuned bert-base-multilingual-cased model (backend/ml/legal_bert_model)
and classifies a legal case description into one of the 7 categories.

Design notes:
- torch/transformers are imported lazily, so `manage.py migrate/check` stay fast.
- The model is loaded once (thread-safe) and cached in memory.
- Output always carries a confidence score and a disclaimer (AI suggestion only).
"""

import logging
import threading
from pathlib import Path

logger = logging.getLogger(__name__)

# backend/ml/legal_bert_model
MODEL_DIR = Path(__file__).resolve().parents[2] / "ml" / "legal_bert_model"
MAX_LENGTH = 256
LOW_CONFIDENCE_THRESHOLD = 0.50  # below this, a human should confirm the category
TOP_K = 3
VALID_LABELS = {
    "CRIMINAL", "CIVIL", "FAMILY", "PROPERTY", "CORPORATE", "LABOUR", "CONSUMER",
}
DISCLAIMER = (
    "This is an AI suggestion, not legal advice. "
    "A qualified lawyer should confirm the final category."
)


class ClassifierUnavailable(RuntimeError):
    """Raised when the model files are missing or invalid."""


_lock = threading.Lock()
_bundle = None  # (model, tokenizer, labels)


def _load():
    """Load model + tokenizer once. The lock prevents double loading when two
    requests arrive at the same time."""
    global _bundle
    if _bundle is not None:
        return _bundle

    with _lock:
        if _bundle is None:
            has_weights = (MODEL_DIR / "model.safetensors").exists() or (
                MODEL_DIR / "pytorch_model.bin"
            ).exists()
            if not (MODEL_DIR / "config.json").exists() or not has_weights:
                raise ClassifierUnavailable(f"Model files not found in {MODEL_DIR}")

            from transformers import AutoModelForSequenceClassification, AutoTokenizer

            tokenizer = AutoTokenizer.from_pretrained(str(MODEL_DIR))
            model = AutoModelForSequenceClassification.from_pretrained(str(MODEL_DIR))
            model.eval()

            labels = {int(i): str(name).upper() for i, name in model.config.id2label.items()}
            unknown = set(labels.values()) - VALID_LABELS
            if unknown:
                raise ClassifierUnavailable(
                    f"Unexpected labels in model config: {sorted(unknown)}"
                )

            _bundle = (model, tokenizer, labels)
            logger.info("Classifier loaded from %s", MODEL_DIR)
    return _bundle


def warm_up():
    """Preload the model (called in a background thread at dev-server start)."""
    try:
        classify_case_text("Warm up request for the legal case classifier.")
    except Exception:
        logger.exception("Classifier warm-up failed")


def classify_case_text(text: str) -> dict:
    """
    Classify a legal case description.

    Returns:
        {
          "category": "PROPERTY",
          "confidence": 0.87,            # 0..1
          "confidence_percent": 87.0,
          "low_confidence": False,
          "top_predictions": [{"category": "PROPERTY", "confidence": 0.87}, ...],
          "scores": {"CRIMINAL": 0.01, ...},
          "disclaimer": "..."
        }
    """
    import torch

    text = (text or "").strip()
    if not text:
        raise ValueError("Case text cannot be empty.")

    model, tokenizer, labels = _load()

    # Single sample: no padding needed (attention mask makes results identical).
    inputs = tokenizer(text, truncation=True, max_length=MAX_LENGTH, return_tensors="pt")

    with torch.inference_mode():
        probs = torch.softmax(model(**inputs).logits, dim=-1)[0]

    ranked = torch.argsort(probs, descending=True).tolist()
    best = ranked[0]
    confidence = round(float(probs[best]), 4)

    return {
        "category": labels[best],
        "confidence": confidence,
        "confidence_percent": round(confidence * 100, 2),
        "low_confidence": confidence < LOW_CONFIDENCE_THRESHOLD,
        "top_predictions": [
            {"category": labels[i], "confidence": round(float(probs[i]), 4)}
            for i in ranked[:TOP_K]
        ],
        "scores": {labels[i]: round(float(probs[i]), 4) for i in range(len(probs))},
        "disclaimer": DISCLAIMER,
    }