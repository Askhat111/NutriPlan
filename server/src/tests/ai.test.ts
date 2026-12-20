import { describe, expect, it, vi } from "vitest";
import { AiFailure, extractJson, matchProduct, requestRecipe, type AiRequest, type CatalogProduct, type LlmClient } from "../services/ai/core.js";
import { hashInput } from "../services/ai/aiService.js";

const catalog: CatalogProduct[] = [
  { id: "1", name: "Chicken breast", nameRu: "Куриная грудка", category: "poultry", kcal: 165, protein: 31, fat: 3.6, carbs: 0, allergens: [], gramsPerPiece: 200 },
  { id: "2", name: "White rice", nameRu: "Белый рис", category: "grains", kcal: 365, protein: 7.1, fat: 0.7, carbs: 80, allergens: [], gramsPerPiece: null },
  { id: "3", name: "Peanut butter", nameRu: "Арахисовая паста", category: "nuts", kcal: 588, protein: 25, fat: 50, carbs: 20, allergens: ["peanuts"], gramsPerPiece: null },
  { id: "4", name: "Broccoli", nameRu: "Брокколи", category: "vegetables", kcal: 34, protein: 2.8, fat: 0.4, carbs: 7, allergens: [], gramsPerPiece: 300 },
  { id: "5", name: "Mushrooms", nameRu: "Шампиньоны", category: "vegetables", kcal: 22, protein: 3.1, fat: 0.3, carbs: 3.3, allergens: [], gramsPerPiece: 20 },
];

const request = (over: Partial<AiRequest> = {}): AiRequest => ({
  pantry: [{ name: "Chicken breast", quantity: 400, unit: "g", expiresInDays: 1 }],
  goal: "HIGH_PROTEIN",
  target: { kcal: 600, protein: 45, fat: 15, carbs: 70 },
  allergies: [],
  dislikedFoods: [],
  maxMinutes: 30,
  language: "en",
  slot: "DINNER",
  ...over,
});

const validJson = {
  title: "Chicken rice bowl",
  servings: 1,
  time: 25,
  ingredients: [
    { name: "Chicken breast", amount: 150, unit: "g", fromPantry: true },
    { name: "White rice", amount: 80, unit: "g", fromPantry: false },
    { name: "Broccoli", amount: 150, unit: "g", fromPantry: false },
  ],
  steps: ["Cook the rice.", "Pan-fry the chicken and steam the broccoli."],
  kcal: 9999,
  protein: 999,
  fat: 999,
  carbs: 999,
  tags: ["quick"],
};

const mockClient = (...replies: string[]): LlmClient & { create: ReturnType<typeof vi.fn> } => {
  const create = vi.fn();
  for (const r of replies) create.mockResolvedValueOnce({ content: [{ type: "text", text: r }] });
  return { messages: { create }, create } as unknown as LlmClient & { create: ReturnType<typeof vi.fn> };
};

