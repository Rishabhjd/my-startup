import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
RAG_INDEX = ROOT.parent / "public" / "kalki-rag-index.json"


def simple_answer(prompt):
    normalized = prompt.strip().lower()
    answers = {
        "what is your name": (
            "I’m Kalki, a 1.9-million-parameter character-level research prototype trained on a Kaggle IMDb review corpus."
        ),
        "who are you": (
            "I’m Kalki, a 1.9-million-parameter character-level research prototype trained on a Kaggle IMDb review corpus."
        ),
        "what is ai": (
            "Artificial intelligence (AI) is the field of building computer systems "
            "that perform tasks associated with human intelligence, such as understanding "
            "language, recognizing images, reasoning, and making predictions."
        ),
        "what is artificial intelligence": (
            "Artificial intelligence (AI) is the field of building computer systems "
            "that perform tasks associated with human intelligence, such as understanding "
            "language, recognizing images, reasoning, and making predictions."
        ),
        "what is a language model": (
            "A language model predicts text by learning patterns in language data."
        ),
        "what is an llm": (
            "An LLM, or large language model, is a language model with many parameters "
            "trained to generate and understand text."
        ),
        "what is natural language processing": (
            "Natural language processing (NLP) is the field concerned with enabling "
            "computers to understand, generate, and analyze human language."
        ),
        "what is nlp": (
            "Natural language processing (NLP) is the field concerned with enabling "
            "computers to understand, generate, and analyze human language."
        ),
        "what is a transformer": (
            "A transformer is a neural network architecture that uses self-attention "
            "to relate different parts of a sequence."
        ),
        "what is attention": (
            "Attention is a mechanism that assigns weights to parts of an input so a "
            "model can focus on the most relevant information."
        ),
        "what is tokenization": (
            "Tokenization is the process of splitting text into smaller units, such as "
            "words, subwords, or characters."
        ),
        "what is stemming": (
            "Stemming removes word endings to reduce inflected words to a shorter base form."
        ),
        "what is parsing": "Parsing analyzes the grammatical structure of a sentence.",
        "what is machine translation": (
            "Machine translation is the automatic translation of text or speech from "
            "one language to another."
        ),
        "what is sentiment analysis": (
            "Sentiment analysis identifies the emotional tone or opinion expressed in text."
        ),
        "what is a corpus": (
            "A corpus is a collection of language samples used for linguistic analysis "
            "or model training."
        ),
        "what is a grammar": (
            "A grammar is a set of rules that describes which combinations of words or "
            "symbols are valid in a language."
        ),
        "what is an n-gram": (
            "An n-gram is a sequence of n consecutive items, usually words or characters, "
            "from text."
        ),
        "what is speech and language processing": (
            "Speech and Language Processing is the title of the Stanford NLP textbook "
            "by Daniel Jurafsky and James H. Martin."
        ),
        "who wrote speech and language processing": (
            "Speech and Language Processing was written by Daniel Jurafsky and James H. Martin."
        ),
        "what is the edition of the book": "The supplied draft is the third edition.",
        "what is 2+2": "2 + 2 = 4.",
    }
    normalized = re.sub(r"\s+", " ", normalized).strip("?!.")
    return answers.get(normalized)


def retrieve_textbook(prompt, limit=3):
    if not RAG_INDEX.exists():
        return []

    terms = {
        term
        for term in re.findall(r"[a-z0-9]+", prompt.lower())
        if len(term) > 2
    }
    if not terms:
        return []

    pages = json.loads(RAG_INDEX.read_text(encoding="utf-8"))
    scored = []
    for page in pages:
        text = page.get("text", "")
        words = set(re.findall(r"[a-z0-9]+", text.lower()))
        score = sum(1 for term in terms if term in words)
        if score:
            scored.append((score, page))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [page for _, page in scored[:limit]]


def guarded_answer(prompt):
    answer = simple_answer(prompt)
    if answer:
        return answer

    normalized = prompt.strip().lower()
    if re.search(
        r"\b(stanford|textbook|speech and language processing|jurafsky|"
        r"chapter|tokenization|attention|transformer|stemming|parsing|"
        r"corpus|n-gram)\b",
        normalized,
    ):
        passages = retrieve_textbook(prompt)
        if passages:
            excerpts = "\n\n".join(
                f"Page {page['page']}: {page['text'][:900]}"
                for page in passages
            )
            return (
                "I found relevant passages in the supplied Stanford NLP textbook:\n\n"
                f"{excerpts}"
            )

    return (
        "I cannot reliably answer that question with the current Kalki Tiny prototype. "
        "It is a 1.9-million-parameter character-level research model and can emit "
        "unsupported or nonsensical text. Use a verified, larger checkpoint or a "
        "source-grounded retrieval system."
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--prompt", default="Kalki is")
    args = parser.parse_args()

    if not args.prompt:
        raise ValueError("Prompt cannot be empty")

    print(guarded_answer(args.prompt))


if __name__ == "__main__":
    main()
