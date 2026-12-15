#!/usr/bin/env python3
# Targeted importer for exactly three named worksheets in the กตน workbook.
# Does not modify the source workbook or the existing bulk-import rules.
import argparse
import hashlib
import json
import re
import sys
import time
import zipfile
import posixpath
import xml.etree.ElementTree as ET
from pathlib import Path

import risk_vector_db as base

TARGET_FILE_NAME = "แบบฟอร์ม 2-4 กตน.xlsx"
TARGET_SHEETS = {
    "กตน.3": "กตน.3",
    "กตน.3(2ปี)": "กตน.3(2ปี)",
    "กตน.3(5ปี)": "กตน.3(5ปี)",
}

def norm_sheet_name(value):
    return re.sub(r"\s+", "", str(value or "")).casefold()

def list_workbook_sheets(zf):
    workbook = ET.fromstring(zf.read("xl/workbook.xml"))
    nodes = workbook.find(f"{{{base.NS_MAIN}}}sheets")
    if nodes is None:
        return []
    rels = ET.fromstring(zf.read("xl/_rels/workbook.xml.rels"))
    rel_map = {
        rel.attrib.get("Id"): rel.attrib.get("Target")
        for rel in rels.findall(f"{{{base.NS_REL_PKG}}}Relationship")
    }
    results = []
    for ordinal, node in enumerate(list(nodes), start=1):
        name = node.attrib.get("name", f"Sheet{ordinal}")
        target = rel_map.get(node.attrib.get(f"{{{base.NS_REL_DOC}}}id"))
        if not target:
            raise RuntimeError(f"ไม่พบ worksheet relationship สำหรับ {name}")
        if target.startswith("/"):
            sheet_path = target.lstrip("/")
        else:
            sheet_path = posixpath.normpath(posixpath.join("xl", target))
        results.append({
            "sheet_index": ordinal,
            "sheet_name": name,
            "sheet_path": sheet_path,
        })
    return results

def read_selected_rows(zf, sheet_path, shared):
    if sheet_path not in zf.namelist():
        raise RuntimeError(f"ไม่พบ XML ของ worksheet: {sheet_path}")
    root = ET.fromstring(zf.read(sheet_path))
    sheet_data = root.find(f"{{{base.NS_MAIN}}}sheetData")
    rows = []
    if sheet_data is None:
        return rows
    for row_node in sheet_data.findall(f"{{{base.NS_MAIN}}}row"):
        row_number = int(row_node.attrib.get("r", len(rows) + 1))
        values = []
        # Keep repeated cell values and original cell order; do not deduplicate.
        for cell in row_node.findall(f"{{{base.NS_MAIN}}}c"):
            value = str(base.cell_value(cell, shared) or "").replace("\r", "").strip()
            if value:
                values.append(value)
        if values:
            rows.append({"row": row_number, "values": values})
    return rows

def make_sheet_doc(source_rel, filename, sheet_name, sheet_index, row_number,
                   kind, unit, job, task, outcome, detail):
    doc = base.make_doc(
        source_rel, filename, sheet_name, row_number, kind,
        unit, job, task, outcome, detail
    )
    if not doc:
        return None
    doc["sheet_index"] = sheet_index
    identity = f"{source_rel}|{sheet_index}|{row_number}|{kind}|{doc['content']}"
    doc["id"] = hashlib.sha256(identity.encode("utf-8")).hexdigest()
    # Embedding is generated after every selected sheet has been extracted.
    doc["embedding"] = None
    doc["embedding_model"] = base.EMBEDDING_MODEL
    return doc

