import { ThemeToggle } from "@/components/layout-ui";
import { ThemeProvider } from "@/hooks/use-theme";

/** Theme control — idle island. */
export function HeaderPrefs() {
  return (
    <ThemeProvider>
      <div className="flex items-center gap-1" role="group" aria-label="Preferences">
        <ThemeToggle />
      </div>
    </ThemeProvider>
  );
}
