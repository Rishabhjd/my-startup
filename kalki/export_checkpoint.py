import argparse
import json
from pathlib import Path

import torch


def tensor_json(tensor):
    return tensor.detach().cpu().tolist()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("checkpoint", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()

    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=False)
    weights = {
        name: tensor_json(tensor)
        for name, tensor in checkpoint["model_state"].items()
    }
    payload = {
        "config": checkpoint["config"],
        "stoi": checkpoint["stoi"],
        "itos": checkpoint["itos"],
        "parameter_count": checkpoint["parameter_count"],
        "tokenizer": checkpoint["tokenizer"],
        "weights": weights,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"exported={args.output} parameters={checkpoint['parameter_count']}")


if __name__ == "__main__":
    main()
