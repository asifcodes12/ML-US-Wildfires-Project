"""Model registry (Open/Closed principle): add a new algorithm by adding one ModelSpec."""
from dataclasses import dataclass
from scipy.stats import loguniform
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.svm import SVC
from sklearn.tree import DecisionTreeClassifier
from xgboost import XGBClassifier
from .config import SEED


@dataclass
class ModelSpec:
    name: str
    estimator: object
    param_grid: dict
    max_train_rows: int | None = None   # cap for slow algorithms (SVM / KNN)
    n_iter: int = 4
    notes: str = ""


def get_model_specs(pos_weight: float = 1.0):
    return [
        ModelSpec("Logistic Regression",
                  LogisticRegression(max_iter=300, class_weight="balanced"),
                  {"model__C": loguniform(1e-2, 1e2), "model__penalty": ["l2"],
                   "model__solver": ["lbfgs"]}, n_iter=4),
        ModelSpec("Decision Tree",
                  DecisionTreeClassifier(class_weight="balanced", random_state=SEED),
                  {"model__max_depth": [4, 8, 12], "model__criterion": ["gini", "entropy"],
                   "model__min_samples_split": [2, 20, 100]}, n_iter=4),
        ModelSpec("Random Forest",
                  RandomForestClassifier(class_weight="balanced", n_jobs=-1, random_state=SEED),
                  {"model__n_estimators": [100, 150], "model__max_depth": [8, 12],
                   "model__min_samples_split": [2, 20]}, max_train_rows=150_000, n_iter=3),
        ModelSpec("XGBoost",
                  XGBClassifier(scale_pos_weight=pos_weight, tree_method="hist", n_jobs=-1,
                                eval_metric="logloss", random_state=SEED),
                  {"model__learning_rate": [0.05, 0.1], "model__max_depth": [3, 5],
                   "model__n_estimators": [100, 200]}, max_train_rows=200_000, n_iter=3),
        ModelSpec("Naive Bayes", GaussianNB(),
                  {"model__var_smoothing": [1e-9, 1e-7, 1e-5]}, n_iter=3),
        ModelSpec("KNN",
                  KNeighborsClassifier(n_jobs=-1),
                  {"model__n_neighbors": [5, 15, 31], "model__weights": ["uniform", "distance"],
                   "model__metric": ["euclidean"]}, max_train_rows=15_000, n_iter=3,
                  notes="Capped sample for fast training/prediction"),
        # Optional: uncomment only if time permits
        # ModelSpec("SVM (RBF)",
        #           SVC(class_weight="balanced", random_state=SEED),
        #           {"model__C": [0.1, 1, 10], "model__kernel": ["rbf"],
        #            "model__gamma": ["scale", 0.01]}, max_train_rows=10_000, n_iter=2,
        #           notes="Capped sample for speed"),
    ]