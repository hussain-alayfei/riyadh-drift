// LEVEL=king_fahd node tools/check.mjs tools/bake.mjs OUTDIR 1280x720 "?nofocus&dev&fixed&level=king_fahd"
// photographs what the car mirrors at the start of the street, by day and by night, into levels/<id>/env_day.bin and env_night.bin.
// Run it again when that street changes.
import fs from 'node:fs'
export default async ({ js, wait, shot }) => {
  const dir = `levels/${process.env.LEVEL || '_test'}`; if (!fs.existsSync(dir)) throw new Error('no such level ' + dir)
  for (const [k, v] of [['day', 0], ['night', 1]]) { await js(`__APP__.setNight(${v}); __APP__.sim(0.05)`); await wait(300); const b = Buffer.from(await js('__APP__.bake()'), 'base64'); if (b.length !== 256 * 256 * 24) throw new Error(k + ' has the wrong size ' + b.length); fs.writeFileSync(`${dir}/env_${k}.bin`, b); console.log(k, b.length, 'bytes') }
}
