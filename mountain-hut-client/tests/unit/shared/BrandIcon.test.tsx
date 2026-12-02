import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Logo, { BrandIcon } from "../../../src/shared/components/Logo.tsx";

describe("Logo and BrandIcon", () => {
  it("renders Logo and BrandIcon images", () => {
    const { container } = render(
      <>
        <Logo />
        <BrandIcon className="w-8 h-8" />
      </>,
    );
    const imgs = container.querySelectorAll("img");
    expect(imgs).toHaveLength(2);
    expect(imgs[1]).toHaveClass("w-8", "h-8");
  });
});
