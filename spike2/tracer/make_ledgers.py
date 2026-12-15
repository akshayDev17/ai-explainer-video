#!/usr/bin/env python3
# PROTOTYPE - throwaway. Writes coverage-ledger.md and added-claims.md from the hand-written item list below
# plus the mechanical sentence->segment map. Usage: make_ledgers.py <scriptdir> <outdir>
import sys, json, os
sys.path.insert(0, os.path.dirname(__file__))
import trace_rows
sd, od = sys.argv[1:3]
S = json.load(open(f"{sd}/sentences.json")); M = json.load(open(f"{sd}/segments/segments.json"))
seg_of = {}  # (p, s) -> segment key
byp = {}
for m in M: byp.setdefault(m["paragraph"], []).append(m)
for s in S:
    for m in byp[s["p"]]:
        if s["text"] in m["text"]: seg_of[(s["p"], s["s"])] = m["key"]; break
def segs_for(tags):
    ks = sorted({seg_of[(s["p"], s["s"])] for s in S if any(t in s["tags"] for t in tags)})
    return ", ".join(k.replace("m08s3-", "") for k in ks) or "NONE"
def compress(tags): return ",".join(tags)

# (source lines, kind, item, [T or A ids]) ; ids empty -> explicit omission, reason in last field
ITEMS = [
 ("237", "heading", "## 3 · ZFNet and VGG: smaller kernels, more depth (spoken as the video's opening sentence)", ["T84"]),
 ("239-240", "question", "opening question: do networks need large kernels to see far, or can small stacks see as far for less", ["T01","T02"]),
 ("242-244", "definition", "assumptions: stack of m stride-1 padding-1 3×3 convs, C in and out, ReLU each, biases excluded, single-layer alternative", ["T03","T04","T05","T06"]),
 ("246", "heading", "ZFNet: tuning by looking (spoken as 'ZFNet, which was made by tuning while looking')", ["T07"]),
 ("246-247", "claim", "Zeiler and Fergus visualised what AlexNet's layers responded to", ["T07"]),
 ("246", "pointer", "'(the method is M12's)'", "OMITTED: pointer to a later module of the course, no content of its own; the video has no later module to point at"),
 ("247-248", "quote", "layer 2 shows aliasing artifacts caused by the large stride 4 in layer 1", ["T08"]),
 ("248-249", "quote+number", "first-layer filter 11x11 -> 7x7; stride 4 -> 2", ["T09","T10"]),
 ("249-250", "number", "single model beat AlexNet by 1.7% top-5; ensemble 14.8%", ["T11"]),
 ("250-251", "claim", "aliasing is the sampling argument seen in a trained network; a stride-4 layer subsamples whatever its 11×11 filters pass", ["T12"]),
 ("250,263,266,267,286,288,..", "citation key", "bracketed bibliography keys [zeiler2014visualizing], [simonyan2015vgg], [szegedy2016inceptionv3], [glorot2010init]", "OMITTED as text: keys are for readers; the attribution is spoken by author name instead (Zeiler and Fergus, Simonyan and Zisserman, Szegedy and colleagues, Glorot and Bengio)"),
 ("253", "heading", "VGG's template", ["T13"]),
 ("253-254", "claim+quote", "every convolution 3×3, stride 1, padding 1; downsample only by 2×2 stride-2 max-pooling", ["T13","T14","T15"]),
 ("255", "number", "five stages of 64, 128, 256, 512, 512 channels, a pool after each", ["T16"]),
 ("255-257", "quote", "head: three FC layers, 4096, 4096, 1000-way", ["T17"]),
 ("257-258", "numbers", "configurations A to E: 11 to 19 weight layers; D=VGG-16, E=VGG-19, 138 and 144 million parameters", ["T18","T19"]),
 ("260", "heading", "Derivation: why three 3×3 layers beat one 7×7", ["T20"]),
 ("260-262", "claim", "VGG's bet; two conditions (see as far, cost no more); the 3-vs-1 case at 64 channels", ["T20","T21","T22"]),
 ("264-266", "worked example", "step 1: receptive field 3, 5, 7", ["T23"]),
 ("266-267", "formula", "each layer adds (3-1)*1 = 2; R = 1 + 2m", ["T24"]),
 ("267-268", "quote", "VGG: two 3×3 -> 5×5, three -> 7×7", ["T25"]),
 ("269-271", "worked example", "step 2: 9*64*64 = 36,864; three = 110,592; 7×7 = 200,704; 90,112 fewer; 55%", ["T26","T27","T28","T29"]),
 ("272-274", "formula", "step 3: 9C^2, 9mC^2, (2m+1)^2 C^2; C^2 cancels", ["T30","T31","T32"]),
 ("276-279", "formula", "equation (5): rho(m) = 9m/(2m+1)^2; rho(2)=18/25=0.72; rho(3)=27/49≈0.551", ["T33"]),
 ("281-282", "claim", "step 4: MAC ratio equals the weight ratio because each weight is used HW times", ["T34"]),
 ("283-286", "proof", "step 5: below 1 for m>=2 via (4m-1)(m-1)>0; falling via 4m^2+4m-1>0; cost linear vs area", ["T35","T36","T37"]),
 ("285-286", "code ref", "'(small_kernels.py tabulates m = 1, ..., 5)'", "OMITTED: names a script file that is not part of the narrated material; the identities are re-verified in Python in numbers.log instead"),
 ("288-290", "numbers", "VGG: 27C^2 vs 49C^2, 81% more; m=2 saving 28% (Szegedy: relative gain of 28%)", ["T38","T39"]),
 ("292-293", "numbers", "unequal width: 18CC', break-even C' = 25C/18 ≈ 1.39C", ["T40"]),
 ("293", "pointer", "'Section 6 meets a real case.'", "OMITTED: pointer to a later section of the module, no content of its own"),
 ("295-299", "claim+quote", "Nonlinearities: linear stack collapses to a restricted 7×7 filter; VGG's regularisation reading", ["T41","T42"]),
 ("301-303", "formula", "one 7×7 + ReLU = max(0, w·x + b): a single template", ["T43"]),
 ("305-308", "worked example", "the target: both edges fire, blank or one edge silent", ["T44","T45"]),
 ("310-315", "worked example", "a pair of 3×3 layers builds it: clipping c_i, u = ReLU(c1+c2-1.5); checks 0.5 and 0", ["T46","T47","T48","T49"]),
 ("317-323", "proof", "one template cannot: b<=0, w·x1>0, comparison with strength s", ["T50","T51","T52","T53","T54"]),
 ("325-331", "claim+quote", "clipping; pair beats 5×5 too; third layer for far edges; m ReLUs; VGG's three rectification layers; the stack wins twice", ["T55","T56","T57","T58","T59"]),
 ("333", "interview probe", "Derive probe and follow-up", ["T60"]),
 ("335-337", "quote+number", "VGG 5×5 control: top-1 error 7% higher (read as 7 points)", ["T61"]),
 ("337-338", "claim", "this module does not quote B's own error; size is large against 1-2 point ablations", ["T62"]),
 ("338-339", "claim", "the control changes three things at once", ["T63"]),
 ("340-341", "quote", "linear activation always inferior to ReLU (Inception v3 control)", ["T64"]),
 ("342-344", "quote", "configuration C beat B, D beat C; nonlinearity and spatial context", ["T65"]),
 ("346", "interview probe", "Defend probe 1 and follow-up", ["T66"]),
 ("348", "interview probe", "Defend probe 2 and follow-up", ["T67"]),
 ("350-353", "claim+quote", "LRN does not transfer; BN took over", ["T68","T69"]),
 ("354-355", "quote", "depth saturates at 19 layers; later module explains why", ["T70","T71"]),
 ("356-358", "quote", "initialisation from net A; Glorot & Bengio (2010)", ["T72"]),
 ("359-360", "numbers", "2–3 weeks on four Titan Black GPUs; second in ILSVRC-2014 with 7.3% from 7 models", ["T73","T74"]),
 ("362-365", "claim+numbers", "price of depth: m activation maps; 6,422,528 vs 3,913,728; memory follows map size", ["T75","T76","T77","T78"]),
 ("363,365,369", "code ref", "'(vgg16_accounting.py)', '(small_kernels.py)' and 'Check 3 counts it that way'", "OMITTED: file names and a course-internal check label are not narratable; the numbers they support are recomputed in Python in numbers.log"),
 ("367", "tradeoff entry", "Tradeoff (ledger entry M8-2): cost, accepted because, reverses if", ["T79"]),
 ("367", "label", "the ledger-entry id 'M8-2' and the phrase 'the ledger entry'", "OMITTED: course-internal bookkeeping label; the entry's content is narrated"),
 ("369", "worked example", "PartSight: station 2 stage 3, 128-channel first layer", ["T80"]),
 ("369", "numbers", "PartSight: 3,211,264 vs 1,769,472 weights; 13.2 vs 7.2 billion MACs", ["T81"]),
 ("369", "claim", "stride 1 inside stages, 2×2 pools, 2 at a time vs ZFNet's 4; reduces aliasing but does not remove it", ["T82","T83"]),
 ("369", "label", "'failure mode F8' tag", "OMITTED: course-internal catalogue code; the failure it names (small structures lost to stride, pooling or aliasing) is narrated in words"),
 ("371", "rule", "horizontal rule ---", "OMITTED: markdown separator"),
]
out = ["# Coverage ledger: README lines 237-372 (section 3, ZFNet and VGG)", "",
       "Item list from reading every line of lines 237-372; the segment column is filled mechanically from the final tags. Segment numbers are the `NN` in `m08s3-NN`. Process deviation, recorded: the item enumeration was done mentally before drafting, but this ledger FILE was generated after the narration draft, so it was not a written gate that preceded the writing.", "",
       "| source lines | kind | item | trace rows | narrated in segments |", "|---|---|---|---|---|"]
