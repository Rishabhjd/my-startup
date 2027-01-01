import argparse
import json
import math
import random
from pathlib import Path

import torch

from model import KalkiTinyTransformer
from tokenizer import encode, load_tokenizer


ROOT = Path(__file__).resolve().parent


def load_text(path):
    text = path.read_text(encoding="utf-8")
    if len(text) < 100:
        raise ValueError("Training corpus is too small")
    return text


def evaluate(model, encoded, block_size, batches=100):
    model.eval()
    losses = []
    generator = torch.Generator()
    generator.manual_seed(2027)
    with torch.no_grad():
        for _ in range(batches):
            start = int(
                torch.randint(
                    0,
                    len(encoded) - block_size - 1,
                    (1,),
                    generator=generator,
                ).item()
            )
            batch = encoded[start : start + block_size + 1].unsqueeze(0)
            _, loss = model(batch[:, :-1], batch[:, 1:])
            losses.append(loss.item())
    model.train()
    mean_loss = sum(losses) / len(losses)
    return mean_loss, math.exp(mean_loss)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--corpus", default=str(ROOT / "data" / "corpus.txt"))
    parser.add_argument("--output", default=str(ROOT / "checkpoints" / "kalki_tiny.pt"))
    parser.add_argument("--steps", type=int, default=500)
    parser.add_argument("--learning-rate", type=float, default=3e-3)
    parser.add_argument("--block-size", type=int, default=64)
    parser.add_argument("--embd", type=int, default=160)
    parser.add_argument("--layers", type=int, default=6)
    parser.add_argument("--heads", type=int, default=4)
    parser.add_argument("--seed", type=int, default=2027)
    parser.add_argument("--validation-fraction", type=float, default=0.1)
    parser.add_argument("--eval-batches", type=int, default=100)
    parser.add_argument(
        "--tokenizer",
        default=str(ROOT / "data" / "kalki-subword.json"),
    )
    args = parser.parse_args()

    if not 0 < args.validation_fraction < 1:
        raise ValueError("validation-fraction must be between 0 and 1")

    random.seed(args.seed)
    torch.manual_seed(args.seed)
    text = load_text(Path(args.corpus))
    tokenizer = load_tokenizer(args.tokenizer)
    encoded = torch.tensor(encode(text, tokenizer), dtype=torch.long)
    stoi = {token: index for index, token in enumerate(tokenizer["vocab"])}
    itos = {str(index): token for index, token in enumerate(tokenizer["vocab"])}
    split = int(len(encoded) * (1 - args.validation_fraction))
    train_encoded = encoded[:split]
    validation_encoded = encoded[split:]
    if len(train_encoded) <= args.block_size + 1:
        raise ValueError("Training data is too small for the configured block size")
    if len(validation_encoded) <= args.block_size + 1:
        raise ValueError("Validation data is too small for the configured block size")

    config = {
        "block_size": args.block_size,
        "n_embd": args.embd,
        "n_layer": args.layers,
        "n_head": args.heads,
    }
    model = KalkiTinyTransformer(len(stoi), config)
    parameter_count = sum(parameter.numel() for parameter in model.parameters())
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
        optimizer, T_max=max(args.steps, 1)
    )

    model.train()
    for step in range(args.steps):
        starts = torch.randint(0, len(train_encoded) - args.block_size - 1, (16,))
        batch = torch.stack(
            [
                train_encoded[start : start + args.block_size + 1]
                for start in starts
            ]
        )
        inputs, targets = batch[:, :-1], batch[:, 1:]
        logits, loss = model(inputs, targets)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        scheduler.step()
        if step % 50 == 0 or step + 1 == args.steps:
            validation_loss, validation_perplexity = evaluate(
                model,
                validation_encoded,
                args.block_size,
                args.eval_batches,
            )
            print(
                f"step={step + 1} train_loss={loss.item():.4f} "
                f"validation_loss={validation_loss:.4f} "
                f"validation_perplexity={validation_perplexity:.2f} "
                f"parameters={parameter_count}"
            )

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {
            "model_state": model.state_dict(),
            "stoi": stoi,
            "itos": itos,
            "config": config,
            "parameter_count": parameter_count,
            "corpus": str(Path(args.corpus).resolve()),
            "validation_fraction": args.validation_fraction,
            "seed": args.seed,
            "tokenizer": tokenizer,
        },
        output,
    )
    print(f"saved={output}")


if __name__ == "__main__":
    main()
