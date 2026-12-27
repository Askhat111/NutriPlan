export type Nutrients = { fiber: number; sugar: number; salt: number };

type Row = [fiber: number, sugar: number, salt: number];

const CATEGORY: Record<string, Row> = {
  vegetables: [2.5, 3, 0.05], fruits: [2.2, 10, 0], meat: [0, 0, 0.17], poultry: [0, 0, 0.18], fish: [0, 0, 0.2],
  dairy: [0, 4, 0.1], eggs: [0, 0.4, 0.35], grains: [4, 1, 0.02], bakery: [4, 4, 1.1], legumes: [8, 2, 0.02],
  nuts: [8, 4, 0.02], oils: [0, 0, 0], spices: [20, 3, 0.1], sweets: [1, 55, 0.2], beverages: [0, 3, 0.02],
  sauces: [1.5, 6, 1.5], other: [2, 3, 0.5],
};

const PRODUCT: Record<string, Row> = {
  "Tomato": [1.2, 2.6, 0.01], "Cucumber": [0.5, 1.7, 0.01], "Potato": [2.1, 0.8, 0.02], "Sweet potato": [3, 4.2, 0.14],
  "Carrot": [2.8, 4.7, 0.17], "Onion": [1.7, 4.2, 0.01], "Garlic": [2.1, 1, 0.04], "Bell pepper": [2.1, 4.2, 0.01],
  "Spinach": [2.2, 0.4, 0.2], "Lettuce": [1.3, 0.8, 0.07], "Beetroot": [2.8, 6.8, 0.2], "Pumpkin": [0.5, 2.8, 0],
  "Green peas": [5.7, 5.7, 0.01], "Avocado": [6.7, 0.7, 0.02], "Artichoke": [5.4, 1, 0.24], "Jerusalem artichoke": [1.6, 9.6, 0.01],
  "Banana": [2.6, 12, 0], "Apple": [2.4, 10, 0], "Pear": [3.1, 10, 0], "Lemon": [2.8, 2.5, 0], "Raspberry": [6.5, 4.4, 0],
  "Blackberry": [5.3, 4.9, 0], "Grapes": [0.9, 16, 0], "Raisins": [3.7, 59, 0.03], "Dried apricots": [7.3, 53, 0.03],
  "Dates": [8, 63, 0], "Prunes": [7, 38, 0.01], "Dried figs": [10, 48, 0.03], "Dried cranberries": [5, 65, 0.01],
  "Coconut flakes": [16, 7, 0.09], "Coconut": [9, 6, 0.05],
  "Bacon": [0, 0, 2.5], "Ham": [0, 1, 2.8], "Sausage": [0, 1, 2.2], "Frankfurter": [0, 1.5, 2.3], "Beef sausage": [0, 1, 2.2],
  "Canned tuna": [0, 0, 0.9], "Canned sardines": [0, 0, 1], "Canned mackerel": [0, 0, 0.9], "Smoked salmon": [0, 0, 3],
  "Herring": [0, 0, 0.2], "Crab sticks": [0.5, 6, 2.1], "Shrimp": [0, 0, 0.6], "Mussels": [0, 0, 0.7], "Frozen shrimp": [0, 0, 1],
  "Milk 2.5%": [0, 4.8, 0.1], "Butter": [0, 0.1, 0.03], "Cheddar": [0, 0.5, 1.8], "Mozzarella": [0, 1, 1.4],
  "Parmesan": [0, 0.8, 3.8], "Feta": [0, 4, 2.8], "Hard cheese": [0, 0.5, 1.6], "Cream cheese": [0, 3.2, 0.8],
  "Halloumi": [0, 1, 2.8], "Cheese slices": [0, 5, 2.8], "Goat cheese": [0, 1, 1.3], "Condensed milk": [0, 54, 0.3],
  "Cottage cheese granular": [0, 3, 0.9], "Whey protein yogurt": [0, 6, 0.12],
  "Rolled oats": [10, 1, 0.01], "Buckwheat": [10, 0, 0], "White rice": [1.3, 0.1, 0.01], "Brown rice": [3.5, 0.8, 0.01],
  "Pasta": [3.2, 2.7, 0.02], "Whole wheat pasta": [8, 3, 0.02], "Quinoa": [7, 0, 0.01], "Bulgur": [12.5, 0.4, 0.04],
  "Oat bran": [15, 1.5, 0.01], "Wheat flour": [2.7, 0.3, 0.01], "Whole wheat flour": [11, 0.4, 0.01], "Muesli": [7.5, 22, 0.2],
  "Granola": [7, 20, 0.3], "Corn flakes": [3, 8, 1.8], "Popcorn": [14.5, 0.9, 0.02], "Pancake mix": [2, 8, 1.8],
  "Whole grain bread": [7, 4, 1.1], "Rye bread": [6, 4, 1.5], "White bread": [2.7, 5, 1.2], "Crispbread": [15, 2, 1],
  "Rice cakes": [3, 0.5, 0.3],
  "Canned chickpeas": [6, 1, 0.6], "Canned kidney beans": [6.5, 2, 0.6], "Canned black beans": [7, 0.5, 0.6],
  "Tofu": [1, 0.6, 0.02], "Hummus": [6, 0.3, 1], "Red lentils": [11, 2, 0.02], "Green lentils": [30, 2, 0.02],
  "Dry chickpeas": [12, 11, 0.06], "Seitan": [1, 0, 0.7], "Soy chunks": [13, 6, 0.02], "Lupini beans": [3, 0, 2],
  "Chia seeds": [34, 0, 0.04], "Flax seeds": [27, 1.5, 0.08], "Almonds": [12.5, 4, 0], "Peanut butter": [6, 9, 1],
  "Margarine": [0, 0, 1.5],
  "Salt": [0, 0, 100], "Black pepper": [25, 0.6, 0.05], "Cinnamon": [53, 2, 0.03], "Baking powder": [0, 0, 27],
  "Baking soda": [0, 0, 70], "Vanilla extract": [0, 13, 0.02], "Curry powder": [33, 3, 0.13], "Za'atar": [20, 2, 5],
  "Sugar": [0, 100, 0], "Brown sugar": [0, 97, 0.07], "Honey": [0.2, 82, 0.01], "Maple syrup": [0, 60, 0.03],
  "Agave syrup": [0.2, 68, 0.01], "Dark chocolate": [11, 24, 0.05], "Milk chocolate": [3.4, 52, 0.2], "Cocoa powder": [33, 1.8, 0.05],
  "Protein powder": [1, 5, 0.5], "Stevia": [0, 0, 0], "Jam": [1, 50, 0.08],
  "Water": [0, 0, 0], "Green tea": [0, 0, 0], "Black tea": [0, 0, 0], "Coffee": [0, 0, 0], "Sparkling water": [0, 0, 0.02],
  "Orange juice": [0.2, 8.4, 0], "Apple juice": [0.2, 10, 0.01], "Vegetable broth": [0, 0.5, 0.9], "Chicken broth": [0, 0.3, 0.9],
  "Tomato juice": [0.8, 3.5, 0.6], "Coconut milk": [1, 2, 0.04],
  "Soy sauce": [0.8, 1, 14], "Fish sauce": [0, 4, 20], "Teriyaki sauce": [0.1, 14, 9], "Oyster sauce": [0.3, 10, 7],
  "Hoisin sauce": [3, 27, 4], "Mustard": [4, 3, 2.8], "Mayonnaise": [0, 1.5, 1.5], "Ketchup": [0.3, 22, 2.3],
  "Olives": [3.2, 0, 3.9], "Pickles": [1.2, 1.5, 3], "Capers": [3.2, 0.4, 7], "Canned tomatoes": [1.2, 3.5, 0.3],
  "Passata": [1.5, 4.5, 0.1], "Tomato paste": [4.1, 12, 0.15], "Apple cider vinegar": [0, 0.4, 0.01],
  "Sauerkraut": [2.9, 1.8, 1.6], "Kimchi": [1.6, 1, 1.8], "Miso paste": [5, 6, 9], "Nori": [36, 0.5, 1.2],
  "Dry yeast": [27, 0, 0.13], "Wasabi": [6, 10, 6], "Canned pineapple": [1, 14, 0], "Canned peaches": [1, 16, 0.01],
  "Canned corn": [2, 5, 0.6], "Canned green peas": [5, 4, 0.6], "Frozen dumplings": [1.5, 1, 1.2], "Pizza dough": [2.3, 3, 1.2],
  "Gelatin": [0, 0, 0.4],
};

export const productOverrides = Object.keys(PRODUCT);

export const nutrientsPer100 = (name: string, category: string): Nutrients => {
  const [fiber, sugar, salt] = PRODUCT[name] ?? CATEGORY[category] ?? CATEGORY.other!;
  return { fiber, sugar, salt };
};

export const sumNutrients = (items: { name: string; category: string; grams: number }[], servings: number): Nutrients => {
  const total = items.reduce(
    (acc, i) => {
      const n = nutrientsPer100(i.name, i.category);
      const k = i.grams / 100;
      return { fiber: acc.fiber + n.fiber * k, sugar: acc.sugar + n.sugar * k, salt: acc.salt + n.salt * k };
    },
    { fiber: 0, sugar: 0, salt: 0 },
  );
  const per = (v: number) => Math.round((v / Math.max(1, servings)) * 10) / 10;
  return { fiber: per(total.fiber), sugar: per(total.sugar), salt: per(total.salt) };
};
