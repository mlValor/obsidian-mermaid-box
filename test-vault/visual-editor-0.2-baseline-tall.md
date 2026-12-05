# Visual Editor 0.2 Baseline: Tall Flowchart

Use this note to verify the canvas fit strategy. A tall standard `mermaid`
block should open in Fit Page mode without making the note excessively tall.
The toolbar can then switch to Fit Width or 1:1 and the canvas can be panned
vertically.

```mermaid
flowchart TD
    capture[Capture source] --> tokenize[Tokenize block]
    tokenize --> parse[Parse structure]
    parse --> validate[Validate candidate]
    validate --> map[Map SVG entities]
    map --> select[Select node or edge]
    select --> edit[Edit source ranges]
    edit --> preview[Preview candidate]
    preview --> commit[Write transaction]
    commit --> refresh[Refresh diagram]
    refresh --> verify[Verify round trip]
    verify --> done([Done])
```
