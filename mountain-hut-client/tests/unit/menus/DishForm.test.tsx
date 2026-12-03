import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import DishForm from "../../../src/menus/components/DishForm.tsx";
import { getDishAllergens } from "../../../src/menus/api/menus-api.ts";

vi.mock("../../../src/menus/api/menus-api.ts", () => ({
  getDishAllergens: vi.fn(),
}));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getDishAllergens).mockResolvedValue([
    { id: 1, name: "Milk" },
    { id: 2, name: "Eggs" },
    { id: 3, name: "Gluten" },
  ]);
});

describe("DishForm - MH-181", () => {
  it("disables submit while allergens are loading or name is empty", async () => {
    render(<DishForm onCreate={vi.fn()} onClose={vi.fn()} />);

    const save = screen.getByRole("button", { name: "Save dish" });
    expect(save).toBeDisabled();

    await screen.findByRole("checkbox", { name: "Milk" });
    expect(save).toBeDisabled();

    await userEvent.setup().type(
      screen.getByLabelText("Dish name"), "Polenta"
    );
    expect(save).toBeEnabled();
  });

  it("toggles allergens and submits normalized dish data", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({
      id: 10,
      name: "Polenta",
      description: "Hot cornmeal",
      course: "APPETIZER",
    });

    render(<DishForm onCreate={onCreate} onClose={vi.fn()} />);

    const milk = await screen.findByRole("checkbox", { name: "Milk" });
    await user.type(screen.getByLabelText("Dish name"), "  Polenta  ");
    await user.selectOptions(screen.getByLabelText("Course type"), "APPETIZER");
    await user.type(screen.getByLabelText(/Description/i), "  Hot cornmeal  ");

    await user.click(milk);
    expect(milk).toBeChecked();
    await user.click(milk);
    expect(milk).not.toBeChecked();
    await user.click(milk);
    await user.click(screen.getByRole("checkbox", { name: "Eggs" }));

    await user.click(screen.getByRole("button", { name: "Save dish" }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        name: "Polenta",
        description: "Hot cornmeal",
        course: "APPETIZER",
        allergenIds: [1, 2],
      });
    });
  });

  it("supports dishes without allergens", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({
      id: 11,
      name: "Soup",
      description: null,
      course: "MAIN",
    });

    render(<DishForm onCreate={onCreate} onClose={vi.fn()} />);
    await screen.findByRole("checkbox", { name: "Milk" });

    await user.type(screen.getByLabelText("Dish name"), "Soup");
    await user.click(screen.getByRole("button", { name: "Save dish" }));

    expect(onCreate).toHaveBeenCalledWith({
      name: "Soup",
      description: null,
      course: "MAIN",
      allergenIds: [],
    });
  });

  it("blocks submission when allergens fail to load and supports retry", async () => {
    vi.mocked(getDishAllergens).mockRejectedValueOnce(
      new Error("Network error")
    );

    const user = userEvent.setup();
    const onCreate = vi.fn();

    render(<DishForm onCreate={onCreate} onClose={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load allergens"
    );

    await user.type(screen.getByLabelText("Dish name"), "Soup");
    expect(screen.getByRole("button", { name: "Save dish" })).toBeDisabled();
    expect(onCreate).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByRole("checkbox", { name: "Milk" });

    expect(screen.getByRole("button", { name: "Save dish" })).toBeEnabled();
    expect(getDishAllergens).toHaveBeenCalledTimes(2);
  });

  it("preserves input after a backend rejection and supports cancel", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockRejectedValue(new Error("Dish already exists"));
    const onClose = vi.fn();

    render(<DishForm onCreate={onCreate} onClose={onClose} />);
    await screen.findByRole("checkbox", { name: "Milk" });

    await user.type(screen.getByLabelText("Dish name"), "Soup");
    await user.click(screen.getByRole("button", { name: "Save dish" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Dish already exists");
    expect(screen.getByLabelText("Dish name")).toHaveValue("Soup");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
