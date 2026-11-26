"""
Legal Law Connect - BERT Preprocessing & Tokenization Script
==============================================================
Purpose: Load the labeled legal case dataset, encode categories into
label IDs, split into train/validation/test sets, and tokenize the
text using bert-base-multilingual-cased. Output is saved to disk so
the next script (train.py) can load it directly for fine-tuning.
 
HOW TO RUN:
1. Open Terminal
2. cd /Users/apple/Downloads/LLC
3. conda deactivate          (IMPORTANT - avoids conda base env conflict)
4. source .venv/bin/activate
5. pip install transformers datasets scikit-learn pandas torch --upgrade
6. python ml/preprocess.py
"""
 
import os
import json
import pandas as pd
from sklearn.model_selection import train_test_split
from transformers import AutoTokenizer
from datasets import Dataset, DatasetDict
 
# ---------------------------------------------------------------
# CONFIG - edit these if your CSV column names are different
# ---------------------------------------------------------------
CSV_PATH = "../legal_dataset.csv"          # dataset is one folder up from backend/
TEXT_COLUMN = "text"                       # column containing the case description
LABEL_COLUMN = "category"                  # column containing the category name
MODEL_NAME = "bert-base-multilingual-cased"
MAX_LENGTH = 256                           # max token length per case
OUTPUT_DIR = "ml/tokenized_dataset"        # where processed data will be saved
TEST_SIZE = 0.15                           # 15% for test
VAL_SIZE = 0.15                            # 15% for validation (from remaining train)
RANDOM_SEED = 42
 
# The 7 fixed categories (order matters - defines label IDs 0-6)
CATEGORIES = [
    "Criminal",
    "Civil",
    "Family",
    "Property",
    "Corporate",
    "Labour",
    "Consumer",
]
 
 
def main():
    print(f"Loading dataset from: {CSV_PATH}")
    df = pd.read_csv(CSV_PATH)
 
    # Basic sanity checks
    if TEXT_COLUMN not in df.columns or LABEL_COLUMN not in df.columns:
        print(f"ERROR: Expected columns '{TEXT_COLUMN}' and '{LABEL_COLUMN}'.")
        print(f"Your CSV columns are: {list(df.columns)}")
        print("Update TEXT_COLUMN / LABEL_COLUMN at the top of this script and re-run.")
        return
 
    df = df.dropna(subset=[TEXT_COLUMN, LABEL_COLUMN]).reset_index(drop=True)
    print(f"Loaded {len(df)} rows after dropping empty rows.")
 
    # Normalize category text to match CATEGORIES casing (CSV may have UPPERCASE values)
    df[LABEL_COLUMN] = df[LABEL_COLUMN].str.strip().str.title()
 
    # Validate categories match expected set
    unique_labels = sorted(df[LABEL_COLUMN].unique().tolist())
    unexpected = [l for l in unique_labels if l not in CATEGORIES]
    if unexpected:
        print(f"WARNING: Found unexpected category values: {unexpected}")
        print(f"Expected categories: {CATEGORIES}")
        print("Fix the CSV or update the CATEGORIES list, then re-run.")
        return
 
    # Build label mappings
    label2id = {label: idx for idx, label in enumerate(CATEGORIES)}
    id2label = {idx: label for label, idx in label2id.items()}
    df["label"] = df[LABEL_COLUMN].map(label2id)
 
    print("\nClass distribution:")
    print(df[LABEL_COLUMN].value_counts())
 
    # ---------------------------------------------------------------
    # Split: train / validation / test (stratified so all categories
    # are represented proportionally in every split)
    # ---------------------------------------------------------------
    train_df, test_df = train_test_split(
        df,
        test_size=TEST_SIZE,
        stratify=df["label"],
        random_state=RANDOM_SEED,
    )
    train_df, val_df = train_test_split(
        train_df,
        test_size=VAL_SIZE / (1 - TEST_SIZE),
        stratify=train_df["label"],
        random_state=RANDOM_SEED,
    )
 
    print(f"\nSplit sizes -> train: {len(train_df)}, val: {len(val_df)}, test: {len(test_df)}")
 
    # ---------------------------------------------------------------
    # Tokenization
    # ---------------------------------------------------------------
    print(f"\nLoading tokenizer: {MODEL_NAME}")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
 
    def tokenize_batch(batch):
        return tokenizer(
            batch[TEXT_COLUMN],
            truncation=True,
            padding="max_length",
            max_length=MAX_LENGTH,
        )
 
    dataset = DatasetDict({
        "train": Dataset.from_pandas(train_df[[TEXT_COLUMN, "label"]].reset_index(drop=True)),
        "validation": Dataset.from_pandas(val_df[[TEXT_COLUMN, "label"]].reset_index(drop=True)),
        "test": Dataset.from_pandas(test_df[[TEXT_COLUMN, "label"]].reset_index(drop=True)),
    })
 
    print("Tokenizing all splits (this may take a moment)...")
    tokenized_dataset = dataset.map(tokenize_batch, batched=True)
 
    # ---------------------------------------------------------------
    # Save everything to disk
    # ---------------------------------------------------------------
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    tokenized_dataset.save_to_disk(OUTPUT_DIR)
 
    with open(os.path.join(OUTPUT_DIR, "label_map.json"), "w", encoding="utf-8") as f:
        json.dump({"label2id": label2id, "id2label": id2label}, f, ensure_ascii=False, indent=2)
 
    print(f"\nDone! Tokenized dataset saved to: {OUTPUT_DIR}")
    print(f"Label map saved to: {OUTPUT_DIR}/label_map.json")
    print("\nNext step: run the fine-tuning script (train.py) which will load this data.")
 
 
if __name__ == "__main__":
    main()
 