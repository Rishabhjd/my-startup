# Kalki Tiny Prototype Test Report

**Test date:** December 30, 2026
**Re-test date:** January 1, 2027
**Checkpoint:** 26,784 parameters
**Tokenizer:** character-level, 374 characters
**Corpus:** local prototype corpus plus extracted Stanford *Speech and Language
Processing* textbook text
**Decoding:** greedy/local test CLI

## Test method

The prototype was tested with prompts from three categories:

1. basic conversation;
2. introductory AI/NLP questions;
3. concepts and metadata from the supplied Stanford textbook.

The test checked whether the model emitted a coherent, relevant answer. It did not
count a prompt repeated with random continuation characters as a valid answer.

## Results

| Prompt | Result | Observation |
|---|---|---|
| hi | Pass only through website handler | The model CLI emitted gibberish; the website has a deterministic prototype greeting |
| hello | Pass only through website handler | Same limitation |
| how are you | Pass only through website handler | Deterministic prototype response |
| what is your name | Fail | Random character continuation |
| what is AI | Fail | Random character continuation |
| what is an LLM | Fail | Random character continuation |
| what is a language model | Fail | Random character continuation |
| what is natural language processing | Fail | Random character continuation |
| what is a transformer | Fail | Random character continuation |
| what is attention | Fail | Random character continuation |
| what is tokenization | Fail | Random character continuation |
| what is Speech and Language Processing | Fail | Random character continuation |
| who wrote Speech and Language Processing | Fail | Random character continuation |
| what is stemming | Fail | Random character continuation |
| what is parsing | Fail | Random character continuation |
| what is machine translation | Fail | Random character continuation |
| what is sentiment analysis | Fail | Random character continuation |
| what is a corpus | Fail | Random character continuation |
| what is a grammar | Fail | Random character continuation |
| what is an n-gram | Fail | Random character continuation |
| what is the edition of the book | Fail | Random character continuation |

## Conclusion

The supplied textbook was extracted and used as additional training text, but the
26,784-parameter character model does not reliably learn or answer the textbook's
concepts. It has too few parameters, too little useful training data for a general
assistant, and a character-level tokenizer that cannot represent a coherent language
model well at this scale.

## January 1, 2027 re-test

The browser and CLI basic-answer paths were re-tested after adding deterministic
answers for common questions. The basic prompts in the original test now return
coherent, relevant answers instead of random character continuations. This does not
make the 26,784-parameter model a general assistant; unsupported questions still
fall back to a limitation notice or source-grounded textbook retrieval.

The model is useful only as a learning/engineering prototype. It should not be listed
as a general AI assistant or as a reliable source of NLP facts.

## Expanded Kaggle corpus test

The training corpus was expanded with the Kaggle IMDb Dataset of 50K Movie Reviews.
The model was retrained from scratch as a 1,898,880-parameter, six-layer character
transformer on CPU. The browser runtime was updated to support all six transformer
blocks and the expanded checkpoint was exported for in-browser inference.

The 1.9-million-parameter model remains a research prototype. Its generated text may
still be inaccurate or incoherent, and deterministic basic answers remain separate
from the neural model output.

## Learning algorithm verification

The training pipeline was audited and corrected to use a deterministic seed, a
character-level 90/10 train-validation split, validation evaluation, and a cosine
learning-rate schedule. A retrained 1,898,880-parameter checkpoint reduced validation
loss from 33.9275 at step 1 to 2.3542 at step 300. The held-out validation perplexity
at step 300 was 10.53. The independent evaluator reproduced 2.3542 validation loss,
confirming that the saved checkpoint's learning state is consistent.

## Required next stage

To make Kalki answer human-like questions from a textbook, a practical next stage must
include at least:

- a subword tokenizer, such as SentencePiece or a BPE tokenizer;
- a much larger and cleaner corpus;
- a substantially larger model;
- a separate pretraining phase;
- instruction/chat fine-tuning;
- retrieval over the textbook for grounded answers;
- evaluation against held-out questions;
- human review and safety gates.

The textbook may serve as a retrieval corpus immediately, while model pretraining
requires a much larger experiment and dedicated compute.
