import argparse
import json
import re
from collections import Counter
from pathlib import Path


PRETOKEN_PATTERN = re.compile(r"\w+|[^\w\s]+|\s+", re.UNICODE)
SPECIAL_TOKENS = ["[UNK]", "[BOS]", "[EOS]"]


def pretokenize(text):
    return PRETOKEN_PATTERN.findall(text)


def train_bpe(text, target_vocab_size=8000, min_frequency=2):
    chunks = pretokenize(text)
    word_counts = Counter(chunks)
    vocabulary = set(SPECIAL_TOKENS)
    word_symbols = {}

    for word, count in word_counts.items():
        symbols = tuple(word)
        word_symbols[word] = (symbols, count)
        vocabulary.update(symbols)

    merges = []
    while len(vocabulary) < target_vocab_size:
        pair_counts = Counter()
        for symbols, count in word_symbols.values():
            for pair in zip(symbols, symbols[1:]):
                pair_counts[pair] += count
        if not pair_counts:
            break
        pair, frequency = max(
            pair_counts.items(),
            key=lambda item: (item[1], item[0]),
        )
        if frequency < min_frequency:
            break

        left, right = pair
        merged = left + right
        merges.append([left, right])
        vocabulary.add(merged)
        updated = {}
        for word, (symbols, count) in word_symbols.items():
            merged_symbols = []
            index = 0
            while index < len(symbols):
                if (
                    index + 1 < len(symbols)
                    and symbols[index] == left
                    and symbols[index + 1] == right
                ):
                    merged_symbols.append(merged)
                    index += 2
                else:
                    merged_symbols.append(symbols[index])
                    index += 1
            updated[word] = (tuple(merged_symbols), count)
        word_symbols = updated

    vocab = list(SPECIAL_TOKENS) + sorted(
        token for token in vocabulary if token not in SPECIAL_TOKENS
    )
    return {
        "type": "byte-pair-encoding",
        "special_tokens": SPECIAL_TOKENS,
        "vocab": vocab,
        "merges": merges,
        "target_vocab_size": target_vocab_size,
        "corpus_characters": len(text),
    }


def load_tokenizer(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def encode(text, tokenizer):
    vocab = set(tokenizer["vocab"])
    ranks = {tuple(pair): rank for rank, pair in enumerate(tokenizer["merges"])}
    token_ids = []
    unk_id = tokenizer["vocab"].index("[UNK]")

    for word in pretokenize(text):
        symbols = list(word)
        while len(symbols) > 1:
            candidates = [
                (ranks[(symbols[index], symbols[index + 1])], index)
                for index in range(len(symbols) - 1)
                if (symbols[index], symbols[index + 1]) in ranks
            ]
            if not candidates:
                break
            _, index = min(candidates)
            symbols[index : index + 2] = [
                symbols[index] + symbols[index + 1]
            ]
        token_ids.extend(
            tokenizer["vocab"].index(symbol) if symbol in vocab else unk_id
            for symbol in symbols
        )
    return token_ids


def save_tokenizer(tokenizer, path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(tokenizer, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--target-vocab-size", type=int, default=8000)
    parser.add_argument("--min-frequency", type=int, default=2)
    parser.add_argument("--max-corpus-characters", type=int, default=2_000_000)
    args = parser.parse_args()

    text = args.corpus.read_text(encoding="utf-8")[
        : args.max_corpus_characters
    ]
    tokenizer = train_bpe(
        text,
        target_vocab_size=args.target_vocab_size,
        min_frequency=args.min_frequency,
    )
    save_tokenizer(tokenizer, args.output)
    print(
        f"saved={args.output} vocab={len(tokenizer['vocab'])} "
        f"merges={len(tokenizer['merges'])}"
    )


if __name__ == "__main__":
    main()
