import argparse
import json
from pathlib import Path

import torch

from model import KalkiTinyTransformer


ROOT = Path(__file__).resolve().parent


def load_text(path):
    text = path.read_text(encoding="utf-8")
    if len(text) < 100:
        raise ValueError("Training corpus is too small")
    return text


def build_vocab(text):
    characters = sorted(set(text))
    stoi = {character: index for index, character in enumerate(characters)}
    itos = {index: character for index, character in enumerate(characters)}
    return stoi, itos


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
    args = parser.parse_args()

    text = load_text(Path(args.corpus))
    stoi, itos = build_vocab(text)
    encoded = torch.tensor([stoi[character] for character in text], dtype=torch.long)

    config = {
        "block_size": args.block_size,
        "n_embd": args.embd,
        "n_layer": args.layers,
        "n_head": args.heads,
    }
    model = KalkiTinyTransformer(len(stoi), config)
    parameter_count = sum(parameter.numel() for parameter in model.parameters())
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)

    model.train()
    for step in range(args.steps):
        starts = torch.randint(0, len(encoded) - args.block_size - 1, (16,))
        batch = torch.stack([encoded[start : start + args.block_size + 1] for start in starts])
        inputs, targets = batch[:, :-1], batch[:, 1:]
        logits, loss = model(inputs, targets)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()
        if step % 50 == 0 or step + 1 == args.steps:
            print(f"step={step + 1} loss={loss.item():.4f} parameters={parameter_count}")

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
        },
        output,
    )
    print(f"saved={output}")


if __name__ == "__main__":
    main()
