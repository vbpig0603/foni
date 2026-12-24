const f = require('fs'), p = require('path'), r = n => f.readFileSync(p.join(__dirname, n), 'utf8').replace(/if \(typeof module.*\n?/, '');
f.writeFileSync(p.join(__dirname, '../index.html'), r('shell.html').replace('/*SIM*/', () => r('sim.js') + r('world.js')).replace('/*ART*/', () => r('art.js')).replace('/*UI*/', () => r('ui.js')));
