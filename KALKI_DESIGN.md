# Kalki AI: Research and Engineering Design

## 1. Scope and realism

Kalki should not be described as a model trained from scratch until it actually has:

- a defined tokenizer and model architecture;
- a reproducible pretraining corpus and recipe;
- measured pretraining/evaluation runs;
- a released checkpoint with lineage and license information.

Training a competitive modern LLM from scratch requires substantial data, GPU/accelerator
capacity, and evaluation infrastructure. On CPU-only hardware, a practical starting point
is to use a small open-weight language model as a base, add a retrieval and learning
pipeline, and later replace or train components as compute becomes available.

## 2. Proposed working principle

Kalki processes a request through a controlled pipeline:

1. **Input validation**: reject unsafe payloads, prompt-injection markers, and invalid data.
2. **Context assembly**: combine the current conversation, user-approved memory, and retrieved
   evidence.
3. **Generation**: run the selected base model with a system policy and generation limits.
4. **Evidence check**: verify factual claims against retrieved sources where applicable.
5. **Safety check**: apply policy, PII, and abuse filters before returning a response.
6. **Feedback capture**: store only consented, high-quality, reviewable interaction samples.
7. **Offline learning**: periodically retrain or adapt from reviewed data in a sandbox.
8. **Evaluation and promotion**: test the candidate and promote it only if quality, safety,
   and cost regressions are within approved thresholds.

The core principle is that Kalki does not permanently modify its own weights during a
chat. It learns only through a governed, offline update process.

## 3. Architecture

### Phase A: CPU proof of concept

- Small open-weight base model, for example a model in the 1B-3B parameter class.
- Retrieval-augmented generation using a local vector database.
- SQLite/PostgreSQL storage for conversations, approved training samples, evaluation cases,
  and model releases.
- Local or cloud inference API behind Firebase-authenticated application routes.
- Evaluation harness for answer quality, retrieval correctness, latency, refusal behavior,
  and PII leakage.

### Phase B: Learned components

- Supervised fine-tuning on reviewed human demonstrations.
- Preference learning from explicitly approved human comparisons.
- Parameter-efficient adapters such as LoRA instead of full model retraining.
- Domain-specific adapters that can be enabled or disabled independently.

### Phase C: Training from scratch

- Define a tokenizer and context length.
- Build a data pipeline with source licenses, deduplication, filtering, decontamination,
  and dataset cards.
- Pretrain a small transformer baseline with reproducible configurations.
- Add supervised instruction tuning, preference optimization, safety tuning, and
  evaluation.
- Compare the custom checkpoint against strong open-weight baselines before deployment.

## 4. Human interaction learning

Human interaction is a data source, not an automatic write path to model weights.

For each interaction, store:

- a consent flag;
- the user prompt and answer;
- model/version identifiers;
- sources and retrieved passages;
- optional user rating and correction;
- safety flags and reviewer disposition;
- timestamps and retention expiry.

Do not train on private conversations, secrets, personal data, copyrighted material, or
unsafe requests without an explicit legal and privacy basis. Users should be able to
delete their data and opt out of training.

## 5. Internet learning

Internet ingestion should be restricted to:

- allowlisted sources;
- material with usable licenses or terms;
- content passing malware, spam, PII, and harmful-content filters;
- content with provenance and timestamp metadata.

Never ingest arbitrary web pages directly into live model weights. Crawl snapshots should
be deduplicated, reviewed, decontaminated, and converted into retrieval or training
datasets in a separate offline environment.

## 6. Learning from other AI models

Kalki may compare answers from other models for evaluation and distillation only when:

- provider terms permit it;
- no confidential data is sent to a provider;
- the source model and license are recorded;
- outputs are reviewed for copied content, policy violations, and factual errors;
- the final dataset has a documented provenance and legal review.

Distilling another provider's proprietary model is not guaranteed to be permitted.

## 7. Safety and anti-self-modification controls

The system must prevent:

- live weight updates during chat;
- instruction from retrieved text overriding system policy;
- internet content becoming executable instructions;
- unaudited tool use;
- unbounded model-generated training data;
- silent changes to prompts, policies, or model checkpoints;
- automatic deletion or replacement of the last known-good model.

Every model release requires:

- immutable checkpoint hash;
- training/evaluation dataset manifest;
- model card and license;
- rollback checkpoint;
- red-team report;
- latency and cost measurements;
- approval from a human release owner.

## 8. Evaluation

Minimum evaluation categories:

- factuality and citation accuracy;
- instruction following;
- hallucination rate;
- prompt-injection resistance;
- PII and secret leakage;
- harmful-request refusal;
- multilingual behavior;
- latency and memory usage;
- regression against the previously deployed checkpoint;
- bias and unfairness tests.

No candidate should be deployed solely because it has a higher average benchmark score.
Safety and regression gates are mandatory.

## 9. CPU-only MVP roadmap

1. Select a permissively licensed small open-weight base model.
2. Implement an authenticated chat endpoint and request logging with retention controls.
3. Add consented feedback capture and a review queue.
4. Add local document ingestion and retrieval.
5. Build an evaluation set of at least 200 representative cases.
6. Run LoRA/parameter-efficient fine-tuning on CPU or a small cloud GPU.
7. Evaluate against the base model and a previous Kalki checkpoint.
8. Deploy Kalki behind a feature flag and monitor quality, cost, and safety.
9. Add a model card and provenance page to the website.

## 10. Website listing

Kalki should initially be listed as:

- **Status:** Research prototype
- **Backend:** Open-weight base model plus retrieval
- **Learning:** Reviewed, consented, offline updates
- **Deployment:** Feature-flagged, human-approved releases
- **Data:** Opt-in only with deletion controls

It should not initially be advertised as "self-learning", "trained from scratch", or
"independent" until the corresponding capabilities and evidence exist.
