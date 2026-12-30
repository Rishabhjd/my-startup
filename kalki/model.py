import math

import torch
from torch import nn


class CausalSelfAttention(nn.Module):
    def __init__(self, config):
        super().__init__()
        self.n_head = config["n_head"]
        self.n_embd = config["n_embd"]
        self.block_size = config["block_size"]
        self.qkv = nn.Linear(self.n_embd, 3 * self.n_embd)
        self.proj = nn.Linear(self.n_embd, self.n_embd)
        self.register_buffer(
            "mask",
            torch.tril(torch.ones(self.block_size, self.block_size)).view(
                1, 1, self.block_size, self.block_size
            ),
        )

    def forward(self, x):
        batch, sequence, channels = x.size()
        q, k, v = self.qkv(x).split(self.n_embd, dim=2)
        q = q.view(batch, sequence, self.n_head, channels // self.n_head).transpose(1, 2)
        k = k.view(batch, sequence, self.n_head, channels // self.n_head).transpose(1, 2)
        v = v.view(batch, sequence, self.n_head, channels // self.n_head).transpose(1, 2)
        attention = (q @ k.transpose(-2, -1)) * (1.0 / math.sqrt(k.size(-1)))
        attention = attention.masked_fill(self.mask[:, :, :sequence, :sequence] == 0, float("-inf"))
        attention = torch.softmax(attention, dim=-1)
        y = attention @ v
        y = y.transpose(1, 2).contiguous().view(batch, sequence, channels)
        return self.proj(y)


class Block(nn.Module):
    def __init__(self, config):
        super().__init__()
        self.ln1 = nn.LayerNorm(config["n_embd"])
        self.attn = CausalSelfAttention(config)
        self.ln2 = nn.LayerNorm(config["n_embd"])
        self.mlp = nn.Sequential(
            nn.Linear(config["n_embd"], 4 * config["n_embd"]),
            nn.GELU(),
            nn.Linear(4 * config["n_embd"], config["n_embd"]),
        )

    def forward(self, x):
        x = x + self.attn(self.ln1(x))
        return x + self.mlp(self.ln2(x))


class KalkiTinyTransformer(nn.Module):
    def __init__(self, vocab_size, config):
        super().__init__()
        self.config = config
        self.token_embedding = nn.Embedding(vocab_size, config["n_embd"])
        self.position_embedding = nn.Embedding(config["block_size"], config["n_embd"])
        self.blocks = nn.ModuleList([Block(config) for _ in range(config["n_layer"])])
        self.ln_f = nn.LayerNorm(config["n_embd"])
        self.output = nn.Linear(config["n_embd"], vocab_size, bias=False)
        self.output.weight = self.token_embedding.weight

    def forward(self, idx, targets=None):
        batch, sequence = idx.size()
        if sequence > self.config["block_size"]:
            raise ValueError("Sequence exceeds model block size")
        positions = torch.arange(sequence, device=idx.device)
        x = self.token_embedding(idx) + self.position_embedding(positions)[None, :, :]
        for block in self.blocks:
            x = block(x)
        logits = self.output(self.ln_f(x))
        loss = None
        if targets is not None:
            if targets.size() != logits.size()[:2]:
                raise ValueError("Targets must have the same (batch, sequence) shape as logits")
            loss = nn.functional.cross_entropy(
                logits.reshape(-1, logits.size(-1)), targets.reshape(-1)
            )
        return logits, loss

    @torch.no_grad()
    def generate(self, idx, max_new_tokens, temperature=0.8):
        for _ in range(max_new_tokens):
            context = idx[:, -self.config["block_size"] :]
            logits, _ = self(context)
            logits = logits[:, -1, :] / max(temperature, 1e-6)
            probabilities = torch.softmax(logits, dim=-1)
            next_token = torch.multinomial(probabilities, num_samples=1)
            idx = torch.cat((idx, next_token), dim=1)
        return idx
