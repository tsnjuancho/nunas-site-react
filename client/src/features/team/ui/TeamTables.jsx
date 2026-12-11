import { formatTimestamp } from "../../../lib/format";
import { inviteState } from "../domain/access";

export const MemberTable = ({ members, currentUid, busy, onToggle }) => (
  <div className="table-wrap">
    <table className="table">
      <thead><tr><th>Cuenta</th><th>Rol</th><th>Acceso</th><th>Acciones</th></tr></thead>
      <tbody>{members.map((member) => (
        <tr key={member.id}>
          <td>{member.email || member.name || member.id}<br /><small className="muted">{member.id}</small></td>
          <td>{member.role === "sysadmin" ? "Sysadmin" : "Admin"}</td>
          <td>{member.active === false ? "Deshabilitado" : "Activo"}</td>
          <td>{member.id !== currentUid && (!member.role || member.role === "admin") ? <button className="btn btn-ghost" type="button" disabled={Boolean(busy)} onClick={() => onToggle(member)}>{member.active === false ? "Habilitar" : "Deshabilitar"}</button> : "—"}</td>
        </tr>
      ))}</tbody>
    </table>
  </div>
);

const labels = { pending: "Pendiente", accepted: "Aceptada", revoked: "Revocada", expired: "Vencida" };

export const InviteTable = ({ invites, busy, onRevoke }) => (
  <div className="table-wrap">
    <table className="table">
      <thead><tr><th>Correo</th><th>Estado</th><th>Vence</th><th>Acciones</th></tr></thead>
      <tbody>{invites.map((invite) => (
        <tr key={invite.id}>
          <td>{invite.email}</td>
          <td>{labels[inviteState(invite)] || invite.status}</td>
          <td>{formatTimestamp(invite.expiresAt)}</td>
          <td>{inviteState(invite) === "pending" ? <button className="btn btn-danger" type="button" disabled={Boolean(busy)} onClick={() => onRevoke(invite.id)}>Revocar enlace</button> : "—"}</td>
        </tr>
      ))}</tbody>
    </table>
  </div>
);
