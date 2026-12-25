# Riyadh Drift

A drift game on real streets of Riyadh, by day and by night: King Fahd Road with its towers, the metro, Saudi traffic and police, and seven
more places.

![King Fahd Road in the menu](docs/menu.jpg)

## Install (Windows 10 or 11)

1. Open **Releases** on the right side of this page and download **RiyadhDrift-Windows.zip**.
2. Right-click the file, choose **Extract All**, and open the new folder.
3. Double-click **Install.cmd**. If Windows shows "Windows protected your PC", click **More info**, then **Run anyway**: the file is not signed.

"Riyadh Drift" is now on the Desktop, and the game starts. Nothing else to install, no administrator password, no internet while playing.
It uses Chrome or Edge, which is already on every Windows PC. The first start takes about 20 seconds, later ones are quicker.

- **Try it without installing:** double-click `Play.cmd` in the same folder.
- **Remove it:** double-click `Uninstall.cmd`.
- **Laptop:** plug in the charger. On a low battery Chrome shows only 30 pictures a second instead of 60, and the car feels rough.

### التثبيت
حمّل **RiyadhDrift-Windows.zip** من **Releases**، فك الضغط، واضغط مرتين على **Install.cmd**. بتلقى اللعبة على سطح المكتب.

## Keys

| Key | What it does |
|---|---|
| W or up arrow | gas |
| **S or down arrow** | **brake**; the car stays still while you hold it. Let go and press again for reverse |
| A D or left and right arrows | steer |
| **Space** | handbrake: with A or D **this starts the drift**, straight ahead it slows the car |
| N | day or night |
| H | horn |
| T | next music track |
| R | back to the street |
| C | camera: near, far, hood |
| M | sound on or off |
| Esc | pause and menu: street, car, colour, day or night, music and car volume |

A gamepad works too: right trigger gas, left trigger brake, left stick steering, A handbrake.

**Driving:** without Space the car holds the road. A short press of A or D moves it a little inside the lane, a longer press turns more.

**Drifting:** reach 50 to 70 km/h, turn, tap Space, keep the gas on and steer the other way a little. Points grow with the angle and the
speed. They are saved when you straighten up, and lost if you crash.

| ![An impatient driver behind](docs/impatient_driver.jpg) | ![Caught by the police](docs/police.jpg) |
|---|---|
| He flashes and wants the lane: move right | Drifting in front of the police |

## Cars

| Car | 0 to 100 km/h | Top speed |
|---|---|---|
| Shas (pickup) | 6.7 s | 167 km/h |
| Land Cruiser type | 5.7 s | 206 km/h |
| Sports car | 3.6 s | 282 km/h |
| Family sedan | 6.0 s | 214 km/h |
| Coupe | 4.4 s | 259 km/h |

All are tuned for drifting, so they are quicker than ordinary road cars.

## King Fahd Road
The whole road, from the Ministry of Interior in the south to north of Tamkeen Tower, with 50 landmarks and the metro.
- **Drivers:** the impatient one comes up behind you, flashes and wants the lane. Move right and he thanks you with his hazard lights.
  A small mirror shows him. Others are calm, lost, racing, or driving a taxi, a bus or a water truck.
- **Police:** patrols that see drifting, speeding, a red light, wrong-way driving or a hit and run come after you. For small things you
  get a warning: stop on the right. The five lights at the top show how serious it is. Run for long and the road ahead is blocked.
  Stay out of sight and they give up. The fines for drifting are the real ones; how a stop goes is a guess.
- **Metro:** Line 1 runs in the open along Olaya Street in the north, Lines 4 and 6 at KAFD. The timetable is a guess.

## Places
King Fahd Road, KAFD, Diriyah, Anas bin Malik, Olaya, Tahlia, the workshops and Boulevard. Small faults that wait: about 300 m of Anas bin
Malik has no traffic, on Boulevard some cars cross the edge of the fountain square, and in the workshops two directions share one line at five
spots. In front of some towers the car stops a little before the wall.
Al Masmak, the Edge of the World and the stadium car park are planned, not built.

## Your own music
Put your songs in `game/assets/music`. The file `README.md` in that folder says how, in three steps.

## What is real and what is not
- **Real:** the streets, their names, widths and lanes, the building outlines, and the places of the towers.
  Source: OpenStreetMap. Tower heights are published figures where they exist.
- **Estimated:** most other building heights, many shop fronts, trees, lamps and parked cars, and the sides of towers that no
  photo shows. Each file in `game/js/landmarks` says what was a guess.
- **King Fahd Road:** all bridge heights, the timetable of the metro, the fronts of some towers (Tawuniya, The Curves) and the KAFD mosque
  are estimates. Two open metro stations (SAB, Dr. Sulaiman Al Habib) follow the standard station design, no photo was found.
- **Invented:** the cars, the shop names, the number plates and the people. No real brands are used.
- Public photos were used to match the look. None of them is inside the game.

## For developers

A copy of this repository runs as it is: `Play.cmd` (or `npm start` inside `game/`) needs only [Node.js](https://nodejs.org) 22 or newer.
There is no build step. Run these inside `game/`:

| Command | What it does |
|---|---|
| `npm start` | serves the game at http://127.0.0.1:8777 |
| `node --test tests/*.test.js` | all tests: cars, streets, traffic, people, police, metro, sound |
| `LEVEL=diriyah node --test tests/street.test.js` | tests one street (walls, lanes, landmarks) |
| `uv run --with shapely --with numpy --with pillow python -X utf8 tools/map/build.py diriyah` | builds one street again from the map data; `check.py` in the same place tests it |
| `node tools/check.mjs steps.mjs outDir 1280x720 "?nofocus&dev&fixed&level=diriyah"` | plays the game in a hidden Chrome and takes pictures (server on port 8778 must run) |
| `python -X utf8 package/make_zip.py` | makes the ZIP for Releases |

How the parts fit together: [docs/HOW_IT_WORKS.md](docs/HOW_IT_WORKS.md).

## Credits
Map data © OpenStreetMap contributors, ODbL. three.js, Rapier, IBM Plex Sans Arabic. All licences: [LICENSES.md](LICENSES.md).
Cars, people, buildings, sounds and music were made for this game by code.
