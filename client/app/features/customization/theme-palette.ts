/**
 * Turns a business's two brand colours into the full shadcn token set.
 *
 * The theme stores only a primary and a secondary per mode, but the UI is
 * painted from some thirty tokens (`app.css`). Setting just `--primary` and
 * `--secondary` leaves the rest — surfaces, borders, hovers, the sidebar,
 * charts — in the app's own purple and orange, so the brand looks half applied.
 *
 * The pattern, the same in light and dark:
 *
 *  - **primary** → the solid brand colour (buttons, links, focus rings, the
 *    active marks) *and* a faint tint through every neutral: page, muted
 *    surfaces, borders, the sidebar, text. That is what makes the whole portal
 *    read as the brand's rather than only its buttons.
 *  - **secondary** → the solid secondary (secondary buttons, badges) *and* the
 *    interactive surfaces: hover and selected rows, menu items, the active
 *    sidebar item.
 *  - charts alternate the two, with a lighter step of each.
 *
 * A token is only written when its source colour is set, so a theme with just
 * a primary keeps the app's own secondary-driven tokens, and the other way
 * round.
 */

/** What a colour may look like — keeps a stored value from breaking out of the rule. */
const SAFE_COLOR = /^[#\w(),.%\s/-]+$/;

function clean(color: string | null | undefined): string | null {
  const value = color?.trim();
  return value && SAFE_COLOR.test(value) ? value : null;
}

/**
 * Text colour that stays legible on a brand colour — a business may pick a
 * pale one, where a white label would vanish. Anything that is not a hex
 * colour keeps white.
 */
function readableOn(color: string): string {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return "#ffffff";
  const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return luminance > 0.4 ? "#111827" : "#ffffff";
}

/** `amount`% of `color` blended into `base`. */
const mix = (color: string, amount: number, base: string) =>
  `color-mix(in oklch, ${color} ${amount}%, ${base})`;

type Tokens = Record<string, string>;

/** The neutrals each mode is tinted from. */
const LIGHT = { surface: "#ffffff", ink: "#101014", inkSoft: "#5b5b66" };
const DARK = { page: "#0b0b0f", raised: "#17171c", sunken: "#202027", side: "#121217" };

function lightTokens(primary: string | null, secondary: string | null): Tokens {
  const tokens: Tokens = {};
  if (primary) {
    const onPrimary = readableOn(primary);
    const ink = mix(primary, 20, LIGHT.ink);
    const border = mix(primary, 12, LIGHT.surface);
    Object.assign(tokens, {
      primary,
      "primary-foreground": onPrimary,
      ring: primary,
      background: mix(primary, 3, LIGHT.surface),
      foreground: ink,
      "card-foreground": ink,
      "popover-foreground": ink,
      muted: mix(primary, 6, LIGHT.surface),
      "muted-foreground": mix(primary, 15, LIGHT.inkSoft),
      border,
      input: border,
      "chart-1": primary,
      "chart-4": mix(primary, 60, LIGHT.surface),
      sidebar: mix(primary, 4, LIGHT.surface),
      "sidebar-foreground": ink,
      "sidebar-primary": primary,
      "sidebar-primary-foreground": onPrimary,
      "sidebar-border": border,
      "sidebar-ring": primary,
    });
  }
  if (secondary) {
    const surface = mix(secondary, 22, LIGHT.surface);
    const onSurface = mix(secondary, 30, LIGHT.ink);
    Object.assign(tokens, {
      secondary,
      "secondary-foreground": readableOn(secondary),
      accent: surface,
      "accent-foreground": onSurface,
      "chart-2": secondary,
      "chart-3": mix(secondary, 60, LIGHT.surface),
      "sidebar-accent": surface,
      "sidebar-accent-foreground": onSurface,
    });
  }
  return tokens;
}

function darkTokens(primary: string | null, secondary: string | null): Tokens {
  const tokens: Tokens = {};
  if (primary) {
    const onPrimary = readableOn(primary);
    const raised = mix(primary, 10, DARK.raised);
    Object.assign(tokens, {
      primary,
      "primary-foreground": onPrimary,
      ring: primary,
      background: mix(primary, 8, DARK.page),
      card: raised,
      popover: raised,
      muted: mix(primary, 12, DARK.sunken),
      "chart-1": primary,
      "chart-4": mix(primary, 65, "#ffffff"),
      sidebar: mix(primary, 9, DARK.side),
      "sidebar-primary": primary,
      "sidebar-primary-foreground": onPrimary,
      "sidebar-ring": primary,
    });
  }
  if (secondary) {
    const surface = mix(secondary, 32, DARK.raised);
    const onSurface = mix(secondary, 12, "#ffffff");
    Object.assign(tokens, {
      secondary,
      "secondary-foreground": readableOn(secondary),
      accent: surface,
      "accent-foreground": onSurface,
      "chart-2": secondary,
      "chart-3": mix(secondary, 70, "#ffffff"),
      "sidebar-accent": surface,
      "sidebar-accent-foreground": onSurface,
    });
  }
  return tokens;
}

const declarations = (tokens: Tokens) =>
  Object.entries(tokens)
    .map(([name, value]) => `--${name}: ${value};`)
    .join(" ");

export type BrandColors = {
  primaryColorLight?: string | null;
  primaryColorDark?: string | null;
  secondaryColorLight?: string | null;
  secondaryColorDark?: string | null;
};

/**
 * The declarations for `:root` and for `.dark`. A colour set for one mode only
 * is used for the other as well, so a business that filled in just the light
 * pair is not left with the app's own colours in dark mode.
 */
export function buildBrandPalette(colors: BrandColors): {
  light: string;
  dark: string;
} {
  const primaryLight = clean(colors.primaryColorLight) ?? clean(colors.primaryColorDark);
  const primaryDark = clean(colors.primaryColorDark) ?? clean(colors.primaryColorLight);
  const secondaryLight =
    clean(colors.secondaryColorLight) ?? clean(colors.secondaryColorDark);
  const secondaryDark =
    clean(colors.secondaryColorDark) ?? clean(colors.secondaryColorLight);

  return {
    light: declarations(lightTokens(primaryLight, secondaryLight)),
    dark: declarations(darkTokens(primaryDark, secondaryDark)),
  };
}
