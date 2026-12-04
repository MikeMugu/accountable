import { type ReactNode, useEffect, useState } from "react";
import { type FieldValues, FormProvider, type Path, type UseFormReturn } from "react-hook-form";

import { ApiError } from "../../api/client";

type Props<T extends FieldValues> = {
  form: UseFormReturn<T>;
  onSubmit: (values: T) => Promise<unknown>;
  onCancel: () => void;
  submitLabel?: string;
  /** The field to focus when the form first shows, so typing can start at once. */
  initialFocus?: Path<T>;
  children: ReactNode;
};

/**
 * Wraps a form: client errors show beside each field and the first invalid field gets
 * the focus; server 422s are mapped onto the same fields (R-REC-1).
 */
export function RecordForm<T extends FieldValues>({
  form,
  onSubmit,
  onCancel,
  submitLabel = "Save",
  initialFocus,
  children,
}: Props<T>) {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialFocus) form.setFocus(initialFocus);
  }, [form, initialFocus]);

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await onSubmit(values);
    } catch (e) {
      if (e instanceof ApiError && Object.keys(e.fieldErrors).length) {
        const known = Object.keys(form.getValues());
        let first: Path<T> | null = null;
        for (const [field, message] of Object.entries(e.fieldErrors)) {
          if (known.includes(field)) {
            form.setError(field as Path<T>, { type: "server", message });
            first ??= field as Path<T>;
          } else {
            setError(message);
          }
        }
        if (first) form.setFocus(first);
      } else {
        setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
      }
    }
  });

  return (
    <FormProvider {...form}>
      <form noValidate onSubmit={submit}>
        {children}
        {error ? (
          <p className="d-error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="d-foot">
          <button type="button" className="btn btn-quiet" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={form.formState.isSubmitting}>
            {submitLabel}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
