// Our own plan. Amounts are for one person. kcal and protein are rough estimates.
// Each ingredient is [name, amount, unit, part of the shop].
const F = 'Fresh', P = 'Protein', C = 'Cupboard', D = 'Dairy';
const meal = (id, slot, name, kcal, protein, items, method) => ({ id, slot, name, kcal, protein, items, method });

export const MEALS = [
  meal('red-red', 'open', 'Bean stew with baked plantain', 620, 28, [['black-eyed beans, cooked', 200, 'g', C], ['ripe plantain', 1, '', F], ['tomatoes', 2, '', F], ['onion', 0.5, '', F], ['egg', 1, '', P], ['cooking oil', 1, 'tbsp', C]], ['Slice the plantain and bake at 200°C for 25 minutes.', 'Soften the onion in the oil, add chopped tomatoes and cook until thick.', 'Stir in the beans, simmer 10 minutes and serve with a boiled egg.']),
  meal('chicken-rice-bowl', 'open', 'Ginger chicken rice bowl', 600, 42, [['chicken breast', 150, 'g', P], ['brown rice', 70, 'g', C], ['carrot', 1, '', F], ['cabbage', 80, 'g', F], ['ginger', 10, 'g', F], ['cooking oil', 1, 'tbsp', C]], ['Boil the rice.', 'Fry the ginger, add sliced chicken and cook until no pink is left.', 'Toss in the shredded vegetables for 3 minutes and serve on the rice.']),
  meal('garden-omelette', 'open', 'Garden omelette and toast', 520, 30, [['egg', 3, '', P], ['wholegrain bread', 2, 'slices', C], ['tomatoes', 1, '', F], ['spinach', 50, 'g', F], ['avocado', 0.5, '', F]], ['Wilt the spinach with the chopped tomato.', 'Pour over the beaten eggs and cook gently until set.', 'Serve with toast and avocado.']),
  meal('tuna-sweet-potato', 'open', 'Tuna-filled sweet potato', 540, 36, [['sweet potato', 1, '', F], ['tinned tuna', 120, 'g', P], ['plain yoghurt', 60, 'g', D], ['cucumber', 0.5, '', F], ['sweetcorn', 60, 'g', C]], ['Bake the sweet potato at 200°C for 45 minutes.', 'Mix the tuna, yoghurt and sweetcorn.', 'Split the potato, fill it and serve with cucumber.']),
  meal('lentil-soup', 'open', 'Red lentil and carrot soup', 510, 27, [['red lentils', 90, 'g', C], ['carrot', 2, '', F], ['onion', 0.5, '', F], ['wholegrain bread', 1, 'slices', C], ['cooking oil', 1, 'tbsp', C]], ['Soften the onion and carrots in the oil.', 'Add the lentils and 500 ml water and simmer 20 minutes.', 'Mash roughly, season and serve with bread.']),
  meal('peanut-chicken', 'open', 'Peanut chicken with greens', 640, 45, [['chicken breast', 150, 'g', P], ['peanut butter', 2, 'tbsp', C], ['tomatoes', 2, '', F], ['spinach', 80, 'g', F], ['brown rice', 60, 'g', C]], ['Brown the chicken pieces and add the chopped tomatoes.', 'Stir in the peanut butter with a little water and simmer 15 minutes.', 'Fold in the spinach and serve with rice.']),
  meal('prawn-noodles', 'open', 'Quick prawn noodles', 560, 35, [['prawns', 150, 'g', P], ['egg noodles', 75, 'g', C], ['bell pepper', 1, '', F], ['cabbage', 80, 'g', F], ['cooking oil', 1, 'tbsp', C]], ['Cook and drain the noodles.', 'Fry the pepper and cabbage for 3 minutes, then the prawns until pink all through.', 'Toss everything together.']),

  meal('yoghurt-mango', 'snack', 'Yoghurt with mango', 210, 12, [['plain yoghurt', 150, 'g', D], ['mango', 0.5, '', F]], ['Dice the mango over the yoghurt.']),
  meal('apple-peanut', 'snack', 'Apple and peanut butter', 200, 5, [['apple', 1, '', F], ['peanut butter', 1, 'tbsp', C]], ['Slice the apple and dip.']),
  meal('boiled-eggs', 'snack', 'Two boiled eggs', 150, 13, [['egg', 2, '', P]], ['Boil for 8 minutes and cool in cold water.']),
  meal('nuts-banana', 'snack', 'Banana and a handful of nuts', 260, 7, [['banana', 1, '', F], ['mixed nuts', 25, 'g', C]], ['Nothing to cook.']),
  meal('hummus-carrots', 'snack', 'Hummus and carrot sticks', 190, 6, [['hummus', 60, 'g', D], ['carrot', 1, '', F]], ['Cut the carrot into sticks.']),
  meal('watermelon-seeds', 'snack', 'Watermelon and pumpkin seeds', 180, 7, [['watermelon', 250, 'g', F], ['pumpkin seeds', 20, 'g', C]], ['Cube the watermelon and scatter the seeds over it.']),
  meal('popcorn', 'snack', 'Bowl of plain popcorn', 150, 4, [['popping corn', 30, 'g', C], ['cooking oil', 1, 'tsp', C]], ['Heat the oil and corn in a covered pan until the popping slows.']),

  meal('grilled-fish-salad', 'close', 'Grilled fish with tomato salad', 520, 42, [['white fish', 180, 'g', P], ['tomatoes', 2, '', F], ['cucumber', 0.5, '', F], ['onion', 0.25, '', F], ['new potatoes', 180, 'g', F]], ['Boil the potatoes.', 'Season and grill the fish about 4 minutes a side, until it flakes.', 'Chop the vegetables into a salad and serve together.']),
  meal('jollof-chicken', 'close', 'One-pot tomato rice and chicken', 650, 43, [['chicken thigh', 150, 'g', P], ['long grain rice', 75, 'g', C], ['tomatoes', 2, '', F], ['bell pepper', 1, '', F], ['onion', 0.5, '', F], ['cooking oil', 1, 'tbsp', C]], ['Brown the chicken in the oil and set aside.', 'Blend the vegetables and fry until the sauce darkens.', 'Add the rice, chicken and 200 ml water, cover and cook on low for 25 minutes.']),
  meal('beef-stir-fry', 'close', 'Beef and pepper stir-fry', 580, 40, [['lean beef', 140, 'g', P], ['bell pepper', 1, '', F], ['carrot', 1, '', F], ['brown rice', 60, 'g', C], ['cooking oil', 1, 'tbsp', C]], ['Boil the rice.', 'Fry thin strips of beef on high heat and set aside.', 'Fry the vegetables, return the beef and serve on the rice.']),
  meal('okra-stew', 'close', 'Okra and fish stew', 540, 40, [['white fish', 160, 'g', P], ['okra', 150, 'g', F], ['tomatoes', 2, '', F], ['onion', 0.5, '', F], ['long grain rice', 60, 'g', C], ['cooking oil', 1, 'tbsp', C]], ['Fry the onion and tomatoes until thick.', 'Add the sliced okra and a cup of water and cook 10 minutes.', 'Lay in the fish, cover for 8 minutes and serve with rice.']),
  meal('turkey-pasta', 'close', 'Turkey tomato pasta', 610, 42, [['turkey mince', 140, 'g', P], ['wholewheat pasta', 75, 'g', C], ['tomatoes', 3, '', F], ['onion', 0.5, '', F], ['spinach', 50, 'g', F]], ['Brown the mince with the onion.', 'Add the chopped tomatoes and simmer 15 minutes.', 'Stir in the spinach and the cooked pasta.']),
  meal('chickpea-curry', 'close', 'Chickpea and spinach curry', 560, 23, [['chickpeas, cooked', 180, 'g', C], ['spinach', 100, 'g', F], ['tomatoes', 2, '', F], ['onion', 0.5, '', F], ['coconut milk', 80, 'ml', C], ['brown rice', 60, 'g', C]], ['Soften the onion with curry powder.', 'Add the tomatoes, chickpeas and coconut milk and simmer 15 minutes.', 'Stir in the spinach and serve with rice.']),
  meal('salmon-tray', 'close', 'Salmon and vegetable tray bake', 590, 39, [['salmon', 150, 'g', P], ['sweet potato', 1, '', F], ['green beans', 120, 'g', F], ['cooking oil', 1, 'tbsp', C]], ['Cube the sweet potato, toss in oil and roast at 200°C for 20 minutes.', 'Add the beans and salmon and roast 12 to 15 minutes more.']),
];

// Two weeks, starting on a Monday. Breaking the fast, in between, last meal.
export const PLAN = [
  ['chicken-rice-bowl', 'apple-peanut', 'grilled-fish-salad'], ['garden-omelette', 'yoghurt-mango', 'chickpea-curry'], ['red-red', 'boiled-eggs', 'beef-stir-fry'],
  ['tuna-sweet-potato', 'nuts-banana', 'jollof-chicken'], ['lentil-soup', 'yoghurt-mango', 'salmon-tray'], ['prawn-noodles', 'popcorn', 'turkey-pasta'], ['peanut-chicken', 'watermelon-seeds', 'okra-stew'],
  ['garden-omelette', 'hummus-carrots', 'jollof-chicken'], ['lentil-soup', 'boiled-eggs', 'grilled-fish-salad'], ['chicken-rice-bowl', 'nuts-banana', 'chickpea-curry'],
  ['red-red', 'apple-peanut', 'salmon-tray'], ['tuna-sweet-potato', 'watermelon-seeds', 'beef-stir-fry'], ['peanut-chicken', 'popcorn', 'okra-stew'], ['prawn-noodles', 'yoghurt-mango', 'turkey-pasta'],
];
