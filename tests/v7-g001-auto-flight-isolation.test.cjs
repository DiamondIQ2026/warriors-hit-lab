'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const src = fs.readFileSync(path.join(__dirname, '../v7/animation/auto-flight.js'), 'utf8');
assert(src.includes('Never calculates outcomes'), 'Module must document no outcome calculation');
assert(!src.includes('recordSwing'), 'Module must not call recordSwing');
assert(!src.includes('localStorage'), 'Module must not touch storage');
assert(src.includes('prefers-reduced-motion'), 'Reduced-motion support required');
console.log('G001 isolation checks passed');
