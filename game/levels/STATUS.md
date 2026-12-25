# Levels: what is ready

Written by `tools/map/status.py` (map worker). Every level is tested with `tools/map/check.py <id>`; "real" = from OpenStreetMap, "filled in" = plausible guess, marked in the data (`t: 0` buildings with a guessed height, `e: 1` shops and houses that are not on the map).

| Level | Tests | Cells | Map data on disk | Drivable area | Lanes | Buildings: real outline (height known / guessed) | Shops real / filled in | Parked cars, trees, palms, lamps (all filled in) |
|---|---|---|---|---|---|---|---|---|
| king_fahd | all passed, 18:21 | 210 | 33.7 MB | 15.23 km2 | 2275 | 5792 (67 / 5725) + 4 invented | 88 / 349 | 19124, 6624, 5236, 11189 |
| kafd | all passed, 18:17 | 26 | 2.6 MB | 1.45 km2 | 200 | 112 (22 / 90) | 1 / 19 | 1440, 780, 746, 988 |
| anas | 1 FAILED, 18:18 | 34 | 5.5 MB | 1.60 km2 | 245 | 2334 (1 / 2333) | 55 / 71 | 3025, 854, 293, 1504 |
| diriyah | all passed, 18:18 | 25 | 2.9 MB | 1.00 km2 | 61 | 228 (11 / 217) + 1621 invented | 0 / 4 | 496, 604, 2865, 351 |
| tahlia | all passed, 18:17 | 36 | 6.3 MB | 1.81 km2 | 208 | 1928 (24 / 1904) | 59 / 174 | 4061, 573, 724, 1681 |
| olaya | all passed, 18:17 | 16 | 2.6 MB | 0.76 km2 | 152 | 662 (9 / 653) | 9 / 38 | 1428, 306, 315, 691 |
| workshops | 1 FAILED, 18:19 | 24 | 4.2 MB | 1.35 km2 | 586 | 14 (0 / 14) + 1737 invented | 15 / 1635 | 3739, 773, 1, 2446 |
| boulevard | all passed, 18:18 | 29 | 3.3 MB | 1.42 km2 | 122 | 202 (5 / 197) + 373 invented | 44 / 243 | 1291, 648, 517, 1617 |
