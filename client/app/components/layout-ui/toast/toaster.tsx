import { Toaster as SonnerToaster } from "sonner";
import { useTheme } from "~/hooks";

export type AppToasterProps = {
  /** Screen position. Default `top-center`. */
  position?:
    | "top-left"
    | "top-center"
    | "top-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right";
  /** Auto-dismiss delay in ms. Default 4000. */
  duration?: number;
  /** Show a close button on each toast. Default true. */
  closeButton?: boolean;
  /** Stack toasts instead of collapsing them. Default false. */
  expand?: boolean;
};

/**
 * Default toast host — mount once, near the app root.
 *
 * Follows the app theme and paints toasts with the same tokens as the rest
 * of layout-ui, so notifications match cards and dialogs.
 *
 * @example
 * // root.tsx
 * <ThemeProvider>
 *   …
 *   <AppToaster />
 * </ThemeProvider>
 */
export function AppToaster({
  position = "top-center",
  duration = 4000,
  closeButton = true,
  expand = false,
}: AppToasterProps) {
  const { resolvedTheme } = useTheme();

  return (
    <SonnerToaster
      theme={resolvedTheme}
      position={position}
      duration={duration}
      closeButton={closeButton}
      expand={expand}
      richColors
      toastOptions={{
        // No bg/text override on `toast` — richColors paints success (green),
        // info (blue), warning (amber) and error (red) per type.
        classNames: {
          toast: "group rounded-xl shadow-lg",
          title: "text-sm font-medium",
          description: "text-sm opacity-90",
          actionButton: "bg-primary text-primary-foreground",
          cancelButton: "bg-muted text-muted-foreground",
        },
      }}
    />
  );
}
