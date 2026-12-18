#!/usr/bin/env python3
# PMQA7 Risk Knowledge Vector Store
# Standard-library only: ZIP/XML XLSX reader + SQLite vector persistence.
import argparse
import hashlib
import json
import math
import os
import posixpath
import re
import sqlite3
import sys
import time
import zipfile
import urllib.request
import urllib.error
from pathlib import Path
from fnmatch import fnmatch
from xml.etree import ElementTree as ET

BASE_DIR = Path(__file__).resolve().parents[1]
RISK_DIR = BASE_DIR / "risk-ai"
DATA_DIR = RISK_DIR / "data"
DB_PATH = Path(os.environ.get("PMQA_RISK_DB_PATH", str(DATA_DIR / "risk_vectors.sqlite3"))).resolve()
DATA_DIR = DB_PATH.parent
EXCLUSIONS_PATH = Path(os.environ.get("PMQA_RISK_EXCLUSIONS_PATH", str(RISK_DIR / "EXCLUDED_FILES.txt"))).resolve()
SOURCE_ROOT = Path(os.environ.get("PMQA_RISK_SOURCE_ROOT", str(BASE_DIR / "ภาคผนวก ก แบบวิเคราะห์งาน 1-4"))).resolve()
OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://127.0.0.1:11434").rstrip("/")
OLLAMA_EMBED_MODEL = (os.environ.get("OLLAMA_EMBED_MODEL") or "qwen3-embedding:0.6b").strip()
EMBEDDING_MODEL = OLLAMA_EMBED_MODEL or "pmqa-thai-hash-ngram-v1"
VECTOR_DIM = 384
KTN_WORKBOOK_NAME = "แบบฟอร์ม 2-4 กตน.xlsx"
KTN_SHEET_RULES = (
    (3, "กตน. 3"),
    (7, "กตน. 3 (2 ปี)"),
    (10, "กตน. 3 (5 ปี)"),
)
KTN_SHEET_INDEXES = {index for index, _name in KTN_SHEET_RULES}
KTN_SHEET_NAMES = {3: "กตน. 3", 7: "กตน. 3 (2 ปี)", 10: "กตน. 3 (5 ปี)"}

def normalize_sheet_name(value):
    return " ".join(str(value or "").strip().split()).casefold()

def sheet_plan_for_file(file_path):
    if Path(file_path).name.casefold() == KTN_WORKBOOK_NAME.casefold():
        return [
            {"sheetIndex": index, "sheetName": name}
            for index, name in KTN_SHEET_RULES
        ]
    return [{"sheetIndex": 2, "sheetName": "Worksheet ลำดับที่ 2"}]

NS_MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
NS_REL_DOC = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
NS_REL_PKG = "http://schemas.openxmlformats.org/package/2006/relationships"

def output(value):
    print(json.dumps(value, ensure_ascii=False))

def norm_path(value):
    return str(value).replace("\\", "/").strip().lstrip("./").casefold()

def read_exclusions():
    if not EXCLUSIONS_PATH.exists():
        return []
    items = []
    for raw in EXCLUSIONS_PATH.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        items.append(line)
    return items

def is_excluded(path, rel_path, entries):
    abs_norm = norm_path(path)
    rel_norm = norm_path(rel_path)
    name_norm = path.name.casefold()
    for entry in entries:
        rule = norm_path(entry)
        if not rule:
            continue
        if rule in (abs_norm, rel_norm, name_norm):
            return True
        if fnmatch(abs_norm, rule) or fnmatch(rel_norm, rule) or fnmatch(name_norm, rule):
            return True
    return False

def discover_xlsx():
    if not SOURCE_ROOT.exists():
        return []
    found = []
    for current, dirs, files in os.walk(SOURCE_ROOT):
        dirs[:] = sorted(
            d for d in dirs
            if d.casefold() not in {".git", "node_modules", "backups", "risk-ai", "__pycache__"}
            and not d.startswith(".")
        )
        for filename in sorted(files):
            low = filename.casefold()
            if low.endswith(".xlsx") and not filename.startswith("~$"):
                full = Path(current) / filename
                try:
                    rel = full.relative_to(BASE_DIR)
                except ValueError:
                    rel = full
                found.append((full, rel.as_posix()))
    return found

