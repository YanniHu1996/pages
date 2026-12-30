/* Load the browser-style model scripts into Node's global CM namespace. */
const path = require('node:path');

const MODEL = path.join(__dirname, '..', 'js', 'model');
for (const file of [
  'architectures.js', 'extraction.js', 'flavor.js', 'milk.js',
  'grinders.js', 'grind.js', 'grind-advice.js',
  'bean.js', 'roast.js', 'water.js', 'filter.js', 'sensory.js', 'chain.js', 'doctor.js',
]) {
  require(path.join(MODEL, file));
}

module.exports = globalThis.CM;
