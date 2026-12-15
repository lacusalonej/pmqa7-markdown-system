# PMQA7 Risk AI — Vector Knowledge Module

This module adds a separate risk-knowledge store to the existing PMQA7 Node.js application.
It does not modify `data/db.json` or the indicator records.

## Data source and worksheet rule
- Source folder: `ภาคผนวก ก แบบวิเคราะห์งาน 1-4` under the PMQA7 project root.
- The normal bulk importer recursively discovers `.xlsx` files and reads only the second worksheet (worksheet index 2, one-based) in each eligible workbook.
- The กตน. workbook is kept in `EXCLUDED_FILES.txt`, so normal preview and bulk import continue to skip it.
- A separate, owner-authorized targeted importer, `risk-ai/ingest_gtn_selected_sheets.py`, reads only these exact normalized worksheet names from `แบบฟอร์ม 2-4 กตน.xlsx`: `กตน.3`, `กตน.3(2ปี)`, and `กตน.3(5ปี)`. Their current one-based worksheet indexes are 3, 7, and 10.
- The targeted importer opens the worksheet XML only for those three matched worksheets, records each real worksheet name/index and Excel row number, and leaves all other worksheets and workbooks untouched.
- Original workbook files are never modified.

## Exclusions
Edit `risk-ai/EXCLUDED_FILES.txt` with one entry per line. Entries can be:
- Exact filename
- Relative path from `C:\PMQA7`
- Absolute path
- Wildcard pattern (for example, `*confidential*.xlsx`)

Lines beginning with `#` are comments. The normal bulk importer checks exclusions before opening an XLSX file; the narrowly scoped กตน. importer only bypasses the filename exclusion for the exact owner-authorized workbook and the three named worksheets above.
Preview lists directory entries and exclusion rules only; it does not open workbook contents.

## Vector storage
- SQLite database: `risk-ai/data/risk_vectors.sqlite3`
- Each record stores source file, worksheet name/index, Excel row number, unit, job, task, outcome, content and a normalized vector.
- Current semantic embedding model: `qwen3-embedding:0.6b` (1,024 dimensions) through Ollama.
- Query embeddings use an instruction prefix; document embeddings use the source text.
- To change the model, set `OLLAMA_EMBED_MODEL` consistently and rebuild all documents. Mixed embedding model versions are rejected by search.
- In the current PMQA7 deployment, `OLLAMA_EMBED_MODEL` defaults to `qwen3-embedding:0.6b` so query vectors match the stored semantic vectors. The legacy lexical vectorizer is retained for an explicitly selected fallback model only; it is signed feature hashing over Thai character n-grams and word tokens, not a neural semantic embedding.
- Re-importing a file replaces that file's prior records only after extraction and embedding have succeeded.

## Local model configuration
For the local Ollama setup used on Pisit:
- `OLLAMA_BASE_URL=http://127.0.0.1:11434`
- `OLLAMA_EMBED_MODEL=qwen3-embedding:0.6b`
- `OLLAMA_CHAT_MODEL=llama3.2:3b`
- `OLLAMA_NO_CLOUD=1`

Ollama Cloud is disabled in its server configuration and the Ollama API binds to loopback only.
Keep the Ollama service running for local semantic search and generation.
The chat model and embedding model may be loaded one at a time due to limited GPU memory.

## AI generation
The local chat model is `llama3.2:3b`. The analysis prompt requires Thai output, source citations, a separation between documented facts and inferred risks, and no likelihood/impact scores unless supported by the evidence.
- Ollama: set `OLLAMA_CHAT_MODEL` and optionally `OLLAMA_BASE_URL`.
- OpenAI-compatible API: alternatively set `OPENAI_API_KEY`, `OPENAI_MODEL`, and optionally `OPENAI_BASE_URL`. This would send evidence to that external provider; it is not used in the local-only configuration.

Set environment variables before restarting the PMQA7 Node server. Without a configured model, the UI still retrieves source evidence but does not claim to generate an AI assessment.

## API endpoints
Authenticated users:
- `GET /api/risk-ai/status`
- `POST /api/risk-ai/search`
- `POST /api/risk-ai/analyze` (returns sources and modelConfigured=false when no model is configured)

Admin only:
- `GET /api/risk-ai/exclusions`
- `PUT /api/risk-ai/exclusions`
- `POST /api/risk-ai/preview`
- `POST /api/risk-ai/import` with `{ "confirmBulk": true }`

## Safety and interpretation
- Excluded files are not opened.
- Bulk import requires an explicit confirmation from an Admin.
- Search results carry file, worksheet and row citations.
- AI output must separate source facts from inferred potential risks. The prompt directs the model not to assign likelihood or impact scores without evidence.
- Risk outputs are analytical suggestions for human review, not official determinations.

## Model notices
The Llama chat model is distributed under the Meta Llama 3.2 Community License and its Acceptable Use Policy. Review and comply with the applicable terms before external distribution or broader deployment. See `NOTICE-LLAMA.txt`.
The embedding model `qwen3-embedding:0.6b` is distributed under Apache License 2.0.