def preview():
    entries = read_exclusions()
    rows = []
    for full, rel in discover_xlsx():
        excluded = is_excluded(full, rel, entries)
        selected_sheets = [] if excluded else sheet_plan_for_file(full)
        rows.append({
            "file": full.name,
            "relativePath": rel,
            "status": "excluded" if excluded else "eligible",
            "willRead": not excluded,
            "selectedSheets": selected_sheets,
            "selectionNote": (
                "อ่านเฉพาะ 3 ชีตที่กำหนดสำหรับ กตน.; ชีตอื่นทั้งหมดไม่ถูกอ่าน"
                if full.name.casefold() == KTN_WORKBOOK_NAME.casefold()
                else "อ่านเฉพาะ Worksheet ลำดับที่ 2"
            )
        })
    return {
        "sourceRoot": str(SOURCE_ROOT),
        "totalFiles": len(rows),
        "eligibleFiles": sum(1 for x in rows if x["status"] == "eligible"),
        "excludedFiles": sum(1 for x in rows if x["status"] == "excluded"),
        "files": rows,
        "exclusions": entries,
        "note": "Preview reads directory entries and exclusion rules only; workbook contents are not opened. For แบบฟอร์ม 2-4 กตน.xlsx, only worksheets 3, 7, and 10 are selected; all other worksheets are ignored."
    }

def _read_text_nodes(parent, tag):
    return "".join((node.text or "") for node in parent.iter(tag))

def load_shared_strings(zf):
    if "xl/sharedStrings.xml" not in zf.namelist():
        return []
    root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
    return [_read_text_nodes(si, f"{{{NS_MAIN}}}t") for si in root.findall(f"{{{NS_MAIN}}}si")]

def resolve_sheet(zf, sheet_index=2):
    workbook = ET.fromstring(zf.read("xl/workbook.xml"))
    sheet_nodes = workbook.find(f"{{{NS_MAIN}}}sheets")
    sheet_count = len(sheet_nodes) if sheet_nodes is not None else 0
    if sheet_index < 1 or sheet_index > sheet_count:
        return None, None, sheet_count
    sheet_node = list(sheet_nodes)[sheet_index - 1]
    sheet_name = sheet_node.attrib.get("name", f"Sheet{sheet_index}")
    rel_id = sheet_node.attrib.get(f"{{{NS_REL_DOC}}}id")
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    target = None
    for rel in rels.findall(f"{{{NS_REL_PKG}}}Relationship"):
        if rel.attrib.get("Id") == rel_id:
            target = rel.attrib.get("Target")
            break
    if not target:
        return sheet_name, None, sheet_count
    if target.startswith("/"):
        sheet_path = target.lstrip("/")
    else:
        sheet_path = posixpath.normpath(posixpath.join("xl", target))
    return sheet_name, sheet_path, sheet_count

def cell_value(cell, shared):
    cell_type = cell.attrib.get("t", "")
    if cell_type == "inlineStr":
        inline = cell.find(f"{{{NS_MAIN}}}is")
        return _read_text_nodes(inline, f"{{{NS_MAIN}}}t") if inline is not None else ""
    value_node = cell.find(f"{{{NS_MAIN}}}v")
    if value_node is None or value_node.text is None:
        return ""
    raw = value_node.text
    if cell_type == "s":
        try:
            return shared[int(raw)]
        except (ValueError, IndexError):
            return ""
    if cell_type == "b":
        return "TRUE" if raw == "1" else "FALSE"
    return raw

def read_sheet_rows(file_path, sheet_index=2):
    with zipfile.ZipFile(file_path, "r") as zf:
        sheet_name, sheet_path, sheet_count = resolve_sheet(zf, sheet_index)
        if sheet_index < 1 or sheet_index > sheet_count or not sheet_path or sheet_path not in zf.namelist():
            return sheet_name, sheet_count, []
        shared = load_shared_strings(zf)
        root = ET.fromstring(zf.read(sheet_path))
        sheet_data = root.find(f"{{{NS_MAIN}}}sheetData")
        rows = []
        if sheet_data is None:
            return sheet_name, sheet_count, rows
        for row_node in sheet_data.findall(f"{{{NS_MAIN}}}row"):
            row_number = int(row_node.attrib.get("r", len(rows) + 1))
            cell_values = []
            seen = set()
            for cell in row_node.findall(f"{{{NS_MAIN}}}c"):
                value = str(cell_value(cell, shared) or "").replace("\r", "").strip()
                if value and value not in seen:
                    seen.add(value)
                    cell_values.append(value)
            if cell_values:
                rows.append({"row": row_number, "values": cell_values})
        return sheet_name, sheet_count, rows

