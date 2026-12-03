import numpy as np
import pandas as pd


def extract_features(df: pd.DataFrame) -> pd.DataFrame:
    """Stage 2 - Feature EXTRACTION: decode raw dates/times into usable numbers."""
    out = pd.DataFrame(index=df.index)
    dt = pd.to_datetime(df["DISCOVERY_DATE"], unit="D", origin="julian", errors="coerce")
    out["month"] = dt.dt.month
    out["day_of_week"] = dt.dt.dayofweek
    out["doy"] = df["DISCOVERY_DOY"].astype(float)
    out["hour"] = (df["DISCOVERY_TIME"] // 100).where(df["DISCOVERY_TIME"].between(0, 2359))
    out["latitude"] = df["LATITUDE"].astype(float)
    out["longitude"] = df["LONGITUDE"].astype(float)
    out["state"] = df["STATE"].astype(str)
    out["owner_descr"] = df["OWNER_DESCR"].astype(str)
    return out
