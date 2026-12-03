from sklearn.compose import ColumnTransformer
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from .config import CATEGORICAL


def build_preprocessor(columns) -> ColumnTransformer:
    """Stage 3: imputation, encoding, scaling. Fitted ONLY on training data (no leakage)."""
    cat = [c for c in CATEGORICAL if c in columns]
    num = [c for c in columns if c not in cat]
    return ColumnTransformer([
        ("num", Pipeline([("imp", SimpleImputer(strategy="median")),
                          ("sc", StandardScaler())]), num),
        ("cat", Pipeline([("imp", SimpleImputer(strategy="most_frequent")),
                          ("oh", OneHotEncoder(handle_unknown="ignore", min_frequency=50,
                                               sparse_output=False))]), cat),
    ])
