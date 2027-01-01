import argparse
import math
from pathlib import Path

import torch

from model import KalkiTinyTransformer


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("--corpus", type=Path)
    parser.add_argument("--batches", type=int, default=100)
    parser.add_argument("--seed", type=int, default=2027)
    args = parser.parse_args()

    checkpoint = torch.load(
        args.checkpoint, map_location="cpu", weights_only=False
    )
    model = KalkiTinyTransformer(
        len(checkpoint["stoi"]), checkpoint["config"]
    )
    model.load_state_dict(checkpoint["model_state"])
    model.eval()

    if args.corpus:
        text = args.corpus.read_text(encoding="utf-8")
        encoded = torch.tensor(
            [checkpoint["stoi"][character] for character in text],
            dtype=torch.long,
        )
        split = int(len(encoded) * (1 - checkpoint.get("validation_fraction", 0.1)))
        encoded = encoded[split:]
    else:
        raise ValueError("--corpus is required")

    block_size = checkpoint["config"]["block_size"]
    generator = torch.Generator()
    generator.manual_seed(args.seed)
    losses = []
    with torch.no_grad():
        for _ in range(args.batches):
            start = int(
                torch.randint(
                    0, len(encoded) - block_size - 1, (1,), generator=generator
                ).item()
            )
            batch = encoded[start : start + block_size + 1].unsqueeze(0)
            _, loss = model(batch[:, :-1], batch[:, 1:])
            losses.append(loss.item())

    mean_loss = sum(losses) / len(losses)
    print(f"parameters={checkpoint['parameter_count']}")
    print(f"validation_loss={mean_loss:.4f}")
    print(f"validation_perplexity={math.exp(mean_loss):.2f}")


if __name__ == "__main__":
    main()