describe("extractJson", () => {
  it("parses fenced JSON", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it("throws AiFailure on garbage", () => {
    expect(() => extractJson("no json here")).toThrow(AiFailure);
    expect(() => extractJson("{broken")).toThrow(AiFailure);
  });
});

describe("matchProduct", () => {
  it("matches by exact English or Russian name, case-insensitive", () => {
    expect(matchProduct("chicken BREAST", catalog)?.id).toBe("1");
    expect(matchProduct("Белый рис", catalog)?.id).toBe("2");
  });

  it("returns null for unknown names", () => {
    expect(matchProduct("Unobtainium", catalog)).toBeNull();
  });
});

describe("requestRecipe", () => {
  it("returns a validated recipe and recomputes macros from the catalog", async () => {
    const client = mockClient(JSON.stringify(validJson));
    const r = await requestRecipe(client, "claude-sonnet-5-5", request(), catalog, new Set(["1"]));
    expect(client.create).toHaveBeenCalledTimes(1);
    expect(client.create.mock.calls[0][0].model).toBe("claude-sonnet-5-5");
    const expectedKcal = Math.round((165 * 1.5 + 365 * 0.8 + 34 * 1.5) / 1);
    expect(r.macros.kcal).toBe(expectedKcal);
    expect(r.macros.kcal).not.toBe(9999);
    expect(r.ingredients.find((i) => i.product.id === "1")?.fromPantry).toBe(true);
    expect(r.ingredients.find((i) => i.product.id === "2")?.fromPantry).toBe(false);
  });

  it("retries once after invalid JSON and then succeeds", async () => {
    const client = mockClient("Sure! Here is a recipe", JSON.stringify(validJson));
    const r = await requestRecipe(client, "m", request(), catalog, new Set());
    expect(client.create).toHaveBeenCalledTimes(2);
    expect(r.title).toBe("Chicken rice bowl");
    const second = client.create.mock.calls[1][0];
    expect(second.messages.at(-1).content).toMatch(/rejected/);
  });

  it("retries once after schema violations", async () => {
    const bad = { ...validJson, servings: 0 };
    const client = mockClient(JSON.stringify(bad), JSON.stringify(validJson));
    await requestRecipe(client, "m", request(), catalog, new Set());
    expect(client.create).toHaveBeenCalledTimes(2);
  });

  it("fails with AiFailure after two invalid answers", async () => {
    const client = mockClient("nope", "still nope");
    await expect(requestRecipe(client, "m", request(), catalog, new Set())).rejects.toBeInstanceOf(AiFailure);
    expect(client.create).toHaveBeenCalledTimes(2);
  });

  it("rejects recipes containing user allergens", async () => {
    const withPeanut = { ...validJson, ingredients: [...validJson.ingredients, { name: "Peanut butter", amount: 20, unit: "g", fromPantry: false }] };
    const client = mockClient(JSON.stringify(withPeanut), JSON.stringify(withPeanut));
    await expect(requestRecipe(client, "m", request({ allergies: ["peanuts"] }), catalog, new Set())).rejects.toMatchObject({ reason: "allergen" });
  });

  it("recovers when the retry removes the allergen", async () => {
    const withPeanut = { ...validJson, ingredients: [...validJson.ingredients, { name: "Peanut butter", amount: 20, unit: "g", fromPantry: false }] };
    const client = mockClient(JSON.stringify(withPeanut), JSON.stringify(validJson));
    const r = await requestRecipe(client, "m", request({ allergies: ["peanuts"] }), catalog, new Set());
    expect(r.ingredients.some((i) => i.product.allergens.includes("peanuts"))).toBe(false);
  });

  it("rejects disliked foods", async () => {
    const withMush = { ...validJson, ingredients: [...validJson.ingredients, { name: "Mushrooms", amount: 80, unit: "g", fromPantry: false }] };
    const client = mockClient(JSON.stringify(withMush), JSON.stringify(withMush));
    await expect(requestRecipe(client, "m", request({ dislikedFoods: ["mushroom"] }), catalog, new Set())).rejects.toMatchObject({ reason: "disliked" });
  });

  it("rejects unknown ingredients", async () => {
    const odd = { ...validJson, ingredients: [...validJson.ingredients, { name: "Dragon scale", amount: 10, unit: "g", fromPantry: false }] };
    const client = mockClient(JSON.stringify(odd), JSON.stringify(odd));
    await expect(requestRecipe(client, "m", request(), catalog, new Set())).rejects.toMatchObject({ reason: "unknown_ingredient" });
  });

  it("converts pieces to grams using the catalog", async () => {
    const pcs = { ...validJson, ingredients: [{ name: "Chicken breast", amount: 1, unit: "pcs", fromPantry: true }, { name: "White rice", amount: 80, unit: "g", fromPantry: false }] };
    const client = mockClient(JSON.stringify(pcs));
    const r = await requestRecipe(client, "m", request(), catalog, new Set());
    expect(r.ingredients[0].grams).toBe(200);
  });

  it("rejects recipes far from the kcal target after server recomputation", async () => {
    const tiny = { ...validJson, ingredients: [{ name: "Broccoli", amount: 100, unit: "g", fromPantry: false }, { name: "Mushrooms", amount: 50, unit: "g", fromPantry: false }] };
    const client = mockClient(JSON.stringify(tiny), JSON.stringify(tiny));
    await expect(requestRecipe(client, "m", request(), catalog, new Set())).rejects.toMatchObject({ reason: "kcal_mismatch" });
  });
});

describe("hashInput", () => {
  it("is stable for equivalent input regardless of pantry order", () => {
    const a = request({ pantry: [{ name: "A", quantity: 100, unit: "g", expiresInDays: null }, { name: "B", quantity: 100, unit: "g", expiresInDays: 2 }] });
    const b = request({ pantry: [{ name: "B", quantity: 100, unit: "g", expiresInDays: 2 }, { name: "A", quantity: 100, unit: "g", expiresInDays: null }] });
    expect(hashInput(a)).toBe(hashInput(b));
  });

  it("changes when constraints or variation change", () => {
    expect(hashInput(request())).not.toBe(hashInput(request({ allergies: ["nuts"] })));
    expect(hashInput(request())).not.toBe(hashInput(request({ variation: 1 })));
  });
});
