# 02_Literature

**Purpose:** The Literature Intelligence System.

## Contents
Papers, summaries, metadata, indexes, research gaps, claims, search history, trends, drafts.

## Scope
Curated literature review metadata, structured paper summaries (`summaries/Pxxxx_summary.md`), verified claims (`claims/claim_database.csv`), research gaps, and searchable CSV indexes. Raw copyright-protected PDFs stay gitignored under `papers/`.

## Searchable Indexes & Relationship Graph
Generated deterministically via `python 17_Automation/literature_indexer.py`:
- `indexes/keyword_index.csv`: 104 indexed keywords mapped to paper IDs
- `indexes/author_index.csv`: 108 indexed authors mapped to paper IDs
- `indexes/venue_index.csv`: 22 publication venues mapped to paper IDs
- `indexes/dataset_index.csv`: 31 datasets mapped to paper IDs
- `indexes/model_index.csv`: 44 model architectures mapped to paper IDs
- `indexes/citation_network.csv`: 118 relationship edges (`cross_reference`, `same_research_group`, `same_dataset`)
