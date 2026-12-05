"""
Trains the baseline complaint-category classifier on the SYNTHETIC demo
dataset and evaluates it on a held-out test split. Writes:
  - app/ml/model.joblib            (the trained sklearn pipeline)
  - app/ml/evaluation_report.json  (real accuracy/F1 on the test split — not invented)

Run:  python -m app.ml.train_classifier
This baseline is intentionally simple and explainable (TF-IDF + Logistic
Regression) rather than a black box, consistent with "document
training/evaluation" and "do not claim trained accuracy without evaluation".
"""
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

HERE = Path(__file__).parent
DATA_PATH = HERE / "data" / "synthetic_complaints.csv"
MODEL_PATH = HERE / "model.joblib"
REPORT_PATH = HERE / "evaluation_report.json"


def main():
    if not DATA_PATH.exists():
        raise SystemExit(
            f"{DATA_PATH} not found. Run `python -m app.ml.generate_synthetic_data` first."
        )
    df = pd.read_csv(DATA_PATH)
    X_train, X_test, y_train, y_test = train_test_split(
        df["text"], df["category"], test_size=0.25, random_state=42, stratify=df["category"]
    )

    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=1, max_features=5000)),
        ("clf", LogisticRegression(max_iter=1000)),
    ])
    pipeline.fit(X_train, y_train)

    y_pred = pipeline.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    macro_f1 = f1_score(y_test, y_pred, average="macro")
    report = classification_report(y_test, y_pred, output_dict=True)

    joblib.dump(pipeline, MODEL_PATH)

    evaluation = {
        "dataset": "SYNTHETIC demo data (app/ml/data/synthetic_complaints.csv) — not real citizen complaints",
        "train_size": len(X_train),
        "test_size": len(X_test),
        "accuracy": round(float(accuracy), 4),
        "macro_f1": round(float(macro_f1), 4),
        "per_class_report": report,
        "known_limitations": [
            "Trained only on templated synthetic English sentences; real-world "
            "citizen phrasing, Hindi text, and typos will reduce accuracy.",
            "No cross-validation; single train/test split only.",
            "Class balance is artificial (equal synthetic examples per category).",
        ],
    }
    REPORT_PATH.write_text(json.dumps(evaluation, indent=2), encoding="utf-8")

    print(f"Accuracy: {accuracy:.4f}  Macro-F1: {macro_f1:.4f}")
    print(f"Model saved to {MODEL_PATH}")
    print(f"Evaluation report saved to {REPORT_PATH}")


if __name__ == "__main__":
    main()
