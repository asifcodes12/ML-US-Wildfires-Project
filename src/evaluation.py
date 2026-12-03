import numpy as np
from sklearn.metrics import (accuracy_score, average_precision_score, confusion_matrix,
                             f1_score, precision_score, recall_score, roc_auc_score)


class Evaluator:
    """Computes all PDF-required classification metrics."""

    @staticmethod
    def scores(model, X, y):
        if hasattr(model, "predict_proba"):
            s = model.predict_proba(X)[:, 1]
        else:
            s = model.decision_function(X)
        pred = model.predict(X)
        tn, fp, fn, tp = confusion_matrix(y, pred).ravel()
        return {"accuracy": accuracy_score(y, pred), "precision": precision_score(y, pred, zero_division=0),
                "recall": recall_score(y, pred), "f1": f1_score(y, pred),
                "roc_auc": roc_auc_score(y, s), "pr_auc": average_precision_score(y, s),
                "tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)}
