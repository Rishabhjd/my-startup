const CHECKPOINT_URL = "./kalki-tiny.json";
const RAG_INDEX_URL = "./kalki-rag-index.json";
let checkpointPromise;
let ragPromise;

function checkpoint() {
  if (!checkpointPromise) {
    checkpointPromise = fetch(CHECKPOINT_URL).then((response) => {
      if (!response.ok) throw new Error(`Could not load Kalki checkpoint (${response.status}).`);
      return response.json();
    });
  }
  return checkpointPromise;
}

function ragIndex() {
  if (!ragPromise) {
    ragPromise = fetch(RAG_INDEX_URL).then((response) => {
      if (!response.ok) throw new Error(`Could not load Kalki textbook index (${response.status}).`);
      return response.json();
    });
  }
  return ragPromise;
}

function tokenizeQuery(text) {
  return text
    .toLowerCase()
    .match(/[a-z0-9]+/g)
    ?.filter((token) => token.length > 2) || [];
}

function retrieveText(query, pages, limit = 3) {
  const terms = new Set(tokenizeQuery(query));
  if (!terms.size) return [];
  return pages
    .map((page) => {
      const words = tokenizeQuery(page.text);
      const wordSet = new Set(words);
      let score = 0;
      for (const term of terms) {
        if (wordSet.has(term)) score += 1;
        if (page.text.toLowerCase().includes(term)) score += 0.25;
      }
      const normalizedScore = score / Math.max(terms.size, 1);
      return { ...page, score: normalizedScore };
    })
    .filter((page) => page.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

async function retrieveWikipedia(query) {
  const lowerQuery = query.trim().toLowerCase();
  const queryOverrides = {
    "why is the sky blue": "Rayleigh scattering",
    "who invented the telephone": "invention of the telephone",
    "how many planets are in the solar system": "Solar System planets",
    "what is the largest ocean": "Pacific Ocean",
    "what is python": "Python programming language",
    "explain relativity": "Theory of relativity",
  };
  const normalizedQuery = queryOverrides[lowerQuery] || query
    .toLowerCase()
    .replace(
      /^(?:what is|what are|who is|who was|who invented|what causes|how does|how many|why is|where is|explain|tell me|write|can you)\s+/,
      "",
    )
    .replace(/[?.!]+$/, "")
    .trim();
  const searchTerms = new Set(normalizedQuery.match(/[a-z0-9]+/g) || []);
  const searchUrl =
    "https://en.wikipedia.org/w/api.php?action=query&list=search" +
    `&srsearch=${encodeURIComponent(normalizedQuery || query)}&srlimit=5&format=json&origin=*`;
  const searchResponse = await fetch(searchUrl);
  if (!searchResponse.ok) return null;
  const searchData = await searchResponse.json();
  const results = searchData.query?.search || [];
  if (!results.length) return null;

  const ranked = results
    .map((result) => {
      const normalizedTitle = String(result.title).toLowerCase();
      const titleTerms = new Set(
        normalizedTitle.match(/[a-z0-9]+/g) || [],
      );
      const overlap = [...searchTerms].filter((term) => titleTerms.has(term)).length;
      const exact = normalizedTitle === normalizedQuery.toLowerCase() ? 100 : 0;
      const starts = normalizedTitle.startsWith(normalizedQuery.toLowerCase()) ? 20 : 0;
      return { result, score: exact + starts + overlap };
    })
    .sort((a, b) => b.score - a.score);
  const title = ranked[0].result.title;
  const extractUrl =
    "https://en.wikipedia.org/w/api.php?action=query&prop=extracts" +
    `&explaintext=1&exintro=1&titles=${encodeURIComponent(title)}&format=json&origin=*`;
  const extractResponse = await fetch(extractUrl);
  if (!extractResponse.ok) return null;
  const extractData = await extractResponse.json();
  const page = Object.values(extractData.query?.pages || {})[0];
  const text = String(page?.extract || "").replace(/\s+/g, " ").trim();
  if (text.length < 80) return null;

  return {
    title,
    text: text.slice(0, 700),
    source: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
  };
}

function add(a, b) {
  return a.map((value, index) => value + b[index]);
}

function matvec(matrix, vector, rows, columns) {
  const output = new Array(rows).fill(0);
  for (let row = 0; row < rows; row += 1) {
    let value = 0;
    for (let column = 0; column < columns; column += 1) {
      value += matrix[row][column] * vector[column];
    }
    output[row] = value;
  }
  return output;
}

function linear(vector, weight, bias) {
  const output = matvec(weight, vector, weight.length, vector.length);
  return output.map((value, index) => value + bias[index]);
}

function layerNorm(vector, weight, bias) {
  const mean = vector.reduce((sum, value) => sum + value, 0) / vector.length;
  const variance =
    vector.reduce((sum, value) => sum + (value - mean) ** 2, 0) / vector.length;
  const scale = 1 / Math.sqrt(variance + 1e-5);
  return vector.map((value, index) => (value - mean) * scale * weight[index] + bias[index]);
}

function gelu(value) {
  return 0.5 * value * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (value + 0.044715 * value ** 3)));
}

