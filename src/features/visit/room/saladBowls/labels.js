// Printed examples photographed 28 December. Times from 27/185449 and
// 26/185510, reverse copy and numbers from 27/173627 and 26/173646.
const common = {
  price: '5.95 CHF',
  until: '29.12.2026',
  storage: ['Conserver à max. 5°C.', 'Fait maison (Suisse)'],
  address: ['Manor Food', 'Avenue du Midi 3', 'CH-1951 Sion'],
};

export const dressings = {
  bianca: {
    band: { side: 'right' },
    label: {
      ...common,
      short: true,
      title: 'LA BIANCA 250G',
      packed: '28.12.2026   11:13',
      barcode: '2166660005958',
      description: ['Mozzarella avec tomates et des oeufs'],
      ingredients: [
        'Ingrédients: MOZZARELLA 32% (Italie) [LAIT',
        'pasteurisé, sel comestible, correcteur',
        'd’acidité: acide citrique], tomates',
        'datterini 32%, oeuf 20% [OEUF, sel,',
        'acidifiant: E270], salade verte',
      ],
    },
  },
  rampon: {
    band: { side: 'left' },
    label: {
      ...common,
      title: 'SALADE DE RAMPON & LARD 110G',
      packed: '28.12.2026   10:01',
      barcode: '2184110005952',
      description: ['Salade de rampon aux oeufs et au produit à', 'base de viande de porc'],
      ingredients: [
        'Ingrédients: rampon 33%, oeuf 33% [OEUF,',
        'sel, acidifiant: E270], produit à base de',
        'viande de porc 26% [viande de porc, sel',
        'nitrité pour saumure [sel comestible,',
        'conservateur: E250], sucre, maltodextrine,',
        'glucose, extraits d’épices, antioxydant:',
        'E301, acidifiant: E331, acide citrique,',
        'E262], cerneaux de NOIX (Chili), sel marin',
      ],
      warning: [
        'Peut contenir: arachides, noix de cajou,',
        'noisettes, noix de Macadamia, amandes,',
        'noix du Brésil, noix de pécan, pistaches',
      ],
    },
  },
};