def extract_sheet_docs(file_path, source_rel, sheet):
    with zipfile.ZipFile(file_path, "r") as zf:
        shared = base.load_shared_strings(zf)
        rows = read_selected_rows(zf, sheet["sheet_path"], shared)

    unit = file_path.parent.name.rstrip("_ ")
    job = ""
    task = ""
    outcome = ""
    pending = None
    activity_mode = False
    docs = []

    for item in rows:
        values = item["values"]
        text = base.row_text(values)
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
            doc = make_sheet_doc(
                source_rel, file_path.name, sheet["sheet_name"], sheet["sheet_index"],
                row_number, kind, unit, job, task, outcome, value
            )
            if doc:
                docs.append(doc)
            pending = None
            continue

        kind = "activity" if activity_mode else "row"
        doc = make_sheet_doc(
            source_rel, file_path.name, sheet["sheet_name"], sheet["sheet_index"],
            row_number, kind, unit, job, task, outcome, text
        )
        if doc:
            docs.append(doc)

    if not docs:
        for item in rows:
            text = base.row_text(item["values"])
            if text:
                doc = make_sheet_doc(
                    source_rel, file_path.name, sheet["sheet_name"], sheet["sheet_index"],
                    item["row"], "row", unit, "", "", "", text
                )
                if doc:
                    docs.append(doc)
    return docs, len(rows)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", required=True)
    parser.add_argument("--embed-model", required=True)
    args = parser.parse_args()

    file_path = Path(args.file).resolve()
    if not file_path.is_file() or file_path.name != TARGET_FILE_NAME:
        raise RuntimeError("ไฟล์เป้าหมายไม่ตรงกับแบบฟอร์ม 2-4 กตน.xlsx")
    try:
        source_rel = file_path.relative_to(base.BASE_DIR).as_posix()
    except ValueError:
        raise RuntimeError("ไฟล์เป้าหมายอยู่นอกโฟลเดอร์ C:\\PMQA7")

    base.OLLAMA_EMBED_MODEL = args.embed_model.strip()
    base.EMBEDDING_MODEL = base.OLLAMA_EMBED_MODEL
    if not base.OLLAMA_EMBED_MODEL:
        raise RuntimeError("ต้องระบุ embedding model ที่ใช้กับฐานข้อมูลเดิม")

    with zipfile.ZipFile(file_path, "r") as zf:
        workbook_sheets = list_workbook_sheets(zf)

    by_name = {}
    for sheet in workbook_sheets:
        normalized = norm_sheet_name(sheet["sheet_name"])
        if normalized in TARGET_SHEETS:
            if normalized in by_name:
                raise RuntimeError(f"พบชื่อชีตซ้ำหลัง normalize: {sheet['sheet_name']}")
            by_name[normalized] = sheet

    missing = [name for name in TARGET_SHEETS if name not in by_name]
    if missing:
        raise RuntimeError("ไม่พบชีตเป้าหมายครบทั้งสามชีต: " + ", ".join(missing))

    selected_sheets = [by_name[name] for name in TARGET_SHEETS]
    all_docs = []
    sheet_report = []
    for sheet in selected_sheets:
        docs, nonempty_rows = extract_sheet_docs(file_path, source_rel, sheet)
        all_docs.extend(docs)
        sheet_report.append({
            "sheetName": sheet["sheet_name"],
            "sheetIndex": sheet["sheet_index"],
            "nonEmptyRows": nonempty_rows,
            "documents": len(docs),
        })

    if not all_docs:
        raise RuntimeError("ทั้งสามชีตไม่มีข้อมูลที่สามารถแปลงเป็นเอกสารได้")

    vectors = base.ollama_embed_texts([doc["content"] for doc in all_docs], batch_size=16)
    if len(vectors) != len(all_docs):
        raise RuntimeError("จำนวนเวกเตอร์ไม่ตรงกับจำนวนเอกสาร")
    dimensions = {len(vector) for vector in vectors}
    if len(dimensions) != 1:
        raise RuntimeError("เวกเตอร์มีจำนวนมิติไม่สม่ำเสมอ")
    vector_dim = next(iter(dimensions))
    for doc, vector in zip(all_docs, vectors):
        doc["embedding"] = vector

    conn = base.open_db()
    try:
        sheet_indices = [sheet["sheet_index"] for sheet in selected_sheets]
        placeholders = ",".join("?" for _ in sheet_indices)
        now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        with conn:
            # Replace only these three worksheet slices for this exact source file.
            conn.execute(
                f"DELETE FROM documents WHERE source_path = ? AND sheet_index IN ({placeholders})",
                [source_rel, *sheet_indices]
            )
            for doc in all_docs:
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

            result = {
                "mode": "selected-sheets",
                "sourceFile": file_path.name,
                "sourcePath": source_rel,
                "importedFiles": 1,
                "failedFiles": 0,
                "sheets": sheet_report,
                "documentsAdded": len(all_docs),
                "embeddingModel": base.EMBEDDING_MODEL,
                "embeddingDimensions": vector_dim,
            }
            conn.execute("""
                INSERT INTO import_runs (
                  started_at, finished_at, mode, total_files, imported_files,
                  skipped_files, failed_files, documents_added, result_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                now, now, "selected-sheets", 1, 1, 0, 0, len(all_docs),
                json.dumps(result, ensure_ascii=False)
            ))

        verification = []
        for sheet in selected_sheets:
            row = conn.execute("""
                SELECT COUNT(*) AS n, MIN(row_start) AS min_row, MAX(row_end) AS max_row,
                       COUNT(DISTINCT embedding_model) AS model_count
                FROM documents
                WHERE source_path = ? AND sheet_index = ? AND sheet_name = ?
            """, (source_rel, sheet["sheet_index"], sheet["sheet_name"])).fetchone()
            verification.append({
                "sheetName": sheet["sheet_name"],
                "sheetIndex": sheet["sheet_index"],
                "documents": row["n"],
                "minSourceRow": row["min_row"],
                "maxSourceRow": row["max_row"],
                "embeddingModelCount": row["model_count"],
            })

        other_rows = conn.execute("""
            SELECT COUNT(*) FROM documents
            WHERE source_path = ? AND sheet_index NOT IN (""" + placeholders + ")",
            [source_rel, *sheet_indices]
        ).fetchone()[0]

        result["verification"] = verification
        result["vectorDimensions"] = sorted(dimensions)
        result["otherSheetDocumentsAlreadyInDb"] = other_rows
        result["sqliteIntegrity"] = conn.execute("PRAGMA integrity_check").fetchone()[0]
        print(json.dumps(result, ensure_ascii=False))
    finally:
        conn.close()

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(json.dumps({"error": str(exc), "type": exc.__class__.__name__}, ensure_ascii=False))
        sys.exit(1)
