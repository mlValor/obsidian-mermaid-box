# Visual Editor 0.2 Baseline: Simple Flowchart

Use this note in both Reading view and Live Preview. The same standard
`mermaid` block should render through MermaidBox with the bundled official
renderer, while the source edit entry remains available.

```mermaid
flowchart TD
    start([Start]) --> parse[Parse input]
    parse --> decision{Valid?}
    decision -->|Yes| done[Render diagram]
    decision -->|No| error[Show readable error]
```