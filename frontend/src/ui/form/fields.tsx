import { type ReactNode, useId } from "react";
import { type RegisterOptions, useFormContext } from "react-hook-form";

type Common = {
  name: string;
  label: string;
  optional?: boolean;
  className?: string;
  options?: RegisterOptions;
};

function useField(name: string) {
  const { register, formState } = useFormContext();
  const id = useId();
  const error = formState.errors[name]?.message as string | undefined;
  const errorId = `${id}-error`;
  const aria = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? errorId : undefined,
  };
  return { register, error, errorId, aria, id };
}

function Shell({
  id,
  label,
  optional,
  error,
  errorId,
  className,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  error?: string;
  errorId: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`field ${className ?? ""}`}>
      <label htmlFor={id}>
        {label}
        {optional ? <span className="hint"> (optional)</span> : null}
      </label>
      {children}
      {error ? (
        <div id={errorId} className="error">
          {error}
        </div>
      ) : null}
    </div>
  );
}

export function TextField({
  name,
  label,
  optional,
  className,
  options,
  type = "text",
  affix,
  ...rest
}: Common & {
  type?: string;
  affix?: string;
  placeholder?: string;
  inputMode?: "numeric" | "email" | "tel" | "url" | "text";
}) {
  const { register, error, errorId, aria, id } = useField(name);
  const input = (
    <input type={type} className="input" {...aria} {...rest} {...register(name, options)} />
  );
  return (
    <Shell
      id={id}
      label={label}
      optional={optional}
      error={error}
      errorId={errorId}
      className={className}
    >
      {affix ? (
        <div className="input-affix">
          {input}
          <span className="affix">{affix}</span>
        </div>
      ) : (
        input
      )}
    </Shell>
  );
}

export function TextAreaField({ name, label, optional, className, options }: Common) {
  const { register, error, errorId, aria, id } = useField(name);
  return (
    <Shell
      id={id}
      label={label}
      optional={optional}
      error={error}
      errorId={errorId}
      className={className}
    >
      <textarea className="textarea" {...aria} {...register(name, options)} />
    </Shell>
  );
}

export function SelectField({
  name,
  label,
  optional,
  className,
  options,
  children,
}: Common & { children: ReactNode }) {
  const { register, error, errorId, aria, id } = useField(name);
  return (
    <Shell
      id={id}
      label={label}
      optional={optional}
      error={error}
      errorId={errorId}
      className={className}
    >
      <select className="select" {...aria} {...register(name, options)}>
        {children}
      </select>
    </Shell>
  );
}
