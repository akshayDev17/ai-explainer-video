# Scene trace, segment m08s3-02 (what is on screen and where it comes from)

| On screen | Where | Source |
|---|---|---|
| `3 × 3` (slot "kernel", amber) | ledger slot 2 | narration line 2 "a kernel of size three by three" (trace-table T03, T13) |
| `1` (slot "stride") | ledger slot 3 | line 2 "a stride of one" (T03, T13) |
| `1` (slot "padding") | ledger slot 4 | line 2 "a padding of one" (T03, T14) |
| `m` (bracket, slot "layers") | line 1 | line 1 "call the number of layers in it m" (T03: "a stack is $m$ ... convolutions") |
| `C` (two stacks, slot "channels": "C in", "C out") | line 5 | line 5 "C channels coming in and C channels going out" |
| `none` (slot "pooling") | line 4 | line 4 "There is no pooling inside the stack" (T03 "no pooling inside") |
| words: the setting, layers, kernel, stride, padding, pooling, channels, convolution layers, extra pixels, input, output, in, out, pooling | labels | each is a word of the narration (setting, layers, kernel, stride, padding, pooling, channels, convolution layers, extra pixels, input, output, in, out); no word is added |
| the 5 x 4 map, the 22-cell ring, the 5 x 4 output, the 4 slabs | picture | not claims: inside `data-grid` or shapes without text; the ring is "a border of extra pixels" (line 3), its width is the one-cell arrow ("padding of one"); output = same size as input is the two equal arrows |
| digits not narrated | none | text-check: narrated numbers {1, 3}, dimension {3 × 3}, allow-list empty. Pixel greys carry no printed numbers |
