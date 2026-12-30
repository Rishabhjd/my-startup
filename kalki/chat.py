import argparse
from pathlib import Path

import torch

from model import KalkiTinyTransformer


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", default=str(Path(__file__).resolve().parent / "checkpoints" / "kalki_tiny.pt"))
    parser.add_argument("--prompt", default="Kalki is")
    parser.add_argument("--tokens", type=int, default=80)
    args = parser.parse_args()

    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    stoi = checkpoint["stoi"]
    itos = {int(key): value for key, value in checkpoint["itos"].items()}
    model = KalkiTinyTransformer(len(stoi), checkpoint["config"])
    model.load_state_dict(checkpoint["model_state"])
    model.eval()

    if not args.prompt:
        raise ValueError("Prompt cannot be empty")
    missing = [character for character in args.prompt if character not in stoi]
    if missing:
        raise ValueError(f"Prompt contains characters missing from training vocabulary: {sorted(set(missing))}")

    context = torch.tensor([[stoi[character] for character in args.prompt]], dtype=torch.long)
    with torch.no_grad():
        generated = model.generate(context, args.tokens, temperature=0.8)[0].tolist()
    print("".join(itos[token] for token in generated))


if __name__ == "__main__":
    main()
