import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Hero } from "@/components/glass/hero";

describe("Hero", () => {
  it("shows the name as the page heading with subtitle link and sync line", () => {
    render(<Hero name="ALEX" subtitle="Finances" subtitleHref="/" sync="Updated: 06:47" avatarSrc="/avatar.jpg" avatarAlt="Alex" />);
    expect(screen.getByRole("heading", { level: 1, name: "ALEX" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Finances/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("img", { name: "Alex" })).toBeInTheDocument();
    expect(screen.getByText("Updated: 06:47")).toBeInTheDocument();
  });

  it("falls back to a decorative initial without an image", () => {
    render(<Hero name="alex" />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("A")).toHaveAttribute("aria-hidden", "true");
  });
});
