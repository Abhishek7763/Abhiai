# AbhiAI Runtime v2

The runtime separates task classification, token budgeting, model routing, provider execution and usage logging.

- Task analyzer chooses capabilities and complexity.
- Runtime chooses a preferred model group.
- Smart router ranks compatible models by group priority, model priority and health.
- A global capability fallback is used when the preferred group has no compatible model.
- Provider credentials remain server-only.
- Usage is recorded without exposing provider credentials.

The router is deliberately provider-agnostic so native adapters can be added later.