def row_text(values):
    return " | ".join(v for v in values if v.strip())

def make_doc(source_rel, filename, sheet_name, row_number, kind, unit, job, task, outcome, detail, sheet_index=2):
    context = []
    if unit:
        context.append("หน่วยงาน: " + unit)
    if job:
        context.append("หน้าที่งาน (Job): " + job)
    if task:
        context.append("งาน (Task): " + task)
    if outcome:
        context.append("ผลลัพธ์ (Outcome): " + outcome)
    if detail:
        context.append("รายละเอียด: " + detail)
    text = "\n".join(context).strip()
    if not text:
        return None
    key = f"{source_rel}|{sheet_index}|{row_number}|{kind}|{text}"
    doc_id = hashlib.sha256(key.encode("utf-8")).hexdigest()
    return {
        "id": doc_id,
        "source_path": source_rel,
        "source_file": filename,
        "sheet_name": sheet_name or f"Sheet {sheet_index}",
        "sheet_index": sheet_index,
        "row_start": row_number,
        "row_end": row_number,
        "unit": unit,
        "job": job,
        "task": task,
        "outcome": outcome,
        "content_type": kind,
        "content": text,
        "embedding": None if OLLAMA_EMBED_MODEL else vectorize(text),
        "embedding_model": EMBEDDING_MODEL,
        "content_hash": hashlib.sha256(text.encode("utf-8")).hexdigest()
    }

def extract_documents(file_path, source_rel, sheet_index=2):
    sheet_name, sheet_count, rows = read_sheet_rows(file_path, sheet_index)
    if sheet_index < 1 or sheet_index > sheet_count:
        return sheet_name, sheet_count, [], f"Workbook has no worksheet at position {sheet_index}"
    unit = file_path.parent.name.rstrip("_ ")
    job = ""
    task = ""
    outcome = ""
    pending = None
    activity_mode = False
    docs = []
    for item in rows:
        values = item["values"]
        text = row_text(values)
        if not text:
            continue
        low = text.casefold()
        row_number = item["row"]

        if "ชื่อกอง" in low or "ชื่อหน่วยงาน" in low:
            if len(values) > 1:
                unit = values[-1].strip()
            elif len(values) == 1 and ":" in text:
                unit = text.split(":", 1)[1].strip()
            pending = None
            continue

        if "หน้าที่งาน" in low and ("job" in low or "หน้าที่งาน" in low):
            pending = "job"
            task = ""
            outcome = ""
            activity_mode = False
            continue
        if "งาน (task)" in low or low.strip() == "งาน":
            pending = "task"
            outcome = ""
            activity_mode = False
            continue
        if "ผลลัพธ์" in low and ("outcome" in low or "ผลลัพธ์" in low):
            pending = "outcome"
            activity_mode = False
            continue
        if "กระบวนการทำงาน" in low or "process/activity" in low or "process / activity" in low:
            pending = None
            activity_mode = True
            continue

        if pending:
            value = text
            if pending == "job":
                job = value
                kind = "job"
            elif pending == "task":
                task = value
                kind = "task"
            else:
                outcome = value
                kind = "outcome"
            doc = make_doc(source_rel, file_path.name, sheet_name, row_number, kind, unit, job, task, outcome, value, sheet_index)
            if doc:
                docs.append(doc)
            pending = None
            continue

        kind = "activity" if activity_mode else "row"
        doc = make_doc(source_rel, file_path.name, sheet_name, row_number, kind, unit, job, task, outcome, text, sheet_index)
        if doc:
            docs.append(doc)

    if not docs:
        for item in rows:
            text = row_text(item["values"])
            if text:
                doc = make_doc(source_rel, file_path.name, sheet_name, item["row"], "row", unit, "", "", "", text, sheet_index)
                if doc:
                    docs.append(doc)
    return sheet_name, sheet_count, docs, None

def extract_import_documents(file_path, source_rel):
    plan = sheet_plan_for_file(file_path)
    is_ktn = Path(file_path).name.casefold() == KTN_WORKBOOK_NAME.casefold()
    combined_docs = []
    summaries = []
    for selection in plan:
        sheet_index = int(selection["sheetIndex"])
        expected_name = str(selection["sheetName"])
        sheet_name, sheet_count, docs, error = extract_documents(file_path, source_rel, sheet_index)
        if error:
            return summaries, [], error
        if is_ktn and normalize_sheet_name(sheet_name) != normalize_sheet_name(expected_name):
            return summaries, [], (
                f"กตน. worksheet position {sheet_index} changed: expected "
                f"'{expected_name}', found '{sheet_name}'. Import was stopped to protect the sheet scope."
            )
        if is_ktn and not docs:
            return summaries, [], f"กตน. worksheet '{expected_name}' has no extractable rows; import was stopped."
        combined_docs.extend(docs)
        summaries.append({
            "sheetName": sheet_name,
            "sheetIndex": sheet_index,
            "documents": len(docs),
            "sourceRows": len({doc["row_start"] for doc in docs})
        })
    return summaries, combined_docs, None

