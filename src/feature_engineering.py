import numpy as np
import pandas as pd

SEASONS = {12: "winter", 1: "winter", 2: "winter", 3: "spring", 4: "spring", 5: "spring",
           6: "summer", 7: "summer", 8: "summer", 9: "autumn", 10: "autumn", 11: "autumn"}


def _owner_group(s: str) -> str:
    s = s.upper()
    if any(k in s for k in ("USFS", "BLM", "NPS", "BIA", "FWS", "BOR", "DOD", "OTHER FEDERAL", "TRIBAL")):
        return "federal_tribal"
    if any(k in s for k in ("STATE", "COUNTY", "MUNICIPAL", "LOCAL")):
        return "state_local"
    if "PRIVATE" in s:
        return "private"
    return "other"


def engineer_features(df: pd.DataFrame) -> pd.DataFrame:
    """Stage 4 - Feature ENGINEERING: cyclic time, seasons, fireworks window, grid cell, etc."""
    df = df.copy()
    df["month_sin"], df["month_cos"] = np.sin(2 * np.pi * df["month"] / 12), np.cos(2 * np.pi * df["month"] / 12)
    df["doy_sin"], df["doy_cos"] = np.sin(2 * np.pi * df["doy"] / 366), np.cos(2 * np.pi * df["doy"] / 366)
    df["season"] = df["month"].map(SEASONS).fillna("unknown")
    df["is_weekend"] = (df["day_of_week"] >= 5).astype(int)
    df["near_july4"] = ((df["doy"] - 185).abs() <= 3).astype(int)      # fireworks window
    df["is_night"] = ((df["hour"] >= 20) | (df["hour"] <= 5)).astype(int)
    df["owner_group"] = df["owner_descr"].map(_owner_group)
    df["grid_cell"] = df["latitude"].round().astype(int).astype(str) + "_" + df["longitude"].round().astype(int).astype(str)
    df["lat_x_lon"] = df["latitude"] * df["longitude"]
    return df


def build_features(df: pd.DataFrame, engineered: bool = True) -> pd.DataFrame:
    """Stateless raw -> model-ready frame. Reused at training AND prediction time."""
    from .feature_extraction import extract_features
    out = extract_features(df)
    return engineer_features(out) if engineered else out
