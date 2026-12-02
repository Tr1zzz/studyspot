import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from './api'
import type { Session } from './api'
import { Field, fieldError, FormError } from './forms'

export function AccountForm({ onLogin }: { onLogin: (session: Session) => void }) {
  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email')).trim()
    const password = String(form.get('password'))

    setError(null)
    let created = false
    setBusy(true)
    try {
      if (register) {
        await api.register({ displayName: String(form.get('displayName')).trim(), email, password })
        created = true
      }
      await api.login(email, password)
      const session = await api.session()
      if (!session) throw new ApiError(401, 'Sesja nie została zapisana. Zaloguj się ponownie.')
      onLogin(session)
    } catch (failure) {
      if (created) {
        setRegister(false)
        setError(new ApiError(400, 'Konto zostało utworzone. Zaloguj się podanym adresem i hasłem.'))
      } else {
        setError(failure instanceof ApiError && failure.status === 401
          ? new ApiError(401, 'Nieprawidłowy adres e-mail lub hasło.')
          : failure)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="form-panel account-panel">
      <h2>{register ? 'Załóż konto' : 'Zaloguj się'}</h2>
      <form className="form-stack" onSubmit={submit}>
        <fieldset disabled={busy}>
          {register && <Field label="Nazwa wyświetlana" hint="Zobaczą ją inni czytelnicy Twoich opinii." error={fieldError(error, 'displayName')}>
            {(props) => <input {...props} name="displayName" autoComplete="nickname" required minLength={2} maxLength={60} />}
          </Field>}
          <Field label="Adres e-mail" error={fieldError(error, 'email')}>
            {(props) => <input {...props} name="email" type="email" autoComplete="username" required maxLength={254} />}
          </Field>
          <Field label="Hasło" hint={register ? 'Co najmniej 10 znaków.' : undefined} error={fieldError(error, 'password')}>
            {(props) => <input {...props} name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'}
              required minLength={register ? 10 : undefined} maxLength={72} />}
          </Field>
          <FormError error={error} />
          <button type="submit" className="primary-button">{busy ? 'Proszę czekać…' : register ? 'Utwórz konto' : 'Zaloguj się'}</button>
        </fieldset>
      </form>
      <button type="button" className="text-button" disabled={busy} onClick={() => { setRegister(!register); setError(null) }}>
        {register ? 'Mam już konto' : 'Załóż konto'}
      </button>
    </div>
  )
}
