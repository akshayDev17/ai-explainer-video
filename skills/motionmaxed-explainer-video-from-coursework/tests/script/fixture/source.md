# A small course on convolution

Notes before the section, not narrated.

## Why stacks of small kernels

One 3×3 layer sees 3 pixels per axis. A second 3×3 layer stacked on it sees 5 pixels, and a third sees 7.
Each layer adds 2 pixels to what the stack sees.

One 7×7 layer from 64 to 64 channels has 200,704 weights.
Three 3×3 layers have 110,592 weights, 55% of the large layer's.

Simonyan and Zisserman built networks from 3×3 kernels in 2015 [simonyan2015vgg].

---

Text after the section, not narrated.
