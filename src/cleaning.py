import pandas as pd
from .config import TARGET


class DataCleaner:
    """Stage 1: duplicates, invalid rows, target creation."""

    def __init__(self):
        self.log = {}

    def clean(self, df: pd.DataFrame) -> pd.DataFrame:
        n0 = len(df)
        df = df.drop_duplicates()
        self.log["duplicates_removed"] = n0 - len(df)

        n1 = len(df)
        df = df[~df["STAT_CAUSE_DESCR"].isin(["Missing/Undefined", "Miscellaneous"])].copy()
        self.log["unknown_cause_removed"] = n1 - len(df)

        # Natural = Lightning (1); everything else is human-related (0)
        df[TARGET] = (df["STAT_CAUSE_DESCR"] == "Lightning").astype(int)
        df = df.drop(columns=["STAT_CAUSE_DESCR"])

        # Valid US coordinates (incl. Alaska, Hawaii, Puerto Rico)
        before = len(df)
        df = df[df["LATITUDE"].between(15, 72) & df["LONGITUDE"].between(-180, -60)]
        self.log["bad_coordinates_removed"] = before - len(df)

        df["DISCOVERY_TIME"] = pd.to_numeric(df["DISCOVERY_TIME"], errors="coerce")
        df["OWNER_DESCR"] = df["OWNER_DESCR"].fillna("UNKNOWN").astype(str).str.strip()
        self.log["rows_final"] = len(df)
        self.log["natural_share"] = round(float(df[TARGET].mean()), 4)
        return df.reset_index(drop=True)
