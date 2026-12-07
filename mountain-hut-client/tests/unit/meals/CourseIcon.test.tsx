import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import CourseIcon from "../../../src/meals/components/CourseIcon.tsx";
import type { Course } from "../../../src/meals/types/meal.ts";

describe("CourseIcon", () => {
  it.each<Course>(["APPETIZER", "MAIN", "SIDE", "DESSERT", "BEVERAGE"])(
    "renders an svg icon for %s",
    (course) => {
      const { container } = render(<CourseIcon course={course} className="h-6 w-6" />);
      const svg = container.querySelector("svg");
      expect(svg).toBeInTheDocument();
      expect(svg).toHaveClass("h-6", "w-6");
    },
  );
});
