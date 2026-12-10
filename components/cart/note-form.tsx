"use client";

import { cn } from "cn";
import { ChevronDownIcon, Loader2 } from "lucide-react";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CART_NOTE_MAX_LENGTH } from "@/lib/cart";
import { useCart, useCartForm } from "@/lib/cart/client";
import type { Cart } from "@/lib/cart/types";

interface CartNoteFormProps {
  cart: Cart;
}

interface PendingNoteSubmission {
  expectedNote: string;
  started: boolean;
}

export function CartNoteForm({ cart }: CartNoteFormProps) {
  const { formProps, register } = useCartForm();
  const isPending = useCart((state) => state.pending.note);
  const noteErrors = useCart((state) => state.errors.note);
  const savedNote = cart.note ?? "";
  const [open, setOpen] = useState(false);
  const [draftState, setDraftState] = useState({ draft: savedNote, syncedNote: savedNote });
  const [pendingSubmission, setPendingSubmission] = useState<PendingNoteSubmission | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fieldId = useId();
  const panelId = useId();

  const noteError = [...noteErrors.userErrors, ...noteErrors.warnings][0]?.message ?? null;

  if (pendingSubmission && isPending && !pendingSubmission.started) {
    setPendingSubmission({ ...pendingSubmission, started: true });
  } else if (pendingSubmission?.started && !isPending) {
    const succeeded = !noteError && savedNote.trim() === pendingSubmission.expectedNote;
    setPendingSubmission(null);
    if (succeeded) {
      setOpen(false);
      setSubmitError(null);
      setDraftState({ draft: savedNote, syncedNote: savedNote });
    } else if (!noteError) {
      setSubmitError("We couldn't update your order note. Please try again.");
    }
  } else if (!isPending && !pendingSubmission && draftState.syncedNote !== savedNote) {
    setDraftState({ draft: savedNote, syncedNote: savedNote });
  }

  const draft = draftState.draft;
  const trimmedDraft = draft.trim();
  const isDirty = trimmedDraft !== savedNote.trim();
  const error = noteError ?? submitError;

  return (
    <div className="grid gap-2">
      <button
        aria-controls={panelId}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        onClick={() => {
          setSubmitError(null);
          setOpen((prev) => !prev);
        }}
        type="button"
      >
        <span className="truncate">
          {savedNote ? `Order note: ${savedNote}` : "Add order note"}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className={cn(
            "size-3.5 shrink-0 transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div className="grid gap-2.5 rounded-lg border p-3" id={panelId}>
          <Label className="sr-only" htmlFor={fieldId}>
            Order note
          </Label>

          <form
            {...formProps({
              afterSubmit: () => {
                setSubmitError(null);
                setPendingSubmission({ expectedNote: trimmedDraft, started: isPending });
              },
              beforeSubmit: (event) => {
                if (!isDirty) {
                  event.preventDefault();
                  setOpen(false);
                  return;
                }
                const field = event.currentTarget.elements.namedItem("note");
                if (field instanceof HTMLTextAreaElement) field.value = trimmedDraft;
                setDraftState((prev) => ({ ...prev, draft: trimmedDraft }));
              },
            })}
            className="flex items-start gap-2.5"
          >
            <Textarea
              {...register("note", { value: draft })}
              aria-invalid={error ? true : undefined}
              className="field-sizing-content min-h-9 max-h-32 flex-1 resize-none py-1.5"
              disabled={isPending}
              id={fieldId}
              maxLength={CART_NOTE_MAX_LENGTH}
              onChange={(event) => {
                if (submitError) setSubmitError(null);
                setDraftState((prev) => ({ ...prev, draft: event.target.value }));
              }}
              placeholder="Special instructions for your order"
              value={draft}
            />
            <Button {...register("note-update")} disabled={isPending || !isDirty} type="submit">
              {isPending ? (
                <>
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <span className="sr-only">Save</span>
                </>
              ) : (
                "Save"
              )}
            </Button>
          </form>

          {savedNote ? (
            <form
              {...formProps({
                afterSubmit: () => {
                  setSubmitError(null);
                  setPendingSubmission({ expectedNote: "", started: isPending });
                },
              })}
              className="flex justify-end"
            >
              <input type="hidden" {...register("note", { value: "" })} />
              <Button
                {...register("note-update")}
                className="h-auto p-0 text-xs"
                disabled={isPending}
                type="submit"
                variant="link"
              >
                Clear note
              </Button>
            </form>
          ) : null}

          {error ? (
            <p className="text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
