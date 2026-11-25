"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./button";
export function ConfirmDialog({
  disabled,
  onConfirm,
  children,
}: {
  disabled: boolean;
  onConfirm: () => void;
  children: string;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button disabled={disabled}>Confirm payment</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title>Confirm demo payment</Dialog.Title>
          <Dialog.Description>{children}</Dialog.Description>
          <div className="actions">
            <Dialog.Close asChild>
              <Button variant="outline">Cancel</Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button onClick={onConfirm}>Pay now</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
