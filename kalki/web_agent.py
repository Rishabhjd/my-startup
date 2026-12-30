import argparse
import json
import os
from pathlib import Path
from urllib.parse import urlparse

import requests
import trafilatura
from ddgs import DDGS


ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data"
WEB_CORPUS_PATH = DATA_DIR / "web_knowledge.jsonl"
INTERACTIONS_PATH = DATA_DIR / "interactions.jsonl"
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("KALKI_TEACHER_MODEL", "llama3.3")


def fetch_clean_web_context(query, max_results=3):
    snippets = []
    with DDGS() as ddgs:
        results = list(ddgs.text(query, max_results=max_results))

    for result in results:
        url = result.get("href")
        if not url:
            continue
        parsed = urlparse(url)
        if parsed.scheme not in ("http", "https") or not parsed.netloc:
            continue
        downloaded = trafilatura.fetch_url(url)
        clean_text = trafilatura.extract(
            downloaded,
            include_comments=False,
            include_tables=False,
        )
        if clean_text and len(clean_text) > 200:
            snippets.append({"source": url, "text": clean_text[:1500]})
    return snippets


def synthesize_with_ollama(query, snippets):
    context = "\n\n".join(
        f"SOURCE: {snippet['source']}\n{snippet['text']}" for snippet in snippets
    )
    prompt = (
        "Answer the question using only the supplied web sources. "
        "Be concise and factual. Say that the sources are insufficient if they do not support an answer. "
        "Do not copy large passages. End with the source URLs used.\n\n"
        f"QUESTION: {query}\n\nSOURCES:\n{context}"
    )
    try:
        response = requests.post(
            f"{OLLAMA_URL}/api/generate",
            json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
            timeout=120,
        )
        response.raise_for_status()
        answer = response.json().get("response", "").strip()
        return answer or None
    except requests.RequestException:
        return None


def synthesize_extractively(query, snippets):
    if not snippets:
        return None
    return (
        f"I could not verify a fully synthesized answer for: {query}\n\n"
        f"Source excerpt: {snippets[0]['text'][:350]}"
    )


def queue_for_review(query, snippets, answer):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with WEB_CORPUS_PATH.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps({"query": query, "sources": snippets}, ensure_ascii=False) + "\n")

    record = {
        "prompt": query,
        "model_response": "",
        "corrected_response": answer,
        "retrieval_score": 1.0,
        "status": "pending_review",
        "sources": [snippet["source"] for snippet in snippets],
    }
    with INTERACTIONS_PATH.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False) + "\n")


def answer_with_web(query, max_results=3, queue=False):
    snippets = fetch_clean_web_context(query, max_results=max_results)
    if not snippets:
        return {"answer": "I could not find enough reliable web text to answer that question.", "sources": []}

    answer = synthesize_with_ollama(query, snippets) or synthesize_extractively(query, snippets)
    if queue:
        queue_for_review(query, snippets, answer)
    return {
        "answer": answer,
        "sources": [snippet["source"] for snippet in snippets],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("query", nargs="+")
    parser.add_argument("--max-results", type=int, default=3)
    parser.add_argument("--queue", action="store_true", help="Queue the result for human-reviewed SFT")
    args = parser.parse_args()

    query = " ".join(args.query)
    result = answer_with_web(query, max_results=args.max_results, queue=args.queue)
    print(result["answer"])
    if result["sources"]:
        print("\nSources:")
        for source in result["sources"]:
            print(f"- {source}")


if __name__ == "__main__":
    main()
