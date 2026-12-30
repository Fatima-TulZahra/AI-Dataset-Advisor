# ML (offline meta-learning)

Meta-model that recommends which algorithms suit a dataset. Runs in Google Colab on CPU.

Versions
- v1: 246 classification + 89 regression datasets, each sampled to at most 5,000 rows.
- v2: 334 + 152 datasets (more datasets added from OpenML), 5,000-row cap.
- v3: same datasets; datasets with more than 5,000 rows re-run with up to 20,000 rows. Used by the website.

Pipeline (notebooks in notebooks/)
01 build dataset list -> 02 download and check -> 03a/03b run experiments (5-fold cross-validation) ->
04 train meta-model and evaluate on held-out datasets -> 05 external check.

Files
- results/: scores of every algorithm on every dataset (the meta-table), plus failed datasets.
- archive_v1/, archive_v2/: earlier models and results.
- datasets_list.csv: selected datasets (split = train or heldout). datasets_candidates_all.csv: all candidates found.
- experiments.py in this folder is used by the backend; the Colab notebooks use their own copy of the same experiment code.