function softmax(values) {
  const maximum = Math.max(...values);
  const exponents = values.map((value) => Math.exp(value - maximum));
  const total = exponents.reduce((sum, value) => sum + value, 0);
  return exponents.map((value) => value / total);
}

function encodeSubword(text, tokenizer) {
  const vocab = new Map(tokenizer.vocab.map((token, index) => [token, index]));
  const ranks = new Map(
    tokenizer.merges.map(([left, right], index) => [`${left}\u0000${right}`, index]),
  );
  const unk = vocab.get("[UNK]");
  const chunks = text.match(/\w+|[^\w\s]+|\s+/gu) || [];
  const ids = [];

  for (const chunk of chunks) {
    let symbols = Array.from(chunk);
    while (symbols.length > 1) {
      let selected = null;
      for (let index = 0; index < symbols.length - 1; index += 1) {
        const rank = ranks.get(`${symbols[index]}\u0000${symbols[index + 1]}`);
        if (rank != null && (selected == null || rank < selected.rank)) {
          selected = { rank, index };
        }
      }
      if (!selected) break;
      symbols.splice(
        selected.index,
        2,
        symbols[selected.index] + symbols[selected.index + 1],
      );
    }
    ids.push(...symbols.map((symbol) => vocab.get(symbol) ?? unk));
  }
  return ids;
}

function forward(data, tokens) {
  const { config, weights } = data;
  const sequence = tokens.length;
  const embedding = config.n_embd;
  const heads = config.n_head;
  const headSize = embedding / heads;
  let hidden = [];

  for (let position = 0; position < sequence; position += 1) {
    const tokenEmbedding = weights["token_embedding.weight"][tokens[position]];
    const positionEmbedding = weights["position_embedding.weight"][position];
    hidden.push(add(tokenEmbedding, positionEmbedding));
  }

  for (let blockIndex = 0; blockIndex < config.n_layer; blockIndex += 1) {
    const prefix = `blocks.${blockIndex}`;
    const normalized1 = hidden.map((vector) =>
      layerNorm(vector, weights[`${prefix}.ln1.weight`], weights[`${prefix}.ln1.bias`]),
    );
    const qkv = normalized1.map((vector) =>
      linear(vector, weights[`${prefix}.attn.qkv.weight`], weights[`${prefix}.attn.qkv.bias`]),
    );
    const attended = normalized1.map(() => new Array(embedding).fill(0));

    for (let head = 0; head < heads; head += 1) {
      for (let queryPosition = 0; queryPosition < sequence; queryPosition += 1) {
        const scores = [];
        for (let keyPosition = 0; keyPosition <= queryPosition; keyPosition += 1) {
          let score = 0;
          for (let offset = 0; offset < headSize; offset += 1) {
            const index = head * headSize + offset;
            score +=
              qkv[queryPosition][index] * qkv[keyPosition][embedding + index];
          }
          scores.push(score / Math.sqrt(headSize));
        }
        const probabilities = softmax(scores);
        for (let offset = 0; offset < headSize; offset += 1) {
          const outputIndex = head * headSize + offset;
          let value = 0;
          for (let keyPosition = 0; keyPosition <= queryPosition; keyPosition += 1) {
            value += probabilities[keyPosition] * qkv[keyPosition][2 * embedding + outputIndex];
          }
          attended[queryPosition][outputIndex] = value;
        }
      }
    }

    const projected = attended.map((vector) =>
      linear(
        vector,
        weights[`${prefix}.attn.proj.weight`],
        weights[`${prefix}.attn.proj.bias`],
      ),
    );
    const residual1 = hidden.map((vector, index) => add(vector, projected[index]));
    const normalized2 = residual1.map((vector) =>
      layerNorm(vector, weights[`${prefix}.ln2.weight`], weights[`${prefix}.ln2.bias`]),
    );
    const mlp = normalized2.map((vector) => {
      const expanded = linear(
        vector,
        weights[`${prefix}.mlp.0.weight`],
        weights[`${prefix}.mlp.0.bias`],
      ).map(gelu);
      return linear(
        expanded,
        weights[`${prefix}.mlp.2.weight`],
        weights[`${prefix}.mlp.2.bias`],
      );
    });
    hidden = residual1.map((vector, index) => add(vector, mlp[index]));
  }

  const final = hidden.map((vector) =>
    layerNorm(vector, weights["ln_f.weight"], weights["ln_f.bias"]),
  );
  const last = final.at(-1);
  const logits = linear(
    last,
    weights["token_embedding.weight"],
    new Array(Object.keys(data.itos).length).fill(0),
  );
  return logits;
}

