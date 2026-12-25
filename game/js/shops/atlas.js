// Where everything sits on the two painted sheets of the shops. Pure numbers: the geometry worker and the painter both read it.
export const SIZE = 2048
export const CELL = { // [x, y, w, h] in pixels from the top left
  goodsA: [0, 0, 512, 512], goodsB: [512, 0, 512, 512], fridge: [1024, 0, 512, 512], tools: [1536, 0, 512, 512],
  oilfloor: [0, 512, 512, 512], tile: [512, 512, 512, 512], wall: [1024, 512, 512, 512], stone: [1536, 512, 512, 512],
  coffee: [0, 1024, 512, 512], roll: [512, 1024, 256, 256], tread: [768, 1024, 256, 128], side: [768, 1152, 256, 256], rim: [1024, 1024, 256, 256], engine: [1280, 1024, 256, 256], ceil: [1536, 1024, 256, 256], wood: [1792, 1024, 256, 256],
  ac: [512, 1280, 256, 128], unit: [512, 1408, 256, 128],
  orange: [1024, 1280, 128, 128], apple: [1152, 1280, 128, 128], tomato: [1280, 1280, 128, 128], banana: [1408, 1280, 128, 128], cucumber: [1536, 1280, 128, 128], dates: [1664, 1280, 128, 128], menu: [1792, 1280, 256, 128],
  crate: [1024, 1408, 128, 128], water: [1152, 1408, 128, 128], card: [1280, 1408, 128, 128], drum: [1408, 1408, 128, 128], fan: [1536, 1408, 128, 128], poster: [1664, 1408, 128, 128], poster2: [1792, 1408, 128, 128], calendar: [1920, 1408, 128, 128],
  till: [0, 1536, 256, 256], espresso: [256, 1536, 256, 256], balancer: [512, 1536, 256, 256], drawers: [768, 1536, 256, 256], oils: [1024, 1536, 512, 256], hedge: [1536, 1536, 256, 256], freezer: [1792, 1536, 256, 256],
  offers: [0, 1792, 512, 256], plaster: [512, 1792, 256, 256], fabric: [768, 1792, 256, 256], cups: [1024, 1792, 256, 256], clutter: [1280, 1792, 512, 128], metal: [1280, 1920, 128, 128], hazard: [1408, 1920, 128, 128], plain: [1536, 1920, 128, 128], rubber: [1664, 1920, 128, 128], deck: [1792, 1792, 256, 256],
}
export const SIGNS = { w: 1024, h: 2048, row: 168, // twelve names, all invented
  workshop: [0, 1, 2], tyres: [3, 4, 5], market: [6, 7, 8], cafe: [9, 10, 11] }
/** colours of the board behind each name, linear rgb, for the band that runs on beside it */
export const BAND = [[0.72, 0.68, 0.55], [0.02, 0.09, 0.3], [0.55, 0.36, 0.02], [0.62, 0.44, 0.01], [0.42, 0.015, 0.012], [0.02, 0.022, 0.026], [0.012, 0.16, 0.055], [0.5, 0.02, 0.016], [0.01, 0.12, 0.33], [0.05, 0.028, 0.016], [0.025, 0.05, 0.036], [0.46, 0.36, 0.24]]