om = []
for ln, kind, item, ids in ITEMS:
    if isinstance(ids, str): om.append((ln, kind, item, ids)); out.append(f"| {ln} | {kind} | {item} | none | OMITTED (see below) |")
    else: out.append(f"| {ln} | {kind} | {item} | {compress(ids)} | {segs_for(ids)} |")
out += ["", "## Explicit omissions (every one has a reason; no silent drops)", "", "| source lines | kind | item | reason |", "|---|---|---|---|"]
out += [f"| {a} | {b} | {c} | {d} |" for a, b, c, d in om]
out += ["", "## Mechanical number audit", "", "`number-audit.tsv`: every numeric token of lines 237-372, classified SPOKEN, spoken elsewhere, module/section pointer, equation label or code span. Remaining one-off cases, resolved by hand:",
        "", "- list enumerators (`1.` to `5.` at lines 264, 269, 272, 281, 283): markup, spoken as 'Step one' to 'Step five'.",
        "- ordinals ('1st layer' lines 247-248): spoken as the word 'first'.", "- exponents `C^2`, `^2` (lines 272-285): spoken as 'squared'.",
        "- 'top-1' and '1–2-point' (lines 335, 338): spoken as the words 'top-one' and 'one to two point' (hand-written number words are the checker's blind spot; reviewed by hand).",
        "- `m = 1, ..., 5` (line 286): belongs to the omitted `small_kernels.py` table reference.", "- 'Section 6' (line 293): the omitted pointer."]
