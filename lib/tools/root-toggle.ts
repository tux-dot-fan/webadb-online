/**
 * What the root-mode switch shows.
 *
 * Kept in its own module, away from the component, so it can be tested
 * without loading React and the whole ADB stack.
 *
 * The difference between "hidden" and "unavailable" is the difference
 * between a dead end and an explanation. A panel that says "this needs
 * root" and shows no switch leaves the user with nothing to do, so the
 * panel variant has to say why the switch is missing.
 */

export type RootToggleVisibility = "hidden" | "switch" | "unavailable";

/**
 * Decide what the switch shows.
 *
 * @param connected Is there a connected device?
 * @param rootOn Is the session already going through root?
 * @param canGrantRoot Can the device grant root at all — through
 *   `adb root` or through a `su` binary?
 */
export function rootToggleVisibility(input: {
  connected: boolean;
  rootOn: boolean;
  canGrantRoot: boolean;
}): RootToggleVisibility {
  if (!input.connected) return "hidden";
  if (input.rootOn) return "switch";
  return input.canGrantRoot ? "switch" : "unavailable";
}