def vectorize(text):
    # Dense signed feature hashing over word tokens and Thai character n-grams.
    # This is a local lexical vectorizer (not a neural/LLM embedding model).
    normalized = re.sub(r"\s+", " ", str(text).casefold()).strip()
    features = []
    for token in re.findall(r"[a-z0-9_]+|[\u0E00-\u0E7F]+", normalized):
        if len(token) <= 40:
            features.append(("w:" + token, 1.0))
        if re.fullmatch(r"[\u0E00-\u0E7F]+", token):
            for n in (2, 3, 4):
                if len(token) >= n:
                    for i in range(len(token) - n + 1):
                        features.append((f"t{n}:" + token[i:i+n], 0.65 / (n - 1)))
        elif len(token) > 1:
            for n in (2, 3):
                if len(token) >= n:
                    for i in range(len(token) - n + 1):
                        features.append((f"c{n}:" + token[i:i+n], 0.35))
    vector = [0.0] * VECTOR_DIM
    for feature, weight in features:
        digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
        number = int.from_bytes(digest[:4], "little")
        index = number % VECTOR_DIM
        sign = 1.0 if (digest[4] & 1) else -1.0
        vector[index] += sign * weight
    norm = math.sqrt(sum(v * v for v in vector))
    if norm:
        vector = [v / norm for v in vector]
    return vector

def _normalize_embedding(values):
    vector = [float(value) for value in values]
    if not vector:
        raise RuntimeError("Ollama returned an empty embedding vector.")
    norm = math.sqrt(sum(value * value for value in vector))
    if not norm:
        raise RuntimeError("Ollama returned a zero-length embedding vector.")
    return [value / norm for value in vector]

def ollama_embed_texts(texts, batch_size=32):
    if not OLLAMA_EMBED_MODEL:
        return [vectorize(text) for text in texts]

    embeddings = []
    for start in range(0, len(texts), batch_size):
        batch = texts[start:start + batch_size]
        body = json.dumps({
            "model": OLLAMA_EMBED_MODEL,
            "input": batch,
            "truncate": True,
            "keep_alive": "10m"
        }, ensure_ascii=False).encode("utf-8")
        request = urllib.request.Request(
            OLLAMA_BASE_URL + "/api/embed",
            data=body,
            headers={"Content-Type": "application/json"},
            method="POST"
        )
        try:
            with urllib.request.urlopen(request, timeout=240) as response:
                payload = json.loads(response.read().decode("utf-8"))
        except Exception as exc:
            raise RuntimeError(
                "Ollama embedding request failed for model "
                + OLLAMA_EMBED_MODEL + " at " + OLLAMA_BASE_URL
                + ": " + str(exc)
            ) from exc

        batch_vectors = payload.get("embeddings")
        if not isinstance(batch_vectors, list) or len(batch_vectors) != len(batch):
            raise RuntimeError("Ollama returned an unexpected number of embeddings.")
        embeddings.extend(_normalize_embedding(vector) for vector in batch_vectors)

    dimensions = {len(vector) for vector in embeddings}
    if len(dimensions) > 1:
        raise RuntimeError("Ollama returned inconsistent embedding dimensions.")
    return embeddings

def embed_query(query):
    if not OLLAMA_EMBED_MODEL:
        return vectorize(query)
    instruction = (
        "Instruct: Given a query about government operations, work processes, "
        "internal controls, and risks, retrieve relevant evidence passages.\n"
        "Query: " + str(query)
    )
    return ollama_embed_texts([instruction])[0]

def embedding_note():
    if OLLAMA_EMBED_MODEL:
        return (
            "Semantic embeddings generated by local/configured Ollama model "
            + OLLAMA_EMBED_MODEL + " via " + OLLAMA_BASE_URL
            + ". Query and document vectors use the same model."
        )
    return "Local hashed n-gram vectorizer; no remote embedding API is called."