open(f"{od}/coverage-ledger.md", "w").write("\n".join(out) + "\n")

ad = ["# ADDED claims: everything in the narration that is not in README section 3 (lines 237-372)", "",
      "Each sentence carrying an A tag is listed in trace-table.md. Rule: a reworded reason must not change the source's claim; an invented reason is rejected. Types: gloss (general-knowledge definition), reason (a reason the source implies), rewording (source claim in other words), cross-section (taken from another part of the same README, line cited), arithmetic (working shown for a number the source states or implies; recomputed in numbers.log), external-fact (outside the README).", "",
      "| id | type | claim | basis | segments |", "|---|---|---|---|---|"]
for aid, typ, txt, basis, nums in trace_rows.A: ad.append(f"| {aid} | {typ} | {txt} | {basis} | {segs_for([aid])} |")
ad += ["", "Also added, untagged because they carry no claim: connective sentences tagged `C` (signposts such as 'Check the cases.', 'Here is why.'), and the ordinal labels First/Second/Third/Fourth that number the four bullets of 'What else VGG settled'.",
       "", f"Counts: {len(trace_rows.A)} ADDED rows; by type: " + ", ".join(f"{t} {sum(1 for r in trace_rows.A if r[1] == t)}" for t in sorted({r[1] for r in trace_rows.A})) + "."]
open(f"{od}/added-claims.md", "w").write("\n".join(ad) + "\n")
print("ledgers written; omissions:", len(om), "; items:", len(ITEMS))