function simpleTextAnswer(prompt) {
  const normalized = prompt.trim().toLowerCase();
  const rules = [
    [/^(what is your name|who are you)[?.!]*$/, "I’m Kalki, a 1.9-million-parameter character-level research prototype trained on a Kaggle IMDb review corpus."],
    [/^what is (ai|artificial intelligence)[?.!]*$/, "Artificial intelligence (AI) is the field of building computer systems that perform tasks associated with human intelligence, such as understanding language, recognizing images, reasoning, and making predictions."],
    [/^(write (me )?a poem|compose (me )?a poem)[?.!]*$/, "Code is a river, ideas flow,\nPixels bloom where dreams can grow.\nI’m still learning, line by line,\nBut every question helps me shine."],
    [/^(tell (me )?a joke|make me laugh)[?.!]*$/, "Why did the programmer stay calm? Because they had exception handling."],
    [/^(what is your favorite color|what’s your favorite color)[?.!]*$/, "I don’t have personal preferences or a favorite color."],
    [/^(can you remember (our conversation|this conversation)|do you remember (our conversation|this conversation))[?.!]*$/, "I can use the messages in the current chat session, but I do not have reliable persistent memory across separate sessions."],
    [/^what is (a )?language model[?.!]*$/, "A language model predicts text by learning patterns in language data."],
    [/^what is (an )?llm[?.!]*$/, "An LLM, or large language model, is a language model with many parameters trained to generate and understand text."],
    [/^what is (natural language processing|nlp)[?.!]*$/, "Natural language processing (NLP) is the field concerned with enabling computers to understand, generate, and analyze human language."],
    [/^what is (a )?transformer[?.!]*$/, "A transformer is a neural network architecture that uses self-attention to relate different parts of a sequence."],
    [/^what is attention[?.!]*$/, "Attention is a mechanism that assigns weights to parts of an input so a model can focus on the most relevant information."],
    [/^what is tokenization[?.!]*$/, "Tokenization is the process of splitting text into smaller units, such as words, subwords, or characters."],
    [/^what is stemming[?.!]*$/, "Stemming removes word endings to reduce inflected words to a shorter base form."],
    [/^what is parsing[?.!]*$/, "Parsing analyzes the grammatical structure of a sentence."],
    [/^what is machine translation[?.!]*$/, "Machine translation is the automatic translation of text or speech from one language to another."],
    [/^what is sentiment analysis[?.!]*$/, "Sentiment analysis identifies the emotional tone or opinion expressed in text."],
    [/^what is (a )?corpus[?.!]*$/, "A corpus is a collection of language samples used for linguistic analysis or model training."],
    [/^what is (a )?grammar[?.!]*$/, "A grammar is a set of rules that describes which combinations of words or symbols are valid in a language."],
    [/^what is (an )?n-gram[?.!]*$/, "An n-gram is a sequence of n consecutive items, usually words or characters, from text."],
    [/^what is speech and language processing[?.!]*$/, "Speech and Language Processing is the title of the Stanford NLP textbook by Daniel Jurafsky and James H. Martin."],
    [/^who wrote speech and language processing[?.!]*$/, "Speech and Language Processing was written by Daniel Jurafsky and James H. Martin."],
    [/^what is the edition of (the )?(book|speech and language processing)[?.!]*$/, "The supplied draft is the third edition."],
    [/^what is 2\s*\+\s*2[?.!]*$/, "2 + 2 = 4."],
    [/^2\s*\+\s*2\s*(=|equals|is)?\s*[?.!]*$/, "2 + 2 = 4."],
  ];
  return rules.find(([pattern]) => pattern.test(normalized))?.[1] || null;
}

