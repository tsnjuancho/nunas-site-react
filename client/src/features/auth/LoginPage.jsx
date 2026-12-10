import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { login, logout } from "../../services/authService";
import { authErrorMessage } from "./domain/auth";

export const LoginPage = () => {
    const { user, isAdmin, loading } = useAuth();
    const [form, setForm] = useState({ email: '', password: '' })
    const [error, setError] = useState('')
    const [sending, setSending] = useState(false)
    const navigate = useNavigate()
    const location = useLocation()

    if (!loading && user && isAdmin) {
        return <Navigate to={location.state?.from || "/admin"} replace />
    }

    const submit = async (event) => {
        event.preventDefault()
        setError('')
        setSending(true)
        try {
            await login(form.email, form.password)
            navigate(location.state?.from || "/admin", { replace: true })
        } catch (cause) {
            console.error(cause)
            setError(authErrorMessage(cause))
        } finally {
            setSending(false)
        }
    }

    const change = ({ target }) => {
        setForm({ ...form, [target.name]: target.value })
    }

    return (
        <section className="wrap auth">
            <form className="auth-card" onSubmit={submit}>
                <h1>Panel de Nuna's</h1>
                {!loading && user && !isAdmin && (
                    <p className="form-error" role="alert">
                        Esta cuenta no tiene permisos de administración.{" "}
                        <button type="button" className="btn btn-ghost" onClick={logout}>Salir</button>
                    </p>
                )}
                {error && <p className="form-error" role="alert">{error}</p>}
                <label>Correo
                    <input type="email" name="email" value={form.email} onChange={change} required autoComplete="username" />
                </label>
                <label>Contraseña
                    <input type="password" name="password" value={form.password} onChange={change} required autoComplete="current-password" />
                </label>
                <button className="btn btn-primary btn-block" type="submit" disabled={sending}>
                    {sending ? 'Ingresando...' : 'Ingresar'}
                </button>
            </form>
        </section>
    )
}
