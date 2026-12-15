import { useState } from 'react';
import { Badge, Button, Card, Field, SelectField, StatCard } from '../../components/Common';
import { useStore } from '../../context/StoreContext';
import { PERMISSIONS, ROLE_PERMISSIONS, STAFF_ROLES, roleKey } from '../../utils/access';
import { Action, AdminShell, ConfirmButton, SectionTitle } from './_AdminShared.jsx';

const blank = { name: '', email: '', phone: '', role: 'Customer Support', active: true, password: '' };

// The platform owner's page: who works on the store and what each of them can do.
export function TeamPage({ view, navigate }) {
  const { team, currentUser, upsertTeamUser, deleteTeamUser } = useStore();
  const [draft, setDraft] = useState(blank);
  const [errors, setErrors] = useState({});
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const owners = team.filter((u) => roleKey(u.role) === 'OWNER' && u.active !== false);
  const editing = Boolean(draft.id);
  const isSelf = draft.id && draft.id === currentUser?.id;
  const role = STAFF_ROLES.find((r) => r.label === draft.role) || STAFF_ROLES[6];

  async function saveUser(e) {
    e.preventDefault();
    const next = {};
    if (!draft.name.trim()) next.name = 'Enter their name.';
    if (!/^\S+@\S+\.\S+$/.test(draft.email.trim())) next.email = 'Enter a valid email.';
    else if (!editing && team.some((u) => u.email.toLowerCase() === draft.email.trim().toLowerCase())) next.email = 'This person is already on the team.';
    if (draft.password && draft.password.length < 8) next.password = 'Use at least 8 characters, or leave it empty to email them a link.';
    setErrors(next);
    if (Object.keys(next).length) return;
    const result = await upsertTeamUser({ ...draft, name: draft.name.trim(), email: draft.email.trim().toLowerCase(), password: draft.password || undefined });
    if (!result.ok) { setFailure(result.message); return; }
    setFailure('');
    setNotice(editing ? `${draft.name} is saved.` : draft.password
      ? `${draft.name} can sign in now with the password you set. Share it with them in person.`
      : `${draft.name} was added. We emailed them a link to choose a password (it works for 3 days).`);
    setDraft(blank);
  }

  async function setActive(user, active) {
    const result = await upsertTeamUser({ ...user, active });
    if (!result.ok) { setFailure(result.message); setNotice(''); return; }
    setFailure('');
    setNotice(active ? `${user.name} can sign in again.` : `${user.name} is suspended and signed out everywhere.`);
  }

  const lastOwner = (user) => roleKey(user.role) === 'OWNER' && owners.length <= 1;

  return (
    <AdminShell view={view} navigate={navigate} title="Team and access" lead="Who can sign in to this dashboard, and what each person can change.">
      <div className="tw-grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <StatCard label="People on the team" value={team.length} />
        <StatCard label="Active" value={team.filter((u) => u.active !== false).length} />
        <StatCard label="Owners" value={owners.length} />
      </div>

      {notice && <p role="status" className="mt-6 rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4 text-sm text-emerald-100">{notice}</p>}
      {failure && <p role="alert" className="mt-4 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-100">{failure}</p>}

      <div className="mt-6 tw-grid gap-6 xl:grid-cols-[420px_1fr]">
        <Card className="p-5">
          <h2 className="text-xl tracking-tight">{editing ? `Edit ${draft.name || 'team member'}` : 'Add a team member'}</h2>
          <form onSubmit={saveUser} className="mt-5 space-y-4" noValidate>
            <Field label="Full name" value={draft.name} error={errors.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <Field label="Email" type="email" value={draft.email} error={errors.email} onChange={(e) => setDraft({ ...draft, email: e.target.value })} />
            <Field label="Phone (optional)" type="tel" value={draft.phone || ''} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            <SelectField label="Role" value={draft.role} disabled={isSelf} onChange={(e) => setDraft({ ...draft, role: e.target.value })}>
              {STAFF_ROLES.map((r) => <option key={r.api} value={r.label}>{r.label}</option>)}
            </SelectField>
            <p className="text-sm text-muted">{isSelf ? 'You cannot change your own role. Another owner can.' : role.desc}</p>
            <Field label={editing ? 'New password (optional)' : 'Password (optional)'} type="password" autoComplete="new-password" value={draft.password || ''} error={errors.password} onChange={(e) => setDraft({ ...draft, password: e.target.value })} />
            {!editing && <p className="text-sm text-muted">Leave the password empty and we email them a link to choose their own.</p>}
            <div className="flex gap-2"><Button type="submit">{editing ? 'Save changes' : 'Add to the team'}</Button>{editing && <Button variant="ghost" onClick={() => { setDraft(blank); setErrors({}); }}>Cancel</Button>}</div>
          </form>
        </Card>

        <Card className="overflow-x-auto p-0">
          <table className="admin-table">
            <thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{team.map((user) => {
              const self = user.id === currentUser?.id;
              return <tr key={user.id}>
                <td><p className="font-bold text-fg">{user.name}{self && <span className="text-muted"> (you)</span>}</p><p className="text-xs text-muted">{user.email}</p></td>
                <td>{user.role}</td>
                <td><Badge status={user.active !== false ? 'active' : 'hidden'}>{user.active !== false ? 'Active' : 'Suspended'}</Badge></td>
                <td><div className="flex flex-wrap gap-2">
                  <Action onClick={() => { setDraft({ ...blank, ...user, password: '' }); setErrors({}); }}>Edit</Action>
                  {!self && !lastOwner(user) && <Action onClick={() => setActive(user, user.active === false)}>{user.active === false ? 'Reactivate' : 'Suspend'}</Action>}
                  {!self && !lastOwner(user) && <ConfirmButton message={`Remove ${user.name} from the team? Their account stays as a shopper account.`} onConfirm={async () => { const r = await deleteTeamUser(user.id); if (r.ok) { setFailure(''); setNotice(`${user.name} was removed from the team.`); } else { setNotice(''); setFailure(r.message); } }}>Remove</ConfirmButton>}
                </div></td>
              </tr>;
            })}</tbody>
          </table>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <SectionTitle title="What each role can do">Set by role, and checked by the server on every request.</SectionTitle>
        <div className="overflow-x-auto">
          <table className="admin-table">
            <thead><tr><th>Area</th>{STAFF_ROLES.map((r) => <th key={r.api}>{r.label}</th>)}</tr></thead>
            <tbody>{PERMISSIONS.map((p) => <tr key={p.key}>
              <td><p className="font-bold text-fg">{p.label}</p><p className="text-xs text-muted">{p.desc}</p></td>
              {STAFF_ROLES.map((r) => <td key={r.api} className="text-center">{ROLE_PERMISSIONS[r.api].includes(p.key) ? <span aria-label="Yes" className="text-gold">✓</span> : <span aria-label="No" className="text-[#6f675f]">–</span>}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </Card>
    </AdminShell>
  );
}
