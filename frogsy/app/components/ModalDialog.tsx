"use client";

import { useEffect, useRef, type ReactNode } from "react";

interface ModalDialogProps {
  children: ReactNode;
  className: string;
  labelledBy: string;
  onClose: () => void;
  closeOnEscape?: boolean;
}

export default function ModalDialog({
  children,
  className,
  labelledBy,
  onClose,
  closeOnEscape = true,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    return () => {
      if (!dialog.open) return;
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={className}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        if (closeOnEscape) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
