export interface PresetItem {
  name: string;
  quantity: number;
  alwaysHave?: boolean;
  expiresInDays?: number;
}

export interface Preset {
  id: string;
  emoji: string;
  title: string;
  titleRu: string;
  items: PresetItem[];
}

export const PRESETS: Preset[] = [
  {
    id: "staples",
    emoji: "🧂",
    title: "Kitchen staples",
    titleRu: "Базовые продукты",
    items: [
      { name: "Salt", quantity: 500, alwaysHave: true },
      { name: "Black pepper", quantity: 50, alwaysHave: true },
      { name: "Sunflower oil", quantity: 900, alwaysHave: true },
      { name: "Olive oil", quantity: 500, alwaysHave: true },
      { name: "Sugar", quantity: 1000, alwaysHave: true },
      { name: "Wheat flour", quantity: 1000, alwaysHave: true },
      { name: "Paprika", quantity: 50, alwaysHave: true },
      { name: "Soy sauce", quantity: 250, alwaysHave: true },
      { name: "Cumin", quantity: 50, alwaysHave: true },
      { name: "Bay leaf", quantity: 10, alwaysHave: true },
    ],
  },
  {
    id: "breakfast",
    emoji: "🥣",
    title: "Breakfast basics",
    titleRu: "Для завтрака",
    items: [
      { name: "Chicken egg", quantity: 10, expiresInDays: 14 },
      { name: "Milk 2.5%", quantity: 1000, expiresInDays: 5 },
      { name: "Rolled oats", quantity: 500 },
      { name: "Butter", quantity: 200, expiresInDays: 30 },
      { name: "Natural yogurt", quantity: 400, expiresInDays: 6 },
      { name: "Whole grain bread", quantity: 10, expiresInDays: 4 },
      { name: "Banana", quantity: 5, expiresInDays: 4 },
      { name: "Honey", quantity: 250 },
    ],
  },
  {
    id: "veggies",
    emoji: "🥕",
    title: "Vegetables",
    titleRu: "Овощи",
    items: [
      { name: "Tomato", quantity: 5, expiresInDays: 6 },
      { name: "Cucumber", quantity: 4, expiresInDays: 7 },
      { name: "Carrot", quantity: 500, expiresInDays: 20 },
      { name: "Onion", quantity: 800, expiresInDays: 30 },
      { name: "Potato", quantity: 1500, expiresInDays: 30 },
      { name: "Bell pepper", quantity: 3, expiresInDays: 7 },
      { name: "Garlic", quantity: 100, expiresInDays: 30 },
    ],
  },
  {
    id: "protein",
    emoji: "🍗",
    title: "Protein foods",
    titleRu: "Белковые продукты",
    items: [
      { name: "Chicken breast", quantity: 800, expiresInDays: 3 },
      { name: "Ground beef", quantity: 500, expiresInDays: 2 },
      { name: "Cottage cheese 5%", quantity: 400, expiresInDays: 5 },
      { name: "Canned tuna", quantity: 240, expiresInDays: 365 },
      { name: "Hard cheese", quantity: 200, expiresInDays: 20 },
    ],
  },
  {
    id: "grains",
    emoji: "🍚",
    title: "Grains and pasta",
    titleRu: "Крупы и макароны",
    items: [
      { name: "White rice", quantity: 1000 },
      { name: "Buckwheat", quantity: 800 },
      { name: "Pasta", quantity: 500 },
      { name: "Canned tomatoes", quantity: 800 },
      { name: "Red lentils", quantity: 500 },
    ],
  },
];
