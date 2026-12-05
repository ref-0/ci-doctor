import archil from './logos/archil.svg?url';
import avrea from './logos/avrea.svg?url';
import bitrise from './logos/bitrise.svg?url';
import blacksmith from './logos/blacksmith.svg?url';
import blaze from './logos/blaze.svg?url';
import boat from './logos/boat.svg?url';
import celesto from './logos/celesto.png?url';
import checklane from './logos/checklane.svg?url';
import depot from './logos/depot.svg?url';
import fasterci from './logos/fasterci.svg?url';
import flamewill from './logos/flamewill.png?url';
import github from './logos/github.svg?url';
import groundbox from './logos/groundbox.svg?url';
import heaven from './logos/heaven.svg?url';
import homemade from './logos/homemade.png?url';
import incredibuild from './logos/incredibuild.png?url';
import instabox from './logos/instabox.svg?url';
import jog from './logos/jog.svg?url';
import latchkey from './logos/latchkey.svg?url';
import luxor from './logos/luxor.svg?url';
import monkCi from './logos/monk-ci.svg?url';
import namespace from './logos/namespace.svg?url';
import runCloud from './logos/run-cloud.svg?url';
import runjob from './logos/runjob.png?url';
import runloft from './logos/runloft.svg?url';
import runson from './logos/runson.png?url';
import starsling from './logos/starsling.png?url';
import ubicloud from './logos/ubicloud.png?url';
import warpbuild from './logos/warpbuild.png?url';

/**
 * A provider's own mark, as its site publishes it: its favicon, its touch icon or the mark in its
 * header. `ground` is what it's set on: `own` where the file is a filled square already, else the
 * light or dark tile its colours read on, in either theme.
 */
export interface Logo {
  readonly src: string;
  readonly ground: 'own' | 'light' | 'dark';
}

/**
 * Each provider's mark, by its id. Every one is its owner's, taken from the owner's site and shown
 * only to name the provider. An SVG holds drawing elements alone, which `logos.test.ts` checks, and
 * a raster is 96 px, twice the largest it's drawn.
 */
export const logos: ReadonlyMap<string, Logo> = new Map<string, Logo>([
  ['archil', { src: archil, ground: 'own' }],
  ['avrea', { src: avrea, ground: 'light' }],
  ['bitrise', { src: bitrise, ground: 'light' }],
  ['blacksmith', { src: blacksmith, ground: 'own' }],
  ['blaze', { src: blaze, ground: 'light' }],
  ['boat', { src: boat, ground: 'light' }],
  ['celesto', { src: celesto, ground: 'own' }],
  ['checklane', { src: checklane, ground: 'own' }],
  ['depot', { src: depot, ground: 'light' }],
  ['fasterci', { src: fasterci, ground: 'light' }],
  ['flamewill', { src: flamewill, ground: 'own' }],
  ['github', { src: github, ground: 'light' }],
  ['groundbox', { src: groundbox, ground: 'own' }],
  ['heaven', { src: heaven, ground: 'light' }],
  ['homemade', { src: homemade, ground: 'own' }],
  ['incredibuild', { src: incredibuild, ground: 'light' }],
  ['instabox', { src: instabox, ground: 'own' }],
  ['jog', { src: jog, ground: 'own' }],
  ['latchkey', { src: latchkey, ground: 'own' }],
  ['luxor', { src: luxor, ground: 'dark' }],
  ['monk-ci', { src: monkCi, ground: 'own' }],
  ['namespace', { src: namespace, ground: 'light' }],
  ['run-cloud', { src: runCloud, ground: 'own' }],
  ['runjob', { src: runjob, ground: 'light' }],
  ['runloft', { src: runloft, ground: 'own' }],
  ['runson', { src: runson, ground: 'own' }],
  ['starsling', { src: starsling, ground: 'own' }],
  ['ubicloud', { src: ubicloud, ground: 'own' }],
  ['warpbuild', { src: warpbuild, ground: 'own' }],
]);