def open_db():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("""
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        source_path TEXT NOT NULL,
        source_file TEXT NOT NULL,
        sheet_name TEXT NOT NULL,
        sheet_index INTEGER NOT NULL,
        row_start INTEGER NOT NULL,
        row_end INTEGER NOT NULL,
        unit TEXT,
        job TEXT,
        task TEXT,
        outcome TEXT,
        content_type TEXT,
        content TEXT NOT NULL,
        embedding TEXT NOT NULL,
        embedding_model TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        ingested_at TEXT NOT NULL
      )
    """)
    conn.execute("CREATE INDEX IF NOT EXISTS idx_docs_source ON documents(source_path)")
    conn.execute("""
      CREATE TABLE IF NOT EXISTS import_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        started_at TEXT NOT NULL,
        finished_at TEXT NOT NULL,
        mode TEXT NOT NULL,
        total_files INTEGER NOT NULL,
        imported_files INTEGER NOT NULL,
        skipped_files INTEGER NOT NULL,
        failed_files INTEGER NOT NULL,
        documents_added INTEGER NOT NULL,
        result_json TEXT NOT NULL
      )
    """)
    conn.commit()
    return conn

def run_ingest(only_path=None):
    entries = read_exclusions()
    found = discover_xlsx()
    selected = []
    skipped = []
    only_norm = norm_path(only_path) if only_path else None
    for full, rel in found:
        if is_excluded(full, rel, entries):
            skipped.append({"file": full.name, "relativePath": rel, "reason": "excluded"})
            continue
        if only_norm and only_norm not in (norm_path(rel), norm_path(full), norm_path(full.name)):
            continue
        selected.append((full, rel))
    started = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    imported = []
    failures = []
    total_docs = 0
    conn = open_db()
    try:
        for full, rel in selected:
            try:
                sheet_summaries, docs, error = extract_import_documents(full, rel)
                if error:
                    skipped.append({"file": full.name, "relativePath": rel, "reason": error})
                    continue
                if OLLAMA_EMBED_MODEL and docs:
                    vectors = ollama_embed_texts([doc["content"] for doc in docs])
                    for doc, vector in zip(docs, vectors):
                        doc["embedding"] = vector
                now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
                with conn:
                    conn.execute("DELETE FROM documents WHERE source_path = ?", (rel,))
                    for doc in docs:
                        conn.execute("""
                          INSERT OR REPLACE INTO documents (
                            id, source_path, source_file, sheet_name, sheet_index,
                            row_start, row_end, unit, job, task, outcome, content_type,
                            content, embedding, embedding_model, content_hash, ingested_at
                          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """, (
                            doc["id"], doc["source_path"], doc["source_file"], doc["sheet_name"],
                            doc["sheet_index"], doc["row_start"], doc["row_end"], doc["unit"],
                            doc["job"], doc["task"], doc["outcome"], doc["content_type"],
                            doc["content"], json.dumps(doc["embedding"], ensure_ascii=False),
                            doc["embedding_model"], doc["content_hash"], now
                        ))
                total_docs += len(docs)
                imported.append({
                    "file": full.name,
                    "relativePath": rel,
                    "sheetName": sheet_summaries[0]["sheetName"] if len(sheet_summaries) == 1 else [x["sheetName"] for x in sheet_summaries],
                    "sheetIndex": sheet_summaries[0]["sheetIndex"] if len(sheet_summaries) == 1 else [x["sheetIndex"] for x in sheet_summaries],
                    "sheets": sheet_summaries,
                    "sourceRows": sum(x["sourceRows"] for x in sheet_summaries),
                    "documents": len(docs)
                })
            except Exception as exc:
                failures.append({"file": full.name, "relativePath": rel, "error": str(exc)})
        finished = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        result = {
            "totalFiles": len(selected) + len([x for x in skipped if x.get("reason") == "excluded"]),
            "importedFiles": len(imported),
            "skippedFiles": len(skipped),
            "failedFiles": len(failures),
            "documentsAdded": total_docs,
            "imported": imported,
            "skipped": skipped,
            "failures": failures
        }
        with conn:
            conn.execute("""
              INSERT INTO import_runs (
                started_at, finished_at, mode, total_files, imported_files,
                skipped_files, failed_files, documents_added, result_json
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                started, finished, "single-file" if only_norm else "bulk",
                result["totalFiles"], result["importedFiles"], result["skippedFiles"],
                result["failedFiles"], result["documentsAdded"],
                json.dumps(result, ensure_ascii=False)
            ))
        return result
    finally:
        conn.close()

def get_status():
    if not DB_PATH.exists():
        return {
            "databaseExists": False, "documentCount": 0, "fileCount": 0,
            "lastImport": None, "embeddingModel": EMBEDDING_MODEL,
            "embeddingNote": embedding_note(), "databaseEmbeddingModels": []
        }
    conn = open_db()
    try:
        doc_count = conn.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
        file_count = conn.execute("SELECT COUNT(DISTINCT source_path) FROM documents").fetchone()[0]
        last = conn.execute("SELECT * FROM import_runs ORDER BY id DESC LIMIT 1").fetchone()
        model_rows = conn.execute("SELECT embedding_model, COUNT(*) AS document_count FROM documents GROUP BY embedding_model").fetchall()
        database_models = [{"model": row["embedding_model"], "documents": row["document_count"]} for row in model_rows]
        return {
            "databaseExists": True,
            "documentCount": doc_count,
            "fileCount": file_count,
            "lastImport": json.loads(last["result_json"]) if last else None,
            "lastImportAt": last["finished_at"] if last else None,
            "embeddingModel": EMBEDDING_MODEL,
            "embeddingNote": embedding_note(),
            "databaseEmbeddingModels": database_models,
            "embeddingModelMatchesDatabase": (not database_models) or (len(database_models) == 1 and database_models[0]["model"] == EMBEDDING_MODEL)
        }
    finally:
        conn.close()

def search(query, top_k=8):
    if not DB_PATH.exists():
        return {"query": query, "results": [], "totalDocuments": 0}
    conn = open_db()
    try:
        rows = conn.execute("SELECT * FROM documents").fetchall()
        # Enforce the KTN workbook sheet allowlist at retrieval time as well as import time.
        # Any legacy or unexpected KTN sheet records are ignored by AI search.
        rows = [
            row for row in rows
            if row["source_file"].casefold() != KTN_WORKBOOK_NAME.casefold()
            or (
                int(row["sheet_index"]) in KTN_SHEET_NAMES
                and normalize_sheet_name(row["sheet_name"]) == normalize_sheet_name(KTN_SHEET_NAMES[int(row["sheet_index"])])
            )
        ]
        database_models = {row["embedding_model"] for row in rows}
        if len(database_models) > 1 or (database_models and EMBEDDING_MODEL not in database_models):
            raise RuntimeError(
                "Stored vectors use a different or mixed embedding model. "
                "Run a full bulk import with the configured embedding model before searching."
            )
        qvec = embed_query(query)
        scored = []
        for row in rows:
            try:
                vec = json.loads(row["embedding"])
            except Exception:
                continue
            if len(qvec) != len(vec):
                raise RuntimeError("Query and document embedding dimensions do not match. Rebuild the Vector DB.")
            dot = sum(a * b for a, b in zip(qvec, vec))
            if dot <= 0:
                continue
            scored.append((dot, row))
        scored.sort(key=lambda x: x[0], reverse=True)
        results = []
        for score, row in scored[:max(1, min(int(top_k), 12))]:
            results.append({
                "id": row["id"][:12],
                "score": round(score, 4),
                "sourceFile": row["source_file"],
                "sourcePath": row["source_path"],
                "sheetName": row["sheet_name"],
                "sheetIndex": row["sheet_index"],
                "rowStart": row["row_start"],
                "rowEnd": row["row_end"],
                "unit": row["unit"],
                "job": row["job"],
                "task": row["task"],
                "outcome": row["outcome"],
                "contentType": row["content_type"],
                "content": row["content"]
            })
        return {"query": query, "results": results, "totalDocuments": len(rows), "embeddingModel": EMBEDDING_MODEL}
    finally:
        conn.close()

def main():
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("preview")
    sub.add_parser("status")
    p_ingest = sub.add_parser("ingest")
    p_ingest.add_argument("--only", default=None, help="Exact relative path, absolute path, or filename to import.")
    p_search = sub.add_parser("search")
    p_search.add_argument("--query", required=True)
    p_search.add_argument("--top-k", type=int, default=8)
    args = parser.parse_args()
    if args.command == "preview":
        output(preview())
    elif args.command == "status":
        output(get_status())
    elif args.command == "ingest":
        output(run_ingest(args.only))
    elif args.command == "search":
        output(search(args.query, args.top_k))

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        output({"error": str(exc), "type": exc.__class__.__name__})
        sys.exit(1)
