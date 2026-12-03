import { ApiError, apiFetch } from "../../shared/api/client.ts";
import type { CreateDishRequest, CreateMenuRequest, Dish, Menu } from "../types/menu.ts";
import { getAllergens } from "../../booking/api/allergens-api.ts";
import type { Allergen } from "../../booking/types/booking.ts";

export const isMenuMockMode = import.meta.env.VITE_USE_MOCKS === "true";

// Demo data exists only when VITE_USE_MOCKS=true; never show it as server data.
const mockDishes: Dish[] = [
  { id: 1, name: "Vegetable soup", description: "Seasonal vegetables", course: "APPETIZER" },
  { id: 2, name: "Polenta with cheese", description: "Traditional mountain dish", course: "MAIN" },
  { id: 3, name: "Grilled vegetables", description: null, course: "SIDE" },
  { id: 4, name: "Apple cake", description: null, course: "DESSERT" },
  { id: 5, name: "Lentil stew", description: null, course: "MAIN" },
  { id: 6, name: "Herbal tea", description: null, course: "BEVERAGE" },
];
const mockMenus: Menu[] = [
  { id: 1, name: "Regular", type: "TEMPLATE", dishes: [mockDishes[0], mockDishes[1], mockDishes[3], mockDishes[5]] },
  { id: 2, name: "Vegan", type: "TEMPLATE", dishes: [mockDishes[0], mockDishes[4], mockDishes[2], mockDishes[5]] },
  { id: 3, name: "Vegetarian", type: "TEMPLATE", dishes: [mockDishes[0], mockDishes[1], mockDishes[2], mockDishes[3]] },
  { id: 4, name: "Vegetarian with tomini", type: "MODIFIED", dishes: [mockDishes[0], mockDishes[1], mockDishes[2]] },
];

export async function getMenus(): Promise<Menu[]> {
  if (isMenuMockMode) {
    return mockMenus.filter((menu) => menu.type !== "CANCELED").map((menu) => ({
      ...menu,
      dishes: menu.dishes.map((dish) => ({ ...dish })),
    }));
  }
  const result = await apiFetch<Menu[]>("/menus");
  return result.filter((menu) => menu.type !== "CANCELED");
}

export async function getDishes(): Promise<Dish[]> {
  if (isMenuMockMode) return mockDishes.map((dish) => ({ ...dish }));
  return apiFetch<Dish[]>("/dishes");
}

export async function createMenu(input: CreateMenuRequest): Promise<{ id: number }> {
  if (isMenuMockMode) {
    const name = input.name.trim();
    if (!name) throw new ApiError(400, "A menu name is required");
    if (mockMenus.some((menu) => menu.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError(409, "A menu with this name already exists");
    }
    if (new Set(input.dishes).size !== input.dishes.length) {
      throw new ApiError(400, "Each dish can only appear once in a menu");
    }
    const selected = input.dishes.map((id) => mockDishes.find((dish) => dish.id === id));
    if (selected.some((dish) => dish === undefined)) throw new ApiError(400, "Unknown dish");
    const id = Math.max(0, ...mockMenus.map((menu) => menu.id)) + 1;
    mockMenus.push({ id, name, type: "MODIFIED", dishes: selected as Dish[] });
    return { id };
  }
  return apiFetch<{ id: number }>("/menus", {
    method: "POST", body: JSON.stringify(input),
  });
}

const mockAllergens: Allergen[] = [
  { id: 1, name: "Milk" }, { id: 2, name: "Eggs" },
  { id: 3, name: "Gluten" }, { id: 4, name: "Nuts" },
];

export async function getDishAllergens(): Promise<Allergen[]> {
  return isMenuMockMode ? mockAllergens.map((a) => ({ ...a })) : getAllergens();
}

export async function createDish(input: CreateDishRequest): Promise<Dish> {
  if (!isMenuMockMode) {
    return apiFetch<Dish>("/dishes", {
      method: "POST", body: JSON.stringify(input),
    });
  }
  const name = input.name.trim();
  if (!name) throw new ApiError(400, "A dish name is required");
  if (mockDishes.some((dish) => dish.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, "A dish with this name already exists");
  }
  const id = Math.max(0, ...mockDishes.map((dish) => dish.id)) + 1;
  if (new Set(input.allergenIds).size !== input.allergenIds.length ||
      input.allergenIds.some((allergenId) => !mockAllergens.some((a) => a.id === allergenId))) {
    throw new ApiError(400, "Invalid allergen IDs");
  }
  const dish: Dish = { id, name, description: input.description, course: input.course };
  mockDishes.push(dish);
  return { ...dish };
}
