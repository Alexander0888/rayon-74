import { largeSalad } from './salads/large.js';
import { upperBowl } from './salads/upper.js';
import { avocadoTray } from './salads/avocado.js';
import { littleSalad } from './salads/cups.js';
import { carrotPot } from './salads/carrots.js';
import { squareTray } from './salads/squares.js';
import { summerRolls } from './salads/rolls.js';

// All non-approved fillings use the same local dimensions and draw ranges
// as the accepted family. A roll also owns its translucent rice wrapper.
const recipes={
  terre:largeSalad, estivale:largeSalad, fermiere:largeSalad, maison:upperBowl,
  avocado:avocadoTray, square:squareTray,
  taboule:littleSalad, grecque:littleSalad, fantaisie:littleSalad,
  carottes150:carrotPot, carottes250:carrotPot,
};
export function fillingFor(piece,size) {
  if(piece.type==='rolls')return summerRolls(piece,size);
  return { food:recipes[piece.type](piece,size) };
}
