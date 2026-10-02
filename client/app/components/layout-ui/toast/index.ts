/**
 * App-wide toast notifications, built on sonner.
 *
 * ## Versioning
 * One host ships today: `AppToaster` (top-center). Further variants — a
 * bottom-centre host for mobile, a wide host for long-running jobs — get
 * added here as their own component and the `Toaster` alias below picks the
 * app default, the same way `Modal` and `Confirm` work.
 *
 * @example
 * import { notify } from "~/components/layout-ui";
 *
 * notify.success(t("products.create.done"));
 * notify.info(t("…"));
 * notify.error(error.message);
 * notify.promise(save(), {
 *   loading: t("common.status.saving"),
 *   success: t("common.status.saved"),
 *   error: (e) => e.message,
 * });
 */
export { AppToaster, type AppToasterProps } from "./toaster";

/** Imperative toast API — callable from anywhere, no hook or provider. */
export { toast as notify } from "sonner";

/** Default toast host used app-wide. */
export { AppToaster as Toaster } from "./toaster";
