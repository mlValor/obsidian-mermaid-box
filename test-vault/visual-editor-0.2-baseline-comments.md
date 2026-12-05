# Visual Editor 0.2 Baseline: Comments and Blank Lines

This fixture keeps Mermaid comments and blank lines in the source. Exact CRLF
and trailing-whitespace byte variants live in
`visual-editor-0.2-baseline-variants.json` so the repository itself never
contains trailing whitespace.

```mermaid
%% Leading comment
flowchart LR

    alpha[Alpha] --> beta[Beta]

    %% Comment between edges
    beta --> gamma[Gamma]
```