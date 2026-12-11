import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../../contexts/AuthContext";
import { showError, showSuccess } from "../../../lib/alert";
import { teamRepository } from "../repository/teamRepository";
import { MemberTable, InviteTable } from "./TeamTables";

const TeamPanel = () => {
  const { user } = useAuth();
  const [members, setMembers] = useState([]);
  const [invites, setInvites] = useState([]);
  const [email, setEmail] = useState("");
  const [created, setCreated] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState({ members: false, invites: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const onError = () => { if (active) setError("No fue posible leer el equipo y las invitaciones."); };
    const stopMembers = teamRepository.subscribeMembers((items) => {
      if (!active) return;
      setMembers(items);
      setReady((current) => ({ ...current, members: true }));
    }, onError);
    const stopInvites = teamRepository.subscribeInvites((items) => {
      if (!active) return;
      setInvites(items);
      setReady((current) => ({ ...current, invites: true }));
    }, onError);
    return () => { active = false; stopMembers(); stopInvites(); };
  }, [attempt]);

  const perform = async (name, action) => {
    if (busy) return;
    setBusy(name);
    try { await action(); } catch (cause) { showError(cause); } finally { setBusy(""); }
  };

  const createInvite = (event) => {
    event.preventDefault();
    perform("create", async () => {
      const invite = await teamRepository.createInvite(email, window.location.origin);
      setCreated(invite);
      setEmail("");
    });
  };

  if (error) return <section className="panel"><p role="alert" className="form-error">{error}</p><button className="btn btn-ghost" type="button" onClick={() => { setError(""); setReady({ members: false, invites: false }); setAttempt((value) => value + 1); }}>Reintentar</button></section>;
  if (!ready.members || !ready.invites) return <p className="empty">Cargando equipo...</p>;

  return (
    <>
      <h1>Equipo e invitaciones</h1>
      <p className="muted">Los administradores comparten el catálogo y los pedidos de Nuna's. Solo tú puedes gestionar sus accesos.</p>
      <section className="panel">
        <h2>Invitar administrador</h2>
        <form className="stack" onSubmit={createInvite}>
          <label>Correo del compañero<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} disabled={Boolean(busy)} /></label>
          <p className="muted small">El enlace sirve una sola vez, vence en 48 horas y requiere verificar ese correo.</p>
          <button className="btn btn-primary" type="submit" disabled={Boolean(busy)}>{busy === "create" ? "Creando..." : "Crear enlace de invitación"}</button>
        </form>
        {created && <div className="invite-result" role="status">
          <p>Invitación para <strong>{created.email}</strong>. Copia el enlace y compártelo con tu compañero.</p>
          <label>Enlace de invitación<input readOnly value={created.url} onClick={(event) => event.currentTarget.select()} /></label>
          <button className="btn btn-ghost" type="button" onClick={async () => { try { await navigator.clipboard.writeText(created.url); await showSuccess("Enlace copiado"); } catch { showError(null, "Selecciona el enlace y cópialo manualmente."); } }}>Copiar enlace</button>
          <p className="small muted">El enlace se muestra al crearlo. Si lo pierdes, revócalo y genera otro.</p>
        </div>}
      </section>
      <h2>Miembros del equipo</h2>
      <MemberTable members={members} currentUid={user.uid} busy={busy} onToggle={(member) => perform(member.id, () => teamRepository.setActive(member.id, member.active === false))} />
      <h2>Invitaciones</h2>
      {invites.length ? <InviteTable invites={invites} busy={busy} onRevoke={(id) => perform(id, async () => { await teamRepository.revokeInvite(id); if (created?.id === id) setCreated(null); })} /> : <p className="empty">Todavía no has creado invitaciones.</p>}
    </>
  );
};

export const TeamPage = () => {
  const { isSysadmin, loading } = useAuth();
  if (loading) return <p className="empty">Cargando...</p>;
  if (!isSysadmin) return <Navigate to="/admin" replace />;
  return <TeamPanel />;
};
