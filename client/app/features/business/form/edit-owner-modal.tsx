import { useState } from "react";
import { MODAL_LARGE_CLASS, Modal } from "~/components/layout-ui/modal";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import type { MutationOpComponentProps } from "~/ops";

type OwnerPayload = {
  id: string;
  user?: {
    email?: string;
    firstName?: string;
    lastName?: string;
  } | null;
};

export function EditOwnerModal({
  isOpen,
  payload,
  isError,
  error,
  close,
  submit,
  isPending,
}: MutationOpComponentProps) {
  const row = (payload ?? {}) as OwnerPayload;
  const [email, setEmail] = useState(row.user?.email ?? "");
  const [firstName, setFirstName] = useState(row.user?.firstName ?? "");
  const [lastName, setLastName] = useState(row.user?.lastName ?? "");

  if (!isOpen || !row.id) return null;

  return (
    <Modal
      open={isOpen}
      title="Edit owner"
      description="Update the business owner account."
      onClose={close}
      className={MODAL_LARGE_CLASS}
      error={
        isError
          ? error instanceof Error
            ? error.message
            : "Update failed"
          : null
      }
      footer={
        <>
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="edit-owner-form" disabled={isPending}>
            {isPending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <form
        id="edit-owner-form"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void submit({
            id: row.id,
            user: {
              email: email.trim(),
              firstName: firstName.trim(),
              lastName: lastName.trim(),
            },
          }).then(() => close());
        }}
      >
        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3">
          <div className="grid gap-2">
            <Label htmlFor="owner-first">First name</Label>
            <Input
              id="owner-first"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="owner-last">Last name</Label>
            <Input
              id="owner-last"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="owner-email">Email</Label>
          <Input
            id="owner-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
      </form>
    </Modal>
  );
}
