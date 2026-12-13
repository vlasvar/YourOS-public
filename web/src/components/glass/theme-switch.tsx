"use client";

import { useState } from "react";

import { applyThemePreference, type ThemePreference } from "@/lib/theme";

import { Segmented } from "./segmented";

const OPTIONS = [
  { value: "system", label: "Device" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
] as const satisfies readonly { value: ThemePreference; label: string }[];

export type ThemeSwitchProps = {
  /** The server-read preference (`readThemePreference()`). */
  initial: ThemePreference;
  label?: string;
  /** Stretch to the container width (sidebar). */
  fullWidth?: boolean;
};

/** Segmented Συσκευή / Φωτεινό / Σκοτεινό; writes the `theme` cookie and `<html data-theme>`. */
export function ThemeSwitch({ initial, label = "Appearance", fullWidth }: ThemeSwitchProps) {
  const [value, setValue] = useState<ThemePreference>(initial);
  return (
    <Segmented
      label={label}
      fullWidth={fullWidth}
      options={OPTIONS}
      value={value}
      onChange={(next) => {
        setValue(next);
        applyThemePreference(next);
      }}
    />
  );
}
