import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import DishForm from "../../../src/menus/components/DishForm.tsx";

describe("DishForm", () => {
  it("shows preview-only notice when unavailable and disables submit", () => {
    render(<DishForm available={false} onCreate={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent(/Preview only/i);
    expect(screen.getByRole("button", { name: "Save dish" })).toBeDisabled();
  });

  it("toggles ingredients, adds custom/existing ingredients, and submits", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue({
      id: 10,
      name: "Polenta",
      description: "Hot cornmeal",
      course: "MAIN",
      ingredients: ["Cheese", "Butter"],
    });

    render(<DishForm available={true} onCreate={onCreate} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Dish name"), "  Polenta  ");
    await user.selectOptions(screen.getByLabelText("Course type"), "APPETIZER");
    await user.type(screen.getByLabelText(/Description/i), "  Hot cornmeal  ");

    await user.click(screen.getByLabelText("Cheese"));
    // Toggle off and back on
    await user.click(screen.getByLabelText("Cheese"));
    await user.click(screen.getByLabelText("Cheese"));

    // Add a new ingredient
    await user.type(screen.getByLabelText("New ingredient"), "Butter");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByLabelText("Butter")).toBeChecked();

    // Adding an existing ingredient case-insensitively selects it without duplicating
    await user.type(screen.getByLabelText("New ingredient"), "milk");
    await user.click(screen.getByRole("button", { name: "Add" }));
    expect(screen.getByLabelText("Milk")).toBeChecked();

    await user.click(screen.getByRole("button", { name: "Save dish" }));

    await waitFor(() => {
      expect(onCreate).toHaveBeenCalledWith({
        name: "Polenta",
        description: "Hot cornmeal",
        course: "APPETIZER",
        ingredients: ["Cheese", "Butter", "Milk"],
      });
    });
  });

  it("shows an error alert if onCreate rejects and calls onClose on Cancel", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockRejectedValue(new Error("Dish already exists"));
    const onClose = vi.fn();

    render(<DishForm available={true} onCreate={onCreate} onClose={onClose} />);

    await user.type(screen.getByLabelText("Dish name"), "Soup");
    await user.click(screen.getByRole("button", { name: "Save dish" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Dish already exists");

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
