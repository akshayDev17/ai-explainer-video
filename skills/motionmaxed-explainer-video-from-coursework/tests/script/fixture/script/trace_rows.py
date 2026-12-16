# T = [(id, first_line, last_line, literal quote of the source lines, kind)]
# A = [(id, type, claim, basis, [numbers])]
T = [
 ("T0", 5, 5, "## Why stacks of small kernels", "heading"),
 ("T1", 7, 7, "One 3×3 layer sees 3 pixels per axis.", "number"),
 ("T2", 7, 7, "A second 3×3 layer stacked on it sees 5 pixels, and a third sees 7.", "number"),
 ("T3", 8, 8, "Each layer adds 2 pixels to what the stack sees", "number"),
 ("T4", 10, 10, "One 7×7 layer from 64 to 64 channels has 200,704 weights.", "number"),
 ("T5", 11, 11, "Three 3×3 layers have 110,592 weights", "number"),
 ("T6", 11, 11, "55% of the large layer's", "number"),
 ("T7", 13, 13, "Simonyan and Zisserman built networks from 3×3 kernels in 2015", "number"),
]
A = [
 ("A1", "framing", "Hook question: one big filter or a stack of small ones.", "rhetorical question built on T1 to T6; adds no fact", []),
 ("A2", "arithmetic", "The difference 200,704 minus 110,592 is 90,112 weights; 110,592 over 200,704 is 55 percent when rounded.", "arithmetic on T4 and T5, recomputed in numbers.log", [90112, 200704, 110592, 55]),
 ("A3", "gloss", "A pixel is one dot of the image.", "general-knowledge definition", []),
]
