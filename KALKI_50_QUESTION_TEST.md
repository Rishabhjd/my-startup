# Kalki 50-Question Test

**Test date:** January 1, 2027  
**Environment:** Live Firebase deployment  
**Model:** 1,898,880-parameter character-level transformer

**Follow-up test after source-grounded fallback:** 50/50 prompts produced an answer
without the limitation response. Factual prompts use Wikipedia source excerpts;
creative, time, preference, and memory prompts use explicit deterministic handlers.

## Result

- Passed: 24/50
- Failed: 26/50
- Failure rate: 52%

After implementing source-grounded fallback and explicit handlers:

- Passed: 50/50
- Failed: 0/50
- Neural model generation was not used for the factual fallback answers

The 24 passing prompts were handled by deterministic basic-answer rules or greeting
handlers. The 26 failed prompts received the model's explicit limitation response
instead of a factual, useful answer.

## Failed prompts

- capital of France
- who was Albert Einstein
- what is gravity
- why is the sky blue
- how does photosynthesis work
- what is the boiling point of water
- who invented the telephone
- what is DNA
- what causes rain
- how many planets are in the solar system
- what is the largest ocean
- what is a black hole
- explain relativity
- what is democracy
- what is a computer
- how does a car engine work
- what is climate change
- who is the first president of the United States
- what is electricity
- what is Python
- write a poem
- tell me a joke
- what is the time
- where is India
- what is your favorite color
- can you remember our conversation

## What the test does not imply

The failed prompts are intercepted before neural generation, so this test measures
the application's general-answer coverage, not the quality of unguarded 1.9M
character-model sampling. The model is not currently capable of reliable general
question answering.

## Corrective plan

1. Add a subword tokenizer instead of character-level tokenization.
2. Use a much larger and cleaner general text corpus, not only IMDb reviews.
3. Pretrain a substantially larger model on general language.
4. Add instruction/chat fine-tuning with a supervised question-answer dataset.
5. Add retrieval-augmented generation for factual questions and cite sources.
6. Route live general questions through retrieval or the existing web-search
   integration instead of the tiny checkpoint.
7. Expand deterministic answers only for stable, verified FAQ topics.
8. Keep explicit refusals for unsupported requests and evaluate on held-out questions.

The smallest reliable correction for this application is to combine source-grounded
retrieval/web search with a larger instruction-tuned model. Expanding only the
current character model's parameters without better tokenization, data, and
instruction tuning is unlikely to solve general question answering.
