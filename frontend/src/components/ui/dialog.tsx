"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Button } from "./button";
export function ConfirmDialog({
  disabled,
  onConfirm,
  children,
  labels = {
    trigger: "Confirm payment",
    title: "Confirm demo payment",
    confirm: "Pay now",
    dismiss: "Cancel",
  },
}: {
  disabled: boolean;
  onConfirm: () => void;
  children: string;
  labels?: { trigger: string; title: string; confirm: string; dismiss: string };
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button disabled={disabled}>{labels.trigger}</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="dialog">
          <Dialog.Title>{labels.title}</Dialog.Title>
          <Dialog.Description>{children}</Dialog.Description>
          <div className="actions">
            <Dialog.Close asChild>
              <Button variant="outline">{labels.dismiss}</Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button onClick={onConfirm}>{labels.confirm}</Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
