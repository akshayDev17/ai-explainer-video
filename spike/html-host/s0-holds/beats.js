/* PROTOTYPE - throwaway: copy of work/beats.js for the s0-holds spike */
window.NARRATION = {
 "voice": "Kore",
 "model": "gemini-3.8-flash-lite-tts",
 "lead": 0.6,
 "gap": 0.75,
 "tail": 1.6,
 "total": 717.880136,
 "note": "t0/t1 = spoken span in the full narration track (t0 includes lead); line start/end are seconds relative to the segment's t0 (wav start). absolute = t0 + line.start. windowStart/windowEnd tile 0..total (window = t0-lead .. next t0-lead).",
 "segments": [
  {
   "key": "s0",
   "t0": 0.6,
   "t1": 91.02,
   "windowStart": 0,
   "windowEnd": 91.17,
   "duration": 90.42,
   "lines": [
    {
     "index": 0,
     "text": "In week two of PartSight, the inspection line of a factory called Halden Works, the team at station one wanted a baseline by Friday.",
     "start": 0.1,
     "end": 8.6
    },
    {
     "index": 1,
     "text": "A model is a program that reads a picture and outputs a decision: here, pass, rework or scrap.",
     "start": 9.3,
     "end": 16.8
    },
    {
     "index": 2,
     "text": "A baseline is a first, simple model that every later model must beat.",
     "start": 17.9,
     "end": 23.4
    },
    {
     "index": 3,
     "text": "Station one is a camera that photographs one aluminium housing at a time: a metal casing made by pouring molten aluminium into a mould.",
     "start": 24.4,
     "end": 33.4
    },
    {
     "index": 4,
     "text": "Each photo is a grid of pixels, where a pixel is one dot of the grid holding one brightness number.",
     "start": 34.3,
     "end": 40.8
    },
    {
     "index": 5,
     "text": "This grid is two thousand forty-eight rows by two thousand four hundred forty-eight columns: about five million pixels.",
     "start": 41.6,
     "end": 49.6
    },
    {
     "index": 6,
     "text": "The team borrowed a recipe made for ordinary photos: shrink every picture to two hundred twenty-four by two hundred twenty-four pixels, then report accuracy, the share of parts the model got right.",
     "start": 50.5,
     "end": 63.3
    },
    {
     "index": 7,
     "text": "The report said ninety-nine point four percent.",
     "start": 63.9,
     "end": 66.7
    },
    {
     "index": 8,
     "text": "Then a customer sent back a pallet, a wooden platform stacked with finished housings, every one scratched, and every one had passed station one.",
     "start": 67.6,
     "end": 78.4
    },
    {
     "index": 9,
     "text": "Two questions had never been asked.",
     "start": 79.4,
     "end": 81.2
    },
    {
     "index": 10,
     "text": "What is a picture, to a computer?",
     "start": 81.9,
     "end": 84.2
    },
    {
     "index": 11,
     "text": "And what exactly must this station decide?",
     "start": 85,
     "end": 87.8
    },
    {
     "index": 12,
     "text": "The next minutes answer both.",
     "start": 88.5,
     "end": 90.4
    }
   ]
  },
  {
   "key": "s1",
   "t0": 91.77,
   "t1": 339.36,
   "windowStart": 91.17,
   "windowEnd": 339.51,
   "duration": 247.59,
   "lines": [
    {
     "index": 0,
     "text": "Start with the simplest camera there is: a box with a tiny hole.",
     "start": 0.13,
     "end": 5.73
    },
    {
     "index": 1,
     "text": "Inside the back wall sits the sensor, a chip that measures light.",
     "start": 6.73,
     "end": 11.03
    },
    {
     "index": 2,
     "text": "Light leaves every point of the part in straight lines, and only one line from each point goes through the hole.",
     "start": 12.23,
     "end": 19.23
    },
    {
     "index": 3,
     "text": "Take one point on the part.",
     "start": 20.63,
     "end": 22.13
    },
    {
     "index": 4,
     "text": "It sits a height X above the middle line, and a distance Z in front of the hole.",
     "start": 22.83,
     "end": 28.83
    },
    {
     "index": 5,
     "text": "Behind the hole the light lands on the sensor, and the picture there is upside down.",
     "start": 30.03,
     "end": 35.03
    },
    {
     "index": 6,
     "text": "To avoid the flip, we pretend the picture is drawn on a plane in front of the hole, at a distance f from it.",
     "start": 36.33,
     "end": 43.23
    },
    {
     "index": 7,
     "text": "That distance f is called the focal length.",
     "start": 43.73,
     "end": 46.23
    },
    {
     "index": 8,
     "text": "The same ray crosses this plane at a height x.",
     "start": 47.23,
     "end": 50.23
    },
    {
     "index": 9,
     "text": "Now look at two triangles that share the corner at the hole.",
     "start": 51.23,
     "end": 54.33
    },
    {
     "index": 10,
     "text": "The big one is Z long and X tall.",
     "start": 55.03,
     "end": 57.93
    },
    {
     "index": 11,
     "text": "The small one is f long and x tall.",
     "start": 58.73,
     "end": 61.33
    },
    {
     "index": 12,
     "text": "They have the same shape, only different sizes, so their sides keep the same ratio: x over f equals X over Z.",
     "start": 62.23,
     "end": 71.33
    },
    {
     "index": 13,
     "text": "Multiply both sides by f, and x equals f times X over Z.",
     "start": 72.53,
     "end": 77.53
    },
    {
     "index": 14,
     "text": "Two things follow.",
     "start": 78.73,
     "end": 79.63
    },
    {
     "index": 15,
     "text": "First, double X and double Z together, and the ratio does not change, so the point lands on the very same spot.",
     "start": 80.03,
     "end": 87.43
    },
    {
     "index": 16,
     "text": "One picture cannot tell a small near thing from a large far one.",
     "start": 88.53,
     "end": 93.43
    },
    {
     "index": 17,
     "text": "Depth is lost.",
     "start": 93.93,
     "end": 94.73
    },
    {
     "index": 18,
     "text": "Second, take a bar of length S facing the camera at distance Z.",
     "start": 95.83,
     "end": 100.23
    },
    {
     "index": 19,
     "text": "Its picture is f times S over Z long.",
     "start": 101.23,
     "end": 105.33
    },
    {
     "index": 20,
     "text": "Twice as far, half the size.",
     "start": 105.93,
     "end": 107.63
    },
    {
     "index": 21,
     "text": "Now flip the question.",
     "start": 109.03,
     "end": 110.13
    },
    {
     "index": 22,
     "text": "The sensor is a grid of pixels.",
     "start": 111.03,
     "end": 113.23
    },
    {
     "index": 23,
     "text": "Each pixel is one tiny light-measuring spot, and the pixel pitch p is the width of one spot.",
     "start": 113.73,
     "end": 120.53
    },
    {
     "index": 24,
     "text": "For station one, p is three point four five micrometres.",
     "start": 121.03,
     "end": 124.83
    },
    {
     "index": 25,
     "text": "A micrometre is a thousandth of a millimetre, so p is zero point zero zero three four five millimetres.",
     "start": 125.33,
     "end": 131.73
    },
    {
     "index": 26,
     "text": "Make the picture exactly one pixel long, and solve for S.",
     "start": 132.83,
     "end": 136.23
    },
    {
     "index": 27,
     "text": "S equals p times Z over f.",
     "start": 136.93,
     "end": 140.03
    },
    {
     "index": 28,
     "text": "That is the patch of metal one pixel sees.",
     "start": 141.23,
     "end": 143.53
    },
    {
     "index": 29,
     "text": "Call it g.",
     "start": 144.13,
     "end": 144.83
    },
    {
     "index": 30,
     "text": "A real camera uses a lens, because a bare hole lets in too little light.",
     "start": 146.03,
     "end": 150.33
    },
    {
     "index": 31,
     "text": "A lens gathers light through a wide opening and bends it, so that each point of the part is focused sharply onto one spot of the sensor.",
     "start": 151.13,
     "end": 159.43
    },
    {
     "index": 32,
     "text": "The lens has its own focal length, call it capital F, set by how strongly it bends light.",
     "start": 160.13,
     "end": 167.33
    },
    {
     "index": 33,
     "text": "For the picture to be sharp, the sensor must sit at one particular distance behind the lens.",
     "start": 168.13,
     "end": 173.93
    },
    {
     "index": 34,
     "text": "Call that distance b.",
     "start": 174.53,
     "end": 176.23
    },
    {
     "index": 35,
     "text": "It plays the role that f played for the hole, so in every formula above we replace f with b.",
     "start": 176.83,
     "end": 184.23
    },
    {
     "index": 36,
     "text": "Lowercase f belonged to the bare hole.",
     "start": 185.03,
     "end": 187.43
    },
    {
     "index": 37,
     "text": "Capital F belongs to the lens.",
     "start": 187.73,
     "end": 190.03
    },
    {
     "index": 38,
     "text": "And b is neither of them.",
     "start": 190.53,
     "end": 192.23
    },
    {
     "index": 39,
     "text": "A thin lens obeys one rule: one over Z, plus one over b, equals one over F.",
     "start": 193.23,
     "end": 201.43
    },
    {
     "index": 40,
     "text": "That rule comes from the shape of the lens, so we take it as given.",
     "start": 202.23,
     "end": 206.03
    },
    {
     "index": 41,
     "text": "Solve it for b: b equals Z times F, over Z minus F.",
     "start": 206.73,
     "end": 212.53
    },
    {
     "index": 42,
     "text": "Station one: a lens with F of twenty-five millimetres, the part Z equals four hundred millimetres away.",
     "start": 213.53,
     "end": 221.33
    },
    {
     "index": 43,
     "text": "b is four hundred times twenty-five, over three hundred seventy-five: twenty-six point six seven millimetres.",
     "start": 222.03,
     "end": 228.93
    },
    {
     "index": 44,
     "text": "Then g is p times Z over b: zero point zero zero three four five times four hundred, over twenty-six point six seven, which is zero point zero five one seven five millimetres.",
     "start": 229.83,
     "end": 243.53
    },
    {
     "index": 45,
     "text": "About fifty-two micrometres of metal per pixel.",
     "start": 244.23,
     "end": 247.53
    }
   ]
  },
  {
   "key": "s1b",
   "t0": 340.11,
   "t1": 478.74,
   "windowStart": 339.51,
   "windowEnd": 478.89,
   "duration": 138.63,
   "lines": [
    {
     "index": 0,
     "text": "Now we can turn pixels into millimetres, using zero point zero five one seven five millimetres per pixel.",
     "start": 0,
     "end": 7.49
    },
    {
     "index": 1,
     "text": "Across the picture: two thousand four hundred forty-eight pixels times zero point zero five one seven five is a hundred twenty-six point seven millimetres.",
     "start": 8.49,
     "end": 19.39
    },
    {
     "index": 2,
     "text": "Down: two thousand forty-eight times zero point zero five one seven five is a hundred six millimetres.",
     "start": 19.99,
     "end": 27.69
    },
    {
     "index": 3,
     "text": "One picture covers a window of about a hundred twenty-seven by a hundred six millimetres: a whole housing.",
     "start": 28.39,
     "end": 35.19
    },
    {
     "index": 4,
     "text": "A scratch two to three pixels wide is two to three times zero point zero five one seven five: zero point one zero to zero point one six millimetres.",
     "start": 36.09,
     "end": 47.69
    },
    {
     "index": 5,
     "text": "The scrap rule says a defect bigger than two square millimetres on a sealing face scraps the part.",
     "start": 48.79,
     "end": 54.89
    },
    {
     "index": 6,
     "text": "Square millimetres: an area, not a length.",
     "start": 55.59,
     "end": 58.39
    },
    {
     "index": 7,
     "text": "So we need the area one pixel covers: zero point zero five one seven five times zero point zero five one seven five, which is zero point zero zero two six eight square millimetres.",
     "start": 59.09,
     "end": 72.29
    },
    {
     "index": 8,
     "text": "Two divided by that is about seven hundred forty-seven pixels.",
     "start": 72.79,
     "end": 76.89
    },
    {
     "index": 9,
     "text": "So the scrap limit is seven hundred forty-seven pixels, in any shape.",
     "start": 77.49,
     "end": 82.49
    },
    {
     "index": 10,
     "text": "To picture it, a square of that area has a side equal to the square root of seven hundred forty-seven, which is about twenty-seven point three pixels.",
     "start": 83.09,
     "end": 92.09
    },
    {
     "index": 11,
     "text": "That is why we say the scrap limit is about a twenty-seven-pixel square.",
     "start": 92.69,
     "end": 96.69
    },
    {
     "index": 12,
     "text": "One more effect.",
     "start": 97.69,
     "end": 98.49
    },
    {
     "index": 13,
     "text": "A taller housing variant sits five millimetres closer to the camera, so Z drops from four hundred to three hundred ninety-five millimetres.",
     "start": 98.99,
     "end": 108.59
    },
    {
     "index": 14,
     "text": "Size in the picture goes as one over Z: twice as far, half the size, as we derived.",
     "start": 109.29,
     "end": 115.09
    },
    {
     "index": 15,
     "text": "So a part that is closer looks four hundred over three hundred ninety-five bigger: one point zero one two seven, which is one point three percent.",
     "start": 115.89,
     "end": 125.29
    },
    {
     "index": 16,
     "text": "Each pixel now covers one point three percent less metal, and areas change by the square of that, about two point six percent.",
     "start": 126.19,
     "end": 133.19
    },
    {
     "index": 17,
     "text": "Every measurement taken from pixels has to remember how far the part was.",
     "start": 134.09,
     "end": 138.59
    }
   ]
  },
  {
   "key": "s2",
   "t0": 479.49,
   "t1": 716.28,
   "windowStart": 478.89,
   "windowEnd": 717.88,
   "duration": 236.79,
   "lines": [
    {
     "index": 0,
     "text": "Next: what is a pixel, exactly?",
     "start": 0.01,
     "end": 2.81
    },
    {
     "index": 1,
     "text": "Not a little square of colour.",
     "start": 3.61,
     "end": 5.01
    },
    {
     "index": 2,
     "text": "A pixel is one measurement of the light, taken at one spot.",
     "start": 5.71,
     "end": 10.11
    },
    {
     "index": 3,
     "text": "The sensor measures at evenly spaced spots, one every pixel pitch.",
     "start": 10.81,
     "end": 15.71
    },
    {
     "index": 4,
     "text": "Picture a pattern of thin stripes repeating every P pixels, like the pickets of a fence seen from far away: P is the gap from one picket to the next, counted in pixels.",
     "start": 16.41,
     "end": 29.11
    },
    {
     "index": 5,
     "text": "If P is big, the measurements capture the stripes.",
     "start": 29.91,
     "end": 33.21
    },
    {
     "index": 6,
     "text": "If P is less than two, the spots are too far apart to keep up.",
     "start": 33.71,
     "end": 38.01
    },
    {
     "index": 7,
     "text": "They catch some stripes and miss others, and what they show looks like wider stripes that were never there.",
     "start": 38.61,
     "end": 44.71
    },
    {
     "index": 8,
     "text": "That false pattern is called aliasing.",
     "start": 45.41,
     "end": 47.91
    },
    {
     "index": 9,
     "text": "For example, stripes repeating every one point two five pixels are zero point eight stripes per pixel.",
     "start": 48.51,
     "end": 55.81
    },
    {
     "index": 10,
     "text": "One measurement per pixel cannot tell zero point eight stripes per pixel from zero point eight minus one, which is minus zero point two: a pattern of zero point two stripes per pixel, one stripe every five pixels.",
     "start": 56.51,
     "end": 70.51
    },
    {
     "index": 11,
     "text": "The rule: you need at least two measurements per repeat, one on a bright stripe and one on the dark gap.",
     "start": 71.31,
     "end": 78.11
    },
    {
     "index": 12,
     "text": "With fewer, you cannot tell stripes from gaps.",
     "start": 78.71,
     "end": 81.51
    },
    {
     "index": 13,
     "text": "With one measurement per pixel, the finest pattern you can see repeats every two pixels.",
     "start": 82.31,
     "end": 87.61
    },
    {
     "index": 14,
     "text": "That limit is called the Nyquist limit.",
     "start": 88.11,
     "end": 90.31
    },
    {
     "index": 15,
     "text": "Now shrinking.",
     "start": 91.21,
     "end": 91.81
    },
    {
     "index": 16,
     "text": "The simplest way to shrink a picture by eight is to keep one pixel in every eight and throw the rest away.",
     "start": 92.81,
     "end": 99.11
    },
    {
     "index": 17,
     "text": "Number the pixels zero, one, two, and so on.",
     "start": 99.81,
     "end": 102.31
    },
    {
     "index": 18,
     "text": "Keep zero, eight, sixteen.",
     "start": 103.11,
     "end": 105.41
    },
    {
     "index": 19,
     "text": "The pixels in between never reach the model.",
     "start": 106.11,
     "end": 108.61
    },
    {
     "index": 20,
     "text": "That is called nearest-neighbour resizing, or decimation.",
     "start": 109.01,
     "end": 112.61
    },
    {
     "index": 21,
     "text": "The kept pixels are now eight apart, so any pattern repeating faster than every sixteen pixels now aliases.",
     "start": 113.31,
     "end": 121.01
    },
    {
     "index": 22,
     "text": "A scratch is two and a half pixels wide.",
     "start": 122.01,
     "end": 124.51
    },
    {
     "index": 23,
     "text": "It can land anywhere within an eight-pixel stretch.",
     "start": 125.11,
     "end": 128.01
    },
    {
     "index": 24,
     "text": "A kept pixel sees the scratch only if the scratch covers that pixel.",
     "start": 128.71,
     "end": 132.71
    },
    {
     "index": 25,
     "text": "Across all the places it can land, the scratch is visible in three and a half out of eight, forty-four percent, and at full strength in one and a half out of eight, nineteen percent.",
     "start": 133.41,
     "end": 144.41
    },
    {
     "index": 26,
     "text": "In the rest it vanishes.",
     "start": 145.01,
     "end": 146.51
    },
    {
     "index": 27,
     "text": "The alternative is to average each block of eight pixels and keep the average.",
     "start": 147.11,
     "end": 152.21
    },
    {
     "index": 28,
     "text": "That is called area resampling.",
     "start": 153.01,
     "end": 155.31
    },
    {
     "index": 29,
     "text": "Now the scratch is always there, but its strength falls to between sixteen and thirty-one percent of the original, and its width is gone.",
     "start": 156.31,
     "end": 166.41
    },
    {
     "index": 30,
     "text": "A scratch two pixels wide and a burr edge three pixels wide now look alike.",
     "start": 167.11,
     "end": 172.11
    },
    {
     "index": 31,
     "text": "A burr is a tiny ridge of leftover metal on an edge.",
     "start": 172.81,
     "end": 176.21
    },
    {
     "index": 32,
     "text": "The week-two recipe shrank two thousand forty-eight rows to two hundred twenty-four.",
     "start": 177.11,
     "end": 184.61
    },
    {
     "index": 33,
     "text": "Two thousand forty-eight divided by two hundred twenty-four is nine point one four, so it kept about one row in nine.",
     "start": 184.61,
     "end": 191.61
    },
    {
     "index": 34,
     "text": "A scratch of width w survives a shrink by D with chance w plus one, over D.",
     "start": 192.41,
     "end": 199.31
    },
    {
     "index": 35,
     "text": "Here that is three and a half over nine point one four: thirty-eight percent.",
     "start": 200.01,
     "end": 205.01
    },
    {
     "index": 36,
     "text": "So in about six placements out of ten, sixty-two percent, the scratch fell between the rows it kept.",
     "start": 205.81,
     "end": 212.01
    },
    {
     "index": 37,
     "text": "The model was told the picture was scratched, and shown a clean one.",
     "start": 212.91,
     "end": 216.31
    },
    {
     "index": 38,
     "text": "So station one keeps full resolution.",
     "start": 216.91,
     "end": 219.51
    },
    {
     "index": 39,
     "text": "If the computer cannot process the whole picture at once, it cuts it into tiles and processes the tiles one by one, so every pixel is still used: each tile is full resolution, and the model sees all the tiles in turn.",
     "start": 220.21,
     "end": 235.01
    },
    {
     "index": 40,
     "text": "Never shrink.",
     "start": 235.81,
     "end": 236.81
    }
   ]
  }
 ]
};
