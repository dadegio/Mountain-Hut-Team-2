import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import MenuEditor from "../../../src/menus/components/MenuEditor.tsx";

const dishes = [
  { id: 1, name: "Polenta", description: "Cornmeal", course: "MAIN" as const, ingredients: ["Corn"] },
];

describe("MenuEditor course add/remove & save error", () => {
  it("adds and removes courses and displays error when onSave rejects", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn().mockRejectedValue(new Error("Save failed"));

    render(<MenuEditor menu={null} dishes={dishes} onSave={onSave} onNewDish={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "+ Add course" }));
    expect(screen.getByLabelText("Course 7")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove course 7" }));
    expect(screen.queryByLabelText("Course 7")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("Menu name"), "Test Menu");
    await user.selectOptions(screen.getByLabelText("Course 1"), "1");
    await user.click(screen.getByRole("button", { name: "Create menu" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
  });
});
