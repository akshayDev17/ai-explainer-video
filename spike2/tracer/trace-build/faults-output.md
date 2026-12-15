### a1 added untraceable claim (42 percent, 17,000) in segment 13
exit code 1 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 412, ADDED 1, WEAK 30, LABEL 1, UNTRACED 2; needs-agent sentences 54
UNTRACED 13.3 'forty-two' = 42
UNTRACED 13.3 'seventeen thousand' = 17000
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.3 spoken='forty-two' value=42 -> UNTRACED / None; no candidate source line
  mention 13.3 spoken='seventeen thousand' value=17000 -> UNTRACED / None; no candidate source line

### a2 added claim with a size not in the source (13 by 13), segment 13
exit code 1 (1 = a flag was raised)
```
trace_build: 213 sentences, 445 mentions, TRACED 412, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 13.3 'thirteen by thirteen' = 13
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.3 spoken='thirteen by thirteen' value=13x13 -> UNTRACED / None; no candidate source line

### a3 an ADDED-row number (112, row A35) said in segment 36, where A35 applies
exit code 0 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 413, ADDED 2, WEAK 30, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 36.7 spoken='one hundred twelve by one hundred twelve' value=112x112 -> ADDED / ADDED:external-fact; no candidate source line

### a4 the same sentence in segment 13, where no ADDED row carries it
exit code 1 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 413, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 13.3 'one hundred twelve by one hundred twelve' = 112
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.3 spoken='one hundred twelve by one hundred twelve' value=112x112 -> UNTRACED / None; no candidate source line

### b1 36,864 -> 36,684 (first occurrence, segment 12)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 12.3 'thirty-six thousand, six hundred eighty-four' = 36684
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 12.3 spoken='thirty-six thousand, six hundred eighty-four' value=36684 -> UNTRACED / None; no candidate source line

### b2 14.8 -> 14.9 (segment 5)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 05.6 'fourteen point nine' = 14.9
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 05.6 spoken='fourteen point nine' value=14.9 -> UNTRACED / None; no candidate source line

### b3 11x11 -> 11x17 (segment 1)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 412, ADDED 1, WEAK 29, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 01.2 'eleven by seventeen' = 11
open for the agent: 54 sentences, 30 number mentions (0 decisions loaded)
```
  mention 01.2 spoken='eleven by seventeen' value=11x17 -> UNTRACED / None; no candidate source line

### b4 55 percent -> 56 percent (segment 13)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 13.2 'fifty-six' = 56
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 13.2 spoken='fifty-six' value=56 -> UNTRACED / None; no candidate source line

### b5 144 million -> 143 million (segment 7)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 07.6 'one hundred forty-three million' = 143000000
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 07.6 spoken='one hundred forty-three million' value=143000000 -> UNTRACED / None; no candidate source line

### b6 7.3 -> 7.8 (segment 35)
exit code 1 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 30, LABEL 1, UNTRACED 1; needs-agent sentences 54
UNTRACED 35.3 'seven point eight' = 7.8
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 35.3 spoken='seven point eight' value=7.8 -> UNTRACED / None; no candidate source line

### b7 'eleven to nineteen weight layers' -> 'eleven to sixteen' (16 is on the same source line, as VGG-16) (segment 7)
exit code 0 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 412, ADDED 1, WEAK 30, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 07.5 spoken='sixteen' value=16 -> TRACED / exact; best source line 257: ......E run from 11 to 19 weight layers; D is VGG-16 and E...
  (exit code 0, nothing UNTRACED: the edited number exists in the section, so a substitution by another number from the section is invisible to a value check; only the WEAK count can move, see the header line)

### b8 'stride four' -> 'stride five' in segment 4 (5 is elsewhere in the section)
exit code 0 (1 = a flag was raised)
```
trace_build: 212 sentences, 444 mentions, TRACED 411, ADDED 1, WEAK 31, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 32 number mentions (0 decisions loaded)
```
  mention 04.3 spoken='five' value=5 -> WEAK / exact; best source line 249: ......heir single model beat AlexNet's by 1.7% top-5 on the...
  (exit code 0, nothing UNTRACED: the edited number exists in the section, so a substitution by another number from the section is invisible to a value check; only the WEAK count can move, see the header line)

### c1 correctly spoken 'eleven by eleven', 'seven by seven' (extra sentence, segment 1)
exit code 0 (1 = a flag was raised)
```
trace_build: 213 sentences, 446 mentions, TRACED 414, ADDED 1, WEAK 30, LABEL 1, UNTRACED 0; needs-agent sentences 54
open for the agent: 54 sentences, 31 number mentions (0 decisions loaded)
```
  mention 01.7 spoken='eleven by eleven' value=11x11 -> TRACED / spoken-form-normalised; best source line 239: ...AlexNet's first layer used 11×11 kernels at stride 4. Did a network need larg...
  mention 01.7 spoken='seven by seven' value=7x7 -> TRACED / spoken-form-normalised; best source line 248: ......uced the 1st layer filter size from 11x11 to 7x7" and "made the stride of the...