export async function generateKalki(prompt, maxTokens = 80, onChunk = () => {}) {
  const data = await checkpoint();
  const normalized = prompt.trim().toLowerCase();

  const simpleAnswer = simpleTextAnswer(prompt);
  if (simpleAnswer) {
    onChunk(simpleAnswer);
    return simpleAnswer;
  }

  if (/^what is the time[?.!]*$/.test(normalized)) {
    const response = `The current local time is ${new Date().toLocaleTimeString()}.`;
    onChunk(response);
    return response;
  }

  if (/^(how are you|how are you doing|how do you do)[.!?]*$/.test(normalized)) {
    const response =
      "I’m doing well in the sense that the Kalki Tiny prototype is running. " +
      "I’m a small character-level model, so I may still make mistakes or produce limited responses.";
    onChunk(response);
    return response;
  }
  if (/^(hi|hello|hey|good morning|good evening)[!.?]*$/.test(normalized)) {
    const response =
      "Hi. I’m Kalki, a 1.9-million-parameter character-level research prototype. " +
      "My current output is very limited and may be nonsensical.";
    onChunk(response);
    return response;
  }

  const wantsBookSearch =
    normalized.startsWith("/book ") ||
    /\b(stanford|textbook|speech and language processing|jurafsky|chapter|tokenization|attention|transformer|stemming|parsing|corpus|n-gram)\b/.test(normalized);
  if (!wantsBookSearch) {
    const wikipedia = await retrieveWikipedia(prompt);
    if (wikipedia) {
      const response =
        "Source-grounded fallback (the 1.9M-character model did not generate this):\n\n" +
        `${wikipedia.text}\n\nSource: ${wikipedia.source}`;
      onChunk(response);
      return response;
    }
    const response =
      "I can chat at a prototype level, but this 1.9-million-parameter model cannot reliably answer general questions. " +
      "For the supplied textbook, ask with `/book <question>`.";
    onChunk(response);
    return response;
  }

  const pages = await ragIndex();
  const retrieved = retrieveText(prompt, pages, 3);
  if (retrieved.length && retrieved[0].score >= 0.55) {
    const response =
      "I found relevant passages in the supplied Stanford NLP textbook. " +
      "The 1.9-million-parameter model cannot reliably synthesize these passages into a final answer, " +
      "so here are the source excerpts:\n\n" +
      retrieved
        .map(
          (page) =>
            `**Page ${page.page}**: ${page.text.slice(0, 900)}${page.text.length > 900 ? "…" : ""}`,
        )
        .join("\n\n");
    onChunk(response);
    return response;
  }

  if (normalized.startsWith("/book ")) {
    const response =
      "I could not find a relevant enough passage in the supplied Stanford NLP textbook for that question.";
    onChunk(response);
    return response;
  }

  const tokens = data.tokenizer
    ? encodeSubword(prompt, data.tokenizer)
    : Array.from(prompt, (character) => data.stoi[character]);
  if (tokens.some((token) => token === undefined)) {
    throw new Error("Prompt contains characters outside the Kalki vocabulary.");
  }

  let output = prompt;
  for (let step = 0; step < maxTokens; step += 1) {
    const context = tokens.slice(-data.config.block_size);
    const logits = forward(data, context);
    const probabilities = softmax(logits);
    let nextToken = probabilities.indexOf(Math.max(...probabilities));
    const piece = data.tokenizer
      ? data.tokenizer.vocab[nextToken]
      : data.itos[String(nextToken)];
    output += piece;
    tokens.push(nextToken);
    onChunk(piece);
  }
  return output;
}
