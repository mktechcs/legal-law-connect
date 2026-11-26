"""
Legal Law Connect - BERT Fine-Tuning Script
==============================================================
Purpose: Load the tokenized dataset (from preprocess.py) and fine-tune
bert-base-multilingual-cased for 7-category legal case classification.
Saves the trained model + tokenizer so the Django backend can load it
later for the recommendation engine.

HOW TO RUN:
1. Terminal mein (venv activate hona chahiye):
   cd /Users/apple/Downloads/LLC/backend
2. pip install accelerate evaluate --upgrade
3. python train.py

NOTE: Training will take a while on CPU/Mac (no dedicated GPU) since
dataset is small (195 rows) - expect roughly 5-15 minutes depending
on your Mac's chip.
"""

import json
import numpy as np
import torch
torch.backends.mps.is_available = lambda: False
from datasets import load_from_disk
from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    TrainingArguments,
    Trainer,
)
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score

# ---------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------
MODEL_NAME = "bert-base-multilingual-cased"
TOKENIZED_DATA_DIR = "ml/tokenized_dataset"
LABEL_MAP_PATH = "ml/tokenized_dataset/label_map.json"
OUTPUT_MODEL_DIR = "ml/legal_bert_model"       # final trained model saved here
CHECKPOINT_DIR = "ml/checkpoints"              # intermediate checkpoints during training

NUM_EPOCHS = 6
BATCH_SIZE = 8
LEARNING_RATE = 2e-5


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)
    return {
        "accuracy": accuracy_score(labels, preds),
        "f1": f1_score(labels, preds, average="weighted"),
        "precision": precision_score(labels, preds, average="weighted", zero_division=0),
        "recall": recall_score(labels, preds, average="weighted", zero_division=0),
    }


def main():
    print(f"Loading tokenized dataset from: {TOKENIZED_DATA_DIR}")
    dataset = load_from_disk(TOKENIZED_DATA_DIR)

    with open(LABEL_MAP_PATH, "r", encoding="utf-8") as f:
        label_map = json.load(f)
    label2id = label_map["label2id"]
    id2label = {int(k): v for k, v in label_map["id2label"].items()}
    num_labels = len(label2id)

    print(f"Categories ({num_labels}): {list(label2id.keys())}")

    # Set format so Trainer gets PyTorch tensors
    columns = ["input_ids", "attention_mask", "label"]
    dataset.set_format(type="torch", columns=columns)

    print(f"\nLoading base model: {MODEL_NAME}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=num_labels,
        label2id=label2id,
        id2label=id2label,
    )

    training_args = TrainingArguments(
        output_dir=CHECKPOINT_DIR,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE,
        learning_rate=LEARNING_RATE,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        logging_dir="ml/logs",
        logging_steps=10,
        report_to=[],  # disable wandb etc.
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=dataset["train"],
        eval_dataset=dataset["validation"],
        compute_metrics=compute_metrics,
    )

    print("\nStarting training...\n")
    trainer.train()

    print("\nEvaluating on test set...")
    test_results = trainer.evaluate(dataset["test"])
    print("Test results:", test_results)

    print(f"\nSaving final model to: {OUTPUT_MODEL_DIR}")
    trainer.save_model(OUTPUT_MODEL_DIR)
    tokenizer.save_pretrained(OUTPUT_MODEL_DIR)

    with open(f"{OUTPUT_MODEL_DIR}/test_results.json", "w", encoding="utf-8") as f:
        json.dump(test_results, f, indent=2)

    print("\nDone! Model ready for use in the recommendation engine / Django app.")


if __name__ == "__main__":
    main()
