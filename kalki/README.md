# Kalki Tiny Prototype

This is a CPU-only character-level transformer trained **from scratch** on a Kaggle
IMDb review corpus. The expanded checkpoint has about 1.9 million parameters.
It remains a research prototype, not a general LLM.

## Train

```powershell
python kalki/train.py --corpus kalki/data/kaggle-imdb-corpus.txt --steps 300 --embd 160 --layers 6 --heads 4 --validation-fraction 0.1 --seed 2027
```

## Subword tokenizer

The model training and export paths support a reproducible byte-pair-encoding
subword tokenizer. Train or refresh it with:

```powershell
python kalki/tokenizer.py --corpus kalki/data/kaggle-imdb-corpus.txt --output kalki/data/kalki-subword.json --target-vocab-size 1000
```

The tokenizer is integrated into `train.py`; pass `--tokenizer` to select a different
tokenizer file. Browser checkpoints include the tokenizer vocabulary and merge ranks
needed for matching prompt encoding.

The default architecture is intentionally small and reports its exact parameter count
after initialization. The training corpus is `kalki/data/corpus.txt`.

## Generate

```powershell
python kalki/chat.py --prompt "Kalki is" --tokens 80
```

## Limitations

- Character-level tokenizer
- Tiny corpus
- No factual grounding
- No internet access
- No safe general chat behavior
- No persistent learning
- No claim of competitive model quality

## Optional web-search prototype

The standalone web agent uses search and clean source extraction. If Ollama is running,
it uses the configured local teacher model to synthesize a concise answer. Otherwise it
returns a clearly marked extractive fallback.

```powershell
python kalki/web_agent.py "What is backpropagation in neural networks?"
```

To queue a result for later human-reviewed supervised fine-tuning:

```powershell
python kalki/web_agent.py "What is backpropagation in neural networks?" --queue
```

The web agent does not automatically modify or retrain Kalki weights. Training records
remain `pending_review` until a human approves them.

Do not list this checkpoint as a production model or as a replacement for a general
model. It should be marked **Research prototype** and should not be used with sensitive
or confidential data.
