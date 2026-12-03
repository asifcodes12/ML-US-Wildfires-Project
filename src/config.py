from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / "dataset" / "FPA_FOD_20170508.sqlite"
MODEL_PATH = ROOT / "models" / "wildfire_pipeline.joblib"
REPORT_DIR = ROOT / "reports"
SEED = 42
MAX_ROWS = 300000           # e.g. 300_000 for a quick first run
TARGET = "natural_cause"   # 1 = Lightning (natural), 0 = human-caused

# Only facts known when a fire is DISCOVERED. FIRE_SIZE, CONT_* and
# containment dates are outcomes -> excluded (they would leak information).
RAW_COLUMNS = ["FIRE_YEAR", "DISCOVERY_DATE", "DISCOVERY_DOY", "DISCOVERY_TIME",
               "STAT_CAUSE_DESCR", "LATITUDE", "LONGITUDE", "OWNER_DESCR", "STATE"]
CATEGORICAL = ["state", "owner_descr", "season", "owner_group", "grid_cell"]
