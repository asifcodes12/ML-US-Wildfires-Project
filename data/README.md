# Local data files

Place the FPA-FOD SQLite dataset at `dataset/FPA_FOD_20170508.sqlite` in the project root (table name `Fires`). The ML configuration and API use this existing `dataset/` path. A CSV dataset can be used by the training loader, but dataset-backed API analytics currently require the SQLite source.

The source dataset is large and is excluded from Git. Obtain it from the “1.88 Million US Wildfires” FPA-FOD distribution and review its license before use.

The API creates `data/prediction_history.sqlite` on first prediction or history request. This local database contains user-created model estimates only; it is not part of the historical wildfire dataset and is excluded from source control.
