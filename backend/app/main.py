from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from thefuzz import fuzz
from app.icd_database import ICD_DATABASE, DRUG_ICD_MAP

app = FastAPI()

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)


class ChatRequest(BaseModel):
    message: str
    language: str = "th"


class SearchRequest(BaseModel):
    query: str
    limit: int = 10


@app.get("/healthz")
async def healthz():
    return {"status": "ok"}


def search_icd(query: str, limit: int = 10) -> list[dict]:
    """Search ICD codes using fuzzy matching on all fields."""
    query_lower = query.lower().strip()
    if not query_lower:
        return []

    scored_results: list[tuple[int, dict]] = []

    for entry in ICD_DATABASE:
        best_score = 0

        if query_lower == entry["code"].lower():
            best_score = 100

        for field in ["nameEn", "nameTh"]:
            val = entry[field].lower()
            if query_lower in val:
                best_score = max(best_score, 95)
            else:
                score = fuzz.token_set_ratio(query_lower, val)
                best_score = max(best_score, score)

        for kw in entry["keywords"]:
            kw_lower = kw.lower()
            if query_lower in kw_lower or kw_lower in query_lower:
                best_score = max(best_score, 93)
            else:
                score = fuzz.ratio(query_lower, kw_lower)
                best_score = max(best_score, score)

        for sym in entry["symptoms"]:
            sym_lower = sym.lower()
            if query_lower in sym_lower or sym_lower in query_lower:
                best_score = max(best_score, 90)
            else:
                score = fuzz.token_set_ratio(query_lower, sym_lower)
                best_score = max(best_score, int(score * 0.85))

        for field in ["description", "descriptionTh"]:
            val = entry[field].lower()
            if query_lower in val:
                best_score = max(best_score, 85)

        for field in ["category", "categoryTh"]:
            val = entry[field].lower()
            if query_lower in val:
                best_score = max(best_score, 80)

        if best_score >= 55:
            scored_results.append((best_score, entry))

    scored_results.sort(key=lambda x: x[0], reverse=True)
    return [entry for _, entry in scored_results[:limit]]


def search_drug(query: str) -> list[dict]:
    """Search for ICD codes based on drug/medication name."""
    query_lower = query.lower().strip()
    results = []

    if query_lower in DRUG_ICD_MAP:
        for code, name_th in DRUG_ICD_MAP[query_lower]:
            for entry in ICD_DATABASE:
                if entry["code"] == code:
                    results.append(entry)
                    break
        return results

    best_match_score = 0
    best_match_key = None
    for drug_name in DRUG_ICD_MAP:
        score = fuzz.ratio(query_lower, drug_name.lower())
        if score > best_match_score and score >= 70:
            best_match_score = score
            best_match_key = drug_name

    if best_match_key:
        for code, name_th in DRUG_ICD_MAP[best_match_key]:
            for entry in ICD_DATABASE:
                if entry["code"] == code:
                    results.append(entry)
                    break

    return results


def detect_query_type(message: str) -> str:
    """Detect if the query is about drugs, symptoms, or general ICD lookup."""
    msg_lower = message.lower()
    drug_keywords = [
        "ยา", "drug", "medication", "medicine", "tablet", "capsule",
        "เม็ด", "แคปซูล", "รับประทาน", "prescribe", "prescription"
    ]
    for kw in drug_keywords:
        if kw in msg_lower:
            return "drug"

    for drug_name in DRUG_ICD_MAP:
        if drug_name.lower() in msg_lower or fuzz.ratio(msg_lower, drug_name.lower()) >= 80:
            return "drug"

    return "general"


def format_results_th(results: list[dict], query: str, query_type: str) -> str:
    """Format search results as a Thai response."""
    if not results:
        return (
            f"ขออภัย ไม่พบรหัส ICD ที่ตรงกับ \"{query}\"\n\n"
            "กรุณาลองค้นหาด้วยคำอื่น เช่น:\n"
            "- ชื่อโรค (เบาหวาน, ความดันสูง)\n"
            "- อาการ (ปวดหัว, ไอ, ไข้)\n"
            "- ชื่อยา (metformin, paracetamol)\n"
            "- รหัส ICD (E11, I10)"
        )

    if query_type == "drug":
        header = f"รหัส ICD ที่เกี่ยวข้องกับยา \"{query}\":\n\n"
    else:
        header = f"ผลการค้นหา \"{query}\":\n\n"

    lines = []
    for i, entry in enumerate(results, 1):
        lines.append(
            f"{i}. [{entry['version']}] {entry['code']} - {entry['nameTh']}\n"
            f"   EN: {entry['nameEn']}\n"
            f"   หมวด: {entry['categoryTh']}\n"
            f"   คำอธิบาย: {entry['descriptionTh']}"
        )

    return header + "\n\n".join(lines)


def format_results_en(results: list[dict], query: str, query_type: str) -> str:
    """Format search results as an English response."""
    if not results:
        return (
            f"Sorry, no ICD codes found for \"{query}\"\n\n"
            "Please try searching with different terms, such as:\n"
            "- Disease name (diabetes, hypertension)\n"
            "- Symptoms (headache, cough, fever)\n"
            "- Drug name (metformin, paracetamol)\n"
            "- ICD code (E11, I10)"
        )

    if query_type == "drug":
        header = f"ICD codes related to medication \"{query}\":\n\n"
    else:
        header = f"Search results for \"{query}\":\n\n"

    lines = []
    for i, entry in enumerate(results, 1):
        lines.append(
            f"{i}. [{entry['version']}] {entry['code']} - {entry['nameEn']}\n"
            f"   TH: {entry['nameTh']}\n"
            f"   Category: {entry['category']}\n"
            f"   Description: {entry['description']}"
        )

    return header + "\n\n".join(lines)


@app.post("/search")
async def search(request: SearchRequest):
    results = search_icd(request.query, request.limit)
    return {
        "query": request.query,
        "results": results,
        "total": len(results),
    }


@app.post("/chat")
async def chat(request: ChatRequest):
    message = request.message.strip()
    language = request.language

    if not message:
        if language == "th":
            return {"response": "กรุณาพิมพ์คำค้นหา เช่น อาการ ชื่อโรค ชื่อยา หรือรหัส ICD", "results": []}
        return {"response": "Please type a search query such as symptoms, disease name, drug name, or ICD code", "results": []}

    query_type = detect_query_type(message)

    if query_type == "drug":
        results = search_drug(message)
        if not results:
            results = search_icd(message, 10)
    else:
        results = search_icd(message, 10)

    if language == "th":
        response_text = format_results_th(results, message, query_type)
    else:
        response_text = format_results_en(results, message, query_type)

    return {
        "response": response_text,
        "results": results,
    }


@app.get("/codes/{code}")
async def get_code(code: str):
    for entry in ICD_DATABASE:
        if entry["code"].lower() == code.lower():
            return entry
    return {"error": "Code not found", "code": code}


@app.get("/stats")
async def stats():
    categories: dict[str, int] = {}
    versions: dict[str, int] = {}
    for entry in ICD_DATABASE:
        cat = entry["category"]
        ver = entry["version"]
        categories[cat] = categories.get(cat, 0) + 1
        versions[ver] = versions.get(ver, 0) + 1
    return {
        "total_codes": len(ICD_DATABASE),
        "total_drugs": len(DRUG_ICD_MAP),
        "categories": categories,
        "versions": versions,
    }
