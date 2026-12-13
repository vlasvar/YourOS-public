import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const signIn = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("next-auth/react", () => ({ signIn }));

import { SignInButton } from "./sign-in-button";

describe("SignInButton", () => {
  it("signs in with Google and comes back to the home screen, as before", () => {
    render(<SignInButton />);
    fireEvent.click(screen.getByRole("button", { name: "Sign in with Google" }));
    expect(signIn).toHaveBeenCalledWith("google", { callbackUrl: "/" });
    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
  });
});
