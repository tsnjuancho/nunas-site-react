import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { login, logout, refreshVerification, registerInvitedUser, sendVerification } from "../../services/authService";
import { teamRepository } from "../team/repository/teamRepository";
import { inviteState, normalizeEmail } from "../team/domain/access";
import { authErrorMessage } from "./domain/auth";

const InvitationLogin = ({ email }) => {
  const [mode, setMode] = useState("register");
  const [address, setAddress] = useState(email);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "register") await registerInvitedUser(address, password);
      else await login(address, password);
    } catch (cause) { setError(authErrorMessage(cause)); } finally { setBusy(false); }
  };

  return <form className="auth-card stack" onSubmit={submit}>
    <h1>Invitación a Nuna's</h1>
    <p>Ingresa con el correo al que se envió la invitación. Si todavía no tienes cuenta, créala aquí.</p>
    <label>Correo<input type="email" value={address} onChange={(event) => setAddress(event.target.value)} required autoComplete="username" /></label>
    <label>Contraseña<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={mode === "register" ? 6 : undefined} autoComplete={mode === "register" ? "new-password" : "current-password"} /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Procesando..." : mode === "register" ? "Crear mi cuenta" : "Iniciar sesión"}</button>
    <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => { setMode(mode === "register" ? "login" : "register"); setPassword(""); setError(""); }}>{mode === "register" ? "Ya tengo cuenta: iniciar sesión" : "Crear una cuenta nueva"}</button>
  </form>;
};

const AcceptInvitation = ({ token }) => {
  const { user } = useAuth();
  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(user.emailVerified);
  const [done, setDone] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    teamRepository.getInvite(token).then((item) => { if (active) setInvite(item); }).catch(() => {
      if (active) setError("La invitación no está disponible para este correo, o no fue posible consultarla.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [token, attempt]);

  const perform = async (action) => {
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); } catch (cause) { setError(cause.code?.startsWith("auth/") ? authErrorMessage(cause) : cause.message || "No fue posible completar la acción."); } finally { setBusy(false); }
  };

  if (done) return <section className="auth-card"><h1>¡Ya eres parte del equipo!</h1><p>Tu acceso de administrador está habilitado.</p><Link className="btn btn-primary" to="/admin">Entrar al panel</Link></section>;
  if (loading) return <p className="empty">Revisando invitación...</p>;
  const available = invite && inviteState(invite) === "pending" && invite.email === normalizeEmail(user.email);

  return <section className="auth-card stack">
    <h1>Aceptar invitación</h1>
    <p>Sesión: <strong>{user.email}</strong></p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {!invite ? <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => { setError(""); setLoading(true); setAttempt((value) => value + 1); }}>Reintentar</button> : !available ? <p>Este enlace venció, ya fue utilizado o fue revocado. Solicita una nueva invitación al sysadmin.</p> : (
      <>
        <p>Tendrás acceso al catálogo y a los pedidos compartidos como administrador.</p>
        {!verified ? <>
          <p>Verifica tu correo para activar el acceso. Abre el mensaje de Firebase y luego vuelve a esta pestaña.</p>
          <button className="btn btn-primary" type="button" disabled={busy} onClick={() => perform(async () => { await sendVerification(); setNotice("Correo de verificación enviado. Revisa también la carpeta de spam."); })}>Enviar correo de verificación</button>
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => perform(async () => { const checked = await refreshVerification(); setVerified(checked); if (!checked) setNotice("Tu correo todavía aparece sin verificar."); })}>Ya verifiqué mi correo</button>
        </> : <button className="btn btn-primary" type="button" disabled={busy} onClick={() => perform(async () => { await teamRepository.acceptInvite(token); setDone(true); })}>{busy ? "Activando acceso..." : "Aceptar invitación y entrar al equipo"}</button>}
      </>
    )}
    <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => perform(logout)}>Usar otra cuenta</button>
  </section>;
};

export const InvitePage = () => {
  const { user, isAdmin, loading } = useAuth();
  const location = useLocation();
  const params = new URLSearchParams(location.hash.slice(1));
  const token = params.get("token") || "";
  const email = params.get("correo") || "";
  let content;
  if (!/^[a-f0-9]{64}$/.test(token)) content = <section className="auth-card"><h1>Enlace inválido</h1><p>Pide al sysadmin una invitación nueva.</p></section>;
  else if (loading) content = <p className="empty">Cargando...</p>;
  else if (isAdmin) content = <section className="auth-card"><h1>Ya tienes acceso al panel</h1><Link className="btn btn-primary" to="/admin">Entrar al panel</Link></section>;
  else content = user ? <AcceptInvitation key={`${user.uid}-${token}`} token={token} /> : <InvitationLogin key={token} email={email} />;
  return <section className="wrap auth">{content}</section>;
};
