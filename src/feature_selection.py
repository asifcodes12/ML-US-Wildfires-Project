import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.feature_selection import mutual_info_classif
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score


def rank_features(X: np.ndarray, y, names, seed=42, sample=50_000) -> pd.DataFrame:
    """Stage 5 - Feature SELECTION: 4 techniques compared (corr, MI, RF importance, L1)."""
    rng = np.random.RandomState(seed)
    idx = rng.choice(len(X), min(sample, len(X)), replace=False)
    Xs, ys = X[idx], np.asarray(y)[idx]
    corr = np.abs([np.corrcoef(Xs[:, i], ys)[0, 1] if Xs[:, i].std() > 0 else 0 for i in range(Xs.shape[1])])
    mi = mutual_info_classif(Xs, ys, random_state=seed)
    rf = RandomForestClassifier(200, max_depth=8, n_jobs=-1, class_weight="balanced",
                                random_state=seed).fit(Xs, ys).feature_importances_
    l1 = np.abs(LogisticRegression(penalty="l1", solver="liblinear", C=0.05,
                                   class_weight="balanced").fit(Xs, ys).coef_[0])
    df = pd.DataFrame({"feature": names, "abs_corr": corr, "mutual_info": mi,
                       "rf_importance": rf, "l1_coef": l1})
    for c in ["abs_corr", "mutual_info", "rf_importance", "l1_coef"]:
        df[c + "_rank"] = df[c].rank(ascending=False)
    df["avg_rank"] = df[[c for c in df if c.endswith("_rank")]].mean(axis=1)
    return df.sort_values("avg_rank").reset_index(drop=True)


def compare_subsets(X, y, names, ranking, ks=(10, 20, 40, None), seed=42, sample=50_000):
    """Compare model performance using different feature subsets."""
    rng = np.random.RandomState(seed)
    idx = rng.choice(len(X), min(sample, len(X)), replace=False)
    half = len(idx) // 2
    tr, te = idx[:half], idx[half:]
    out = []
    for k in ks:
        cols = [list(names).index(f) for f in ranking["feature"][:k]] if k else list(range(len(names)))
        m = RandomForestClassifier(150, max_depth=8, n_jobs=-1, class_weight="balanced",
                                   random_state=seed).fit(X[tr][:, cols], np.asarray(y)[tr])
        auc = roc_auc_score(np.asarray(y)[te], m.predict_proba(X[te][:, cols])[:, 1])
        out.append({"n_features": k or len(names), "roc_auc": round(auc, 4)})
    return pd.DataFrame(out)
