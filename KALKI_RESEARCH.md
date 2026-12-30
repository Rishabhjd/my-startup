# Kalki: Source-Verified Research Report

**Research status:** evidence-backed engineering synthesis
**Access date:** December 30, 2026

This report was assembled from primary research papers, official model documentation,
official licensing documentation, and NIST risk guidance. It distinguishes primary
evidence from project estimates. It is not a claim that Kalki has been trained or that
its proposed architecture has been validated.

## Executive conclusion

Kalki is technically feasible as a **retrieval-augmented, fine-tuned open-weight application**
on CPU infrastructure. A genuinely competitive **LLM trained from scratch** is not feasible
as a credible CPU-only project. Modern autoregressive LLMs are trained on very large corpora
and require distributed accelerators, engineering operations, and substantial evaluation
capacity. Chinchilla's compute-optimal analysis concluded that model size and training
tokens should scale together for a fixed compute budget, reinforcing that a small
CPU-trained model will have a weak data/compute basis for frontier claims
[Hoffmann et al., 2022](https://arxiv.org/abs/2203.15556).

The defensible first Kalki design is:

1. select a permissively licensed open-weight base model;
2. run an authenticated application and retrieval pipeline;
3. collect only explicitly consented, reviewable feedback;
4. fine-tune adapters with parameter-efficient methods such as LoRA;
5. evaluate against the unchanged base model and a prior Kalki checkpoint;
6. deploy only through human-approved releases;
7. train a custom tokenizer and model from scratch only after dedicated accelerator
   compute, a licensed corpus, and a reproducible training plan exist.

Kalki must not modify its own weights during a chat. Chat-time "learning" can safely mean
storing approved facts, memories, or examples for later review and offline training.
Permanent weight updates require an offline pipeline, immutable checkpoints, evaluation,
and release approval.

## 1. Architecture and training principles

### Pretraining

The established baseline is an autoregressive transformer pretrained with next-token
prediction. GPT-3 demonstrated that scale and self-supervised pretraining enable broad
few-shot behavior, but also documented substantial limitations and data concerns
[Brown et al., 2020](https://arxiv.org/abs/2005.14165).

Llama 2 documents the common modern sequence:

1. large-scale self-supervised pretraining;
2. supervised instruction tuning;
3. human-preference alignment;
4. extensive safety and human evaluation

for a dialogue model [Touvron et al., 2023](https://arxiv.org/abs/2307.09288).

These are established model-development patterns, not evidence that a small local
training run can reproduce their quality.

### Parameter-efficient adaptation

LoRA freezes pretrained weights and adds trainable low-rank matrices. The original LoRA
paper reported that its adapters reduced trainable parameters and GPU memory while
matching or improving several fine-tuning baselines
[Hu et al., 2021](https://arxiv.org/abs/2106.09685). The Hugging Face PEFT project also
documents LoRA and other methods as ways to reduce adaptation cost
[Hugging Face PEFT](https://huggingface.co/docs/peft/en/index).

For CPU-first research, adapter fine-tuning is preferable to full-model fine-tuning, but
CPU training can still be slow and memory-limited. The final latency, memory, and viability
must be measured on the exact target hardware.

## 2. CPU feasibility

### What is feasible

CPU-only infrastructure can plausibly support:

- serving a quantized small open-weight model;
- RAG indexing and retrieval;
- evaluation harnesses;
- small LoRA experiments;
- local smoke tests;
- dataset cleaning and deduplicating.

Ollama documents CPU execution and reports that a model may run entirely on system memory,
but the exact performance and memory requirement depend on the selected model and
quantization [Ollama Local FAQ](https://docs.ollama.com/faq).

### What is not credible

CPU-only from-scratch pretraining is not credible for a general competitive LLM. The
Chinchilla paper describes compute-optimal model/data scaling and reports experiments
across hundreds of models and billions of tokens
[Hoffmann et al., 2022](https://arxiv.org/abs/2203.15556). That scale is not evidence
that every project must match Chinchilla, but it is evidence that "small CPU training"
cannot be marketed as a competitive from-scratch foundation model.

Project estimates, to be verified experimentally:

| Phase | CPU-feasible scope | Expected result |
|---|---|---|
| Retrieval prototype | Yes | Useful application behavior, not learned model capability |
| Small LoRA trial | Possibly | Adapter experiments on a small dataset |
| Full fine-tune | Usually impractical | Excessive time/memory on CPU |
| From-scratch pretraining | No for a credible general LLM | A small experimental checkpoint at best |

Compute estimates must include CPU/RAM, accelerator VRAM, storage, data-transfer,
checkpoint, and evaluation costs. No exact cost is asserted here because hardware,
cloud pricing, and model architecture are not yet selected.

## 3. Data, provenance, privacy, and licensing

### Dataset requirements

A production training corpus needs:

- source and license inventory;
- provenance/timestamp metadata;
- deduplication;
- decontamination against evaluation sets;
- PII and secret filtering;
- harmful-content filtering;
- sampling and quality reports;
- dataset card and retention policy;
- reproducible build script and manifest.

Hugging Face model-card guidance requires documenting model behavior, intended use,
limitations, ethical considerations, training parameters, datasets, and evaluation
results [Hugging Face Model Cards](https://huggingface.co/docs/hub/en/model-cards).

### Licensing

The license attached to a model or dataset controls permitted use. Hugging Face explains
that repository licenses communicate permissions and that users should respect licenses
before using a project [Hugging Face Licenses](https://huggingface.co/docs/hub/en/repositories-licenses).

For Kalki:

- record the exact model/dataset license and version;
- verify commercial-use permission;
- verify derivative/adaptation and redistribution terms;
- verify whether fine-tuning outputs are restricted;
- perform legal review for data or model licenses before release;
- do not assume that "open weights" means unrestricted use.

The OctoPack research explicitly discusses the uncertain commercial and terms-of-service
status of using outputs from closed model APIs to train models and contrasts that with
permissive code-data choices [Muennighoff et al., 2023](https://arxiv.org/abs/2308.07124).
The legal conclusion for a particular provider and use still requires current terms review.

### Human interaction data

Only explicitly consented interactions should enter a training candidate. Store:

- consent and purpose;
- request/response and model version;
- source passages;
- rating/correction;
- safety disposition;
- reviewer decision;
- timestamps and deletion deadline.

Do not automatically train on private conversations, secrets, PII, copyrighted material,
or unsafe content. Users should be able to opt out and delete retained interactions.

## 4. Retrieval-augmented generation

RAG combines parametric model knowledge with a retrieved non-parametric knowledge source.
The original RAG paper documented improved factuality and inspectability on
knowledge-intensive tasks [Lewis et al., 2020](https://arxiv.org/abs/2005.11401).
RAG can reduce the need to memorize a fact in model weights, but it does not guarantee
truth: retrieval can return irrelevant or malicious text, and retrieved content can
override instructions or contain prompt injection.

Kalki's RAG controls should include:

- source allowlists;
- provenance display;
- chunk and document-level metadata;
- retrieval relevance thresholds;
- prompt-injection filtering;
- retrieval-result isolation from system/developer instructions;
- citation/grounding evaluation;
- corpus refresh and deletion workflows.

## 5. Learning from other models

Using outputs from another model for evaluation or distillation is only permissible when
the provider's current terms allow that use and no confidential data is disclosed.
Kalki must record:

- provider and model version;
- exact output or dataset provenance;
- terms/license reviewed;
- whether the data was human-generated or model-generated;
- contamination and safety review;
- permission for commercial use.

Provider terms and model availability change. They must be checked at deployment time,
not copied from an earlier website or configuration.

## 6. Alignment and evaluation

Llama 2 documents supervised fine-tuning and human-preference alignment using RLHF and
human/safety evaluations [Touvron et al., 2023](https://arxiv.org/abs/2307.09288).
Constitutional AI explores using principles and AI feedback to scale safety supervision,
while retaining human oversight [Bai et al., 2022](https://arxiv.org/abs/2212.08073).

For Kalki, minimum evaluation gates are:

- answer quality and instruction following;
- factuality and citation support;
- hallucination rate;
- prompt-injection resistance;
- PII and secret leakage;
- harmful-request refusal;
- multilingual behavior;
- latency and memory;
- regression against base and prior Kalki checkpoints;
- bias and unfairness;
- retrieval relevance and grounding;
- catastrophic forgetting after adapter updates.

MMLU is a broad multitask knowledge benchmark, but it is not a complete measure of
model usefulness or safety [Hendrycks et al., 2020](https://arxiv.org/abs/2009.03300).
Kalki needs task-specific and red-team evaluations, not just public leaderboard scores.

## 7. Risk framework

NIST's AI RMF defines Govern, Map, Measure, and Manage activities for AI risk
[NIST AI RMF 1.0](https://doi.org/10.6028/NIST.AI.100-1).

Kalki's release process should map to those activities:

- **Govern:** owner, policy, consent, retention, incident response;
- **Map:** intended use, users, data, providers, and foreseeable harms;
- **Measure:** benchmarks, red-team tests, telemetry, and regression thresholds;
- **Manage:** rollback, disable switch, incident handling, and human release approval.

## 8. Provider and deployment observations

Official documentation confirms that providers expose model catalogs/APIs, but model
availability and terms change:

- Gemini model/API documentation:
  [Google Gemini API Models](https://ai.google.dev/gemini-api/docs/models)
- Cloudflare Workers AI catalog:
  [Cloudflare Workers AI Models](https://developers.cloudflare.com/workers-ai/models/)
- Ollama local FAQ:
  [Ollama Local FAQ](https://docs.ollama.com/faq)
- Hugging Face PEFT:
  [Hugging Face PEFT](https://huggingface.co/docs/peft/en/index)

This report does not assert a current provider quota or price. Provider-specific quotas,
pricing, terms, and data-processing terms must be checked in the account and provider
console immediately before deployment.

## 9. Practical Kalki roadmap

### Phase 1: application MVP

- Use a permissively licensed open-weight base model.
- Build authenticated chat and request controls.
- Add RAG over approved sources.
- Add provenance and citation display.
- Add opt-in feedback with deletion controls.

### Phase 2: adapter prototype

- Create a reviewed 200-500 case evaluation set.
- Collect a small reviewed training set.
- Train LoRA or another PEFT adapter.
- Compare against base and prior checkpoint.
- Gate deployment on safety and regression thresholds.

### Phase 3: repeated offline improvement

- Review and de-identify approved samples.
- Build immutable dataset manifests.
- Train candidate adapters in an isolated environment.
- Run evaluation and red-team suites.
- Human approval and rollback release.

### Phase 4: custom pretraining research

Only begin custom from-scratch pretraining after:

- dedicated accelerator budget is approved;
- a reproducible tokenizer is selected;
- corpus provenance/licensing is complete;
- data pipeline and evaluation are operational;
- compute scaling experiments are planned;
- checkpoint/rollback/reproducibility infrastructure exists;
- a model card and safety plan exist.

## 10. Final assessment

Kalki should initially be described as a **research prototype built on an open-weight base
model with RAG and reviewed offline adapter updates**. It should not be described as:

- trained from scratch;
- independently capable of continual learning;
- self-improving during chat;
- automatically trained from all internet content;
- safe to train from arbitrary user or model-generated interactions.

The evidence supports a staged approach: application-level RAG and adapters first,
measured custom training later, and claims only after reproducible checkpoints,
evaluations, licenses, and safety evidence exist.
