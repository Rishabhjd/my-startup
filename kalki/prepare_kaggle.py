import argparse
import csv
import io
import json
import urllib.request
import zipfile
from pathlib import Path


ROOT = Path(__file__).resolve().parent
DEFAULT_OUTPUT = ROOT / "data" / "kaggle-imdb-corpus.txt"
DOWNLOAD_URL = (
    "https://www.kaggle.com/api/v1/datasets/download/"
    "lakshmi25npathi/imdb-dataset-of-50k-movie-reviews"
)


def download_dataset(destination):
    destination.parent.mkdir(parents=True, exist_ok=True)
    urllib.request.urlretrieve(DOWNLOAD_URL, destination)


def prepare_archive(archive, output):
    texts = []
    with zipfile.ZipFile(archive) as package:
        csv_name = next(
            name for name in package.namelist() if name.lower().endswith(".csv")
        )
        with package.open(csv_name) as raw:
            reader = csv.DictReader(io.TextIOWrapper(raw, encoding="utf-8-sig"))
            if "review" not in (reader.fieldnames or []):
                raise ValueError("Dataset does not contain a review column")
            for row in reader:
                review = " ".join(row["review"].split())
                if review:
                    texts.append(review)

    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text("\n\n".join(texts) + "\n", encoding="utf-8")
    metadata = {
        "source": DOWNLOAD_URL,
        "reviews": len(texts),
        "corpus": "kalki/data/kaggle-imdb-corpus.txt",
    }
    output.with_suffix(".json").write_text(
        json.dumps(metadata, indent=2), encoding="utf-8"
    )
    print(f"prepared={output} reviews={len(texts)}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--archive", type=Path)
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    args = parser.parse_args()

    archive = args.archive
    if archive is None:
        archive = ROOT / "data" / "kaggle-imdb.zip"
        download_dataset(archive)
    if not archive.exists():
        raise FileNotFoundError(archive)
    prepare_archive(archive, args.output)


if __name__ == "__main__":
    main()
