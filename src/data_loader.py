import sqlite3
import pandas as pd
from .config import DATA_PATH, RAW_COLUMNS, MAX_ROWS, SEED


class DataLoader:
    """Single responsibility: read raw data (SQLite or CSV)."""

    def __init__(self, path=DATA_PATH, columns=RAW_COLUMNS, max_rows=MAX_ROWS):
        self.path, self.columns, self.max_rows = path, columns, max_rows

    def load(self) -> pd.DataFrame:
        if not self.path.exists():
            raise FileNotFoundError(f"Dataset not found at {self.path}. See data/README.md")
        if self.path.suffix in (".sqlite", ".db"):
            with sqlite3.connect(self.path) as conn:
                df = pd.read_sql_query(f"SELECT {', '.join(self.columns)} FROM Fires", conn)
        else:
            df = pd.read_csv(self.path, usecols=self.columns, low_memory=False)
        if self.max_rows and len(df) > self.max_rows:
            df = df.sample(self.max_rows, random_state=SEED)
        return df
