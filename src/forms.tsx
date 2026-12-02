import { useId } from 'react'
import type { ReactNode } from 'react'
import { ApiError, errorMessage } from './api'

export function fieldError(error: unknown, name: string) {
  return error instanceof ApiError ? error.fields[name] : undefined
}

export function FormError({ error }: { error: unknown }) {
  return error ? <p className="feedback feedback--error" role="alert">{errorMessage(error)}</p> : null
}

export function Field({ label, hint, error, children }: {
  label: string
  hint?: string
  error?: string
  children: (props: { id: string; 'aria-invalid': true | undefined; 'aria-describedby': string | undefined }) => ReactNode
}) {
  const id = useId()
  const details = hint || error ? id + '-details' : undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': details })}
      {details && <div id={details} className="field-notes">
        {hint && <p>{hint}</p>}
        {error && <p className="field-error">{error}</p>}
      </div>}
    </div>
  )
}
