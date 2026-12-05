<!-- mermaid-box-test: expected-invalid -->

# Visual Editor 0.2 Baseline: Invalid Blocks

Every Mermaid block in this note is intentionally invalid. The test runner
must confirm that each block is rejected without treating this note as a
regression.

```mermaid

```

```mermaid
flowchart TD
    alpha[Unclosed label
```

```mermaid
flowchart TD
    alpha[Alpha] -->
```

```mermaid
not-a-mermaid-diagram
    alpha --> beta
```