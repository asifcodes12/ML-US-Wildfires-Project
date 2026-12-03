"""End-to-end training. Run:  python -m src.train"""
import json, time
import joblib
import numpy as np
import pandas as pd
from sklearn.model_selection import RandomizedSearchCV, StratifiedKFold, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer
from sklearn.base import clone

from .cleaning import DataCleaner
from .config import MODEL_PATH, REPORT_DIR, SEED, TARGET
from .data_loader import DataLoader
from .evaluation import Evaluator
from .feature_engineering import build_features
from .feature_selection import compare_subsets, rank_features
from .models import get_model_specs
from .preprocessing import build_preprocessor


def stratified_cap(X, y, n):
    if n is None or len(X) <= n:
        return X, y
    Xs, _, ys, _ = train_test_split(X, y, train_size=n, stratify=y, random_state=SEED)
    return Xs, ys


def main():
    REPORT_DIR.mkdir(exist_ok=True)
    cleaner = DataCleaner()
    raw = cleaner.clean(DataLoader().load())
    print("Cleaning log:", cleaner.log)
    y = raw[TARGET]
    raw = raw.drop(columns=[TARGET])

    # 70 / 15 / 15 stratified split BEFORE any fitting
    X_tr, X_tmp, y_tr, y_tmp = train_test_split(raw, y, test_size=0.30, stratify=y, random_state=SEED)
    X_val, X_te, y_val, y_te = train_test_split(X_tmp, y_tmp, test_size=0.50, stratify=y_tmp, random_state=SEED)

    # ---- Stage: feature selection report + subset comparison (train data only)
    F_tr = build_features(X_tr)
    prep_probe = build_preprocessor(list(F_tr.columns)).fit(F_tr)
    Xt = prep_probe.transform(F_tr)
    names = prep_probe.get_feature_names_out()
    ranking = rank_features(Xt, y_tr, names)
    ranking.to_csv(REPORT_DIR / "feature_ranking.csv", index=False)
    compare_subsets(Xt, y_tr, names, ranking).to_csv(REPORT_DIR / "feature_subset_comparison.csv", index=False)

    # ---- Stage: before vs after feature engineering (quick RF)
    from sklearn.ensemble import RandomForestClassifier
    from sklearn.metrics import roc_auc_score
    fe_rows = []
    for label, eng in [("without_engineering", False), ("with_engineering", True)]:
        a, b = build_features(X_tr, eng), build_features(X_val, eng)
        p = build_preprocessor(list(a.columns)).fit(a)
        m = RandomForestClassifier(150, max_depth=10, n_jobs=-1, class_weight="balanced",
                                   random_state=SEED).fit(p.transform(a), y_tr)
        fe_rows.append({"setting": label, "val_roc_auc": roc_auc_score(y_val, m.predict_proba(p.transform(b))[:, 1])})
    pd.DataFrame(fe_rows).to_csv(REPORT_DIR / "feature_engineering_comparison.csv", index=False)

    # ---- Stage: models (baseline -> tuned -> evaluated)
    F_tr, F_val, F_te = build_features(X_tr), build_features(X_val), build_features(X_te)
    pos_weight = float((y_tr == 0).sum() / (y_tr == 1).sum())
    cv = StratifiedKFold(3, shuffle=True, random_state=SEED)
    results, fitted = [], {}

    for spec in get_model_specs(pos_weight):
        t0 = time.time()
        Ftr_s, ytr_s = stratified_cap(F_tr, y_tr, spec.max_train_rows)
        pipe = Pipeline([("prep", build_preprocessor(list(F_tr.columns))), ("model", clone(spec.estimator))])

        base = clone(pipe).fit(Ftr_s, ytr_s)
        base_val = Evaluator.scores(base, F_val, y_val)

        search_X, search_y = stratified_cap(Ftr_s, ytr_s, 50_000 if spec.max_train_rows is None else None)
        search = RandomizedSearchCV(pipe, spec.param_grid, n_iter=spec.n_iter, scoring="average_precision",
                                    cv=cv, n_jobs=1, random_state=SEED, error_score="raise" if False else np.nan)
        search.fit(search_X, search_y)
        best = clone(search.best_estimator_).fit(Ftr_s, ytr_s)
        tuned_val, tuned_te = Evaluator.scores(best, F_val, y_val), Evaluator.scores(best, F_te, y_te)
        train_auc = Evaluator.scores(best, Ftr_s, ytr_s)["roc_auc"]

        results.append({"algorithm": spec.name, "baseline_val_pr_auc": base_val["pr_auc"],
                        "baseline_val_roc_auc": base_val["roc_auc"], "tuned_val_pr_auc": tuned_val["pr_auc"],
                        "tuned_val_roc_auc": tuned_val["roc_auc"], "cv_pr_auc": search.best_score_,
                        "train_roc_auc": train_auc, **{f"test_{k}": v for k, v in tuned_te.items()},
                        "best_params": json.dumps({k.replace("model__", ""): v for k, v in search.best_params_.items()}, default=str),
                        "train_rows": len(Ftr_s), "seconds": round(time.time() - t0, 1), "notes": spec.notes})
        fitted[spec.name] = best
        pd.DataFrame(results).to_csv(REPORT_DIR / "model_comparison.csv", index=False)
        print(f"{spec.name}: val PR-AUC {tuned_val['pr_auc']:.4f} | test ROC-AUC {tuned_te['roc_auc']:.4f}")

    # ---- Final model: best validation PR-AUC among models that give probabilities
    res = pd.DataFrame(results)
    candidates = res[~res["algorithm"].str.startswith("SVM")]
    winner = candidates.sort_values("tuned_val_pr_auc", ascending=False).iloc[0]["algorithm"]
    final = Pipeline([("features", FunctionTransformer(build_features)), ("clf", fitted[winner])])
    joblib.dump(final, MODEL_PATH)
    json.dump({"model": winner, "pos_weight": pos_weight}, open(REPORT_DIR / "final_model.json", "w"))

    # Consistency check: reload and compare predictions
    reloaded = joblib.load(MODEL_PATH)
    sample = X_te.head(200)
    assert np.allclose(final.predict_proba(sample), reloaded.predict_proba(sample))
    print("Final model:", winner, "-> saved to", MODEL_PATH)


if __name__ == "__main__":
    main()
