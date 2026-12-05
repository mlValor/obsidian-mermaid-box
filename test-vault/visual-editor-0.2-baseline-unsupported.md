# Visual Editor 0.2 Baseline: Supported Render, Unsupported Editing

This diagram is valid Mermaid and must keep rendering in MermaidBox. For the
`0.2.0` structural editor it is intentionally outside the editable whitelist
because it contains an init directive, a subgraph, and class definitions.

```mermaid
%%{init: {"theme": "neutral"}}%%
flowchart TB
    subgraph group[Grouped workflow]
        alpha[Alpha] --> beta[Beta]
    end

    classDef accent fill:#2f81f7,color:#ffffff
    class alpha accent
```