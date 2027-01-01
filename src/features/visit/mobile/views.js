// December zone links open at flight height. Preserve the authored composition
// for close-ups and any new camera until it has been classified.
const zones = new Set([
  'aisle', 'cross', 'reverse', 'door', 'reserveEtJus',
  'cream', 'cremerieReserve', 'cremerieAllee', 'cremerieRetour', 'cremerieBoissons', 'cremerieYogourts',
  'fromDoor', 'coldLane', 'chilled', 'from4M', 'pizzas',
  'bakery', 'fnac', 'corner', 'noel',
  'carrots', 'etalSalades', 'coteChampignons', 'salads',
  'champignons', 'champignonsEtCourges', 'courges',
  'groceries', 'olives', 'herbes', 'coteHerbes', 'herbesBalance',
  'veg', 'legumesDuSoleil', 'depuisCourgettes', 'depuisTomates', 'paniersDeChoux',
  'choux', 'balance', 'cardons', 'emporter', 'ilotEmporter', 'facadeEmporter', 'entreeAtelier', 'gifts',
  'tropical', 'fruitsDepuisCharrette', 'fruitsDepuisBalance', 'paniersExotiques', 'balanceFruits',
  'apples', 'verger', 'depuisLesPommes', 'depuisLesPoires',
  'cart', 'exotiques', 'corbeilles', 'exotiquesDos',
  'appleLane', 'sushi', 'balanceHerbes', 'balanceBaies', 'balanceAgrumes', 'sacsPommesDeTerre', 'sacsClementines', 'kiwisEtPommes',
  'baies', 'baiesDepuisBalance', 'baiesDepuisKakis',
  'clementines', 'clementinesEtAgrumes', 'clementinesDepuisBaies', 'basClementines',
  'agrumes', 'agrumesDepuisFnac', 'agrumesDepuisBalance', 'oranges', 'citrons',
  'pommesDeTerre', 'depuisCarottes', 'coteBalance', 'basPommesDeTerre',
  'sortie', 'tapisRoulants', 'descente', 'entreeFnac', 'librairie', 'coteManor', 'nespresso', 'borneCafe',
  'finBoulangerie', 'viennoiseries', 'biscuits', 'coffrets',
]);

export function linkedMode(spot) {
  return zones.has(spot) ? 'fly' : 'free';
}

export function hasTouchNavigation({ maxTouchPoints, userAgent }, coarse) {
  // WebKit may expose a coarse primary pointer with zero reported contacts.
  // iPadOS with a trackpad can instead report a fine pointer and Mac UA.
  return coarse || (maxTouchPoints > 0 && /iPhone|iPad|Android|Macintosh/.test(userAgent));
}
