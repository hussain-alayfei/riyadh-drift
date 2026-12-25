// node tools/map/lanes.mjs <file.json>: builds the traffic net with the game's own code and prints the lanes that no car can leave:
// [[x, y of the end, length], ...]
import { readFileSync } from 'node:fs'
import { buildNet } from '../../js/traffic.js'
const N = buildNet(JSON.parse(readFileSync(process.argv[2], 'utf8'))); console.log(JSON.stringify(N.shut || []))
