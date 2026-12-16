import { FormEvent, useEffect, useState } from 'react';
import { createAdmin, deactivateAdmin, getAdminCount, getAdmins, updateAdmin } from '../../api/userApi';
import Avatar from '../../components/common/Avatar';
import Button from '../../components/common/Button';
import ConfirmModal from '../../components/common/ConfirmModal';
import DataTable from '../../components/common/DataTable';
import Modal from '../../components/common/Modal';
import { FormField, SelectMenu, toSelectOptions } from '../../components/form';
import {
  Alert,
  CellMain,
  IconButton,
  Page,
  PageHeader,
  RecordsHeader,
  StatCard,
  StatGrid,
  Tag,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../hooks/useToast';
import type { User } from '../../types';
import { FiEdit2, FiEye, FiEyeOff, FiPlus, FiRefreshCw, FiShield, FiTrash2, FiUser, FiUsers } from 'react-icons/fi';

export default function AdminsPage() {
  const [admins, setAdmins] = useState<User[]>([]);
  const [adminCount, setAdminCount] = useState(0);
  const [editing, setEditing] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [revoke, setRevoke] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    email_id: '',
    password: '',
    role: 'Admin' as User['role'],
  });
  const { user } = useAuth();
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [adminList, count] = await Promise.all([getAdmins(), getAdminCount()]);
      setAdmins(Array.isArray(adminList) ? adminList : []);
      setAdminCount(Number(count) || 0);
    } catch {
      setLoadError("We couldn't load the user list. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const startAdd = () => {
    setEditing(null);
    setForm({ email_id: '', password: '', role: 'Admin' });
    setShowPassword(false);
    setFormError('');
    setOpen(true);
  };

  const startEdit = (u: User) => {
    setEditing(u);
    setForm({
      email_id: u.email_id,
      password: '',
      role: u.role,
    });
    setShowPassword(false);
    setFormError('');
    setOpen(true);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!form.email_id.trim()) {
      setFormError('Email is required.');
      return;
    }
    if (!form.password.trim() && !editing) {
      setFormError('Password is required.');
      return;
    }
    if (!form.role) {
      setFormError('Role is required.');
      return;
    }

    const duplicate = admins.find(
      (a) => a.email_id.toLowerCase() === form.email_id.toLowerCase() && a.user_id !== editing?.user_id,
    );
    if (duplicate) {
      setFormError('An admin with this email already exists.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await updateAdmin(editing.user_id, {
          email_id: form.email_id,
          password: form.password || undefined,
          role: form.role,
          created_by: user?.email_id || 'admin',
        });
        toast('Access updated.', 'success');
      } else {
        await createAdmin({
          email_id: form.email_id,
          password: form.password,
          role: form.role,
          created_by: user?.email_id || 'admin',
        });
        toast('Access granted.', 'success');
      }
      setOpen(false);
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.error || err?.message || 'Operation failed.';
      setFormError(msg);
      toast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (value?: string) => {
    const date = value ? new Date(value) : null;
    return date && !Number.isNaN(date.getTime())
      ? date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      : '—';
  };

  const volunteerCount = admins.filter((a) => a.role === 'Volunteer').length;

  const rows = admins.map((a) => [
    <CellMain
      avatar={<Avatar name={a.email_id} size="sm" />}
      title={a.email_id}
      sub={a.email_id === user?.email_id ? 'You' : undefined}
    />,
    <Tag tone={a.role === 'Admin' ? 'green' : 'blue'}>{a.role}</Tag>,
    formatDate(a.created_at),
    <div className="ui-rowActions">
      <IconButton label={`Edit ${a.email_id}`} onClick={() => startEdit(a)}>
        <FiEdit2 />
      </IconButton>
      <IconButton label={`Revoke access for ${a.email_id}`} tone="danger" onClick={() => setRevoke(a)}>
        <FiTrash2 />
      </IconButton>
    </div>,
  ]);

  return (
    <Page>
      <PageHeader
        title="Admin access"
        subtitle="Who can sign in to SaHo, and what they can do."
        actions={
          <Button onClick={startAdd}>
            <FiPlus /> Add user
          </Button>
        }
      />

      <StatGrid label="Access summary" compact>
        <StatCard
          icon={<FiUsers />}
          label="Total users"
          loading={loading}
          unavailable={Boolean(loadError)}
          value={adminCount}
          note="With access to SaHo"
        />
        <StatCard
          icon={<FiShield />}
          label="Admins"
          loading={loading}
          unavailable={Boolean(loadError)}
          value={admins.length - volunteerCount}
          note="Full access"
        />
        <StatCard
          icon={<FiUser />}
          tone="earth"
          label="Volunteers"
          loading={loading}
          unavailable={Boolean(loadError)}
          value={volunteerCount}
          note="Limited access"
        />
      </StatGrid>

      {loadError ? (
        <Alert
          action={
            <Button size="sm" variant="secondary" onClick={load}>
              <FiRefreshCw /> Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      ) : null}

      <section className="ui-card">
        <RecordsHeader title="Users" count={loadError ? undefined : admins.length} />
        <DataTable
          columns={[
            { key: 'e', label: 'User' },
            { key: 'r', label: 'Role' },
            { key: 'a', label: 'Added on' },
            { key: 'x', label: <span className="ui-srOnly">Actions</span>, align: 'right' },
          ]}
          rows={rows}
          loading={loading}
          emptyText={loadError ? "The user list couldn't be loaded." : 'No users yet.'}
          emptyAction={
            loadError ? null : (
              <Button size="sm" onClick={startAdd}>
                <FiPlus /> Add user
              </Button>
            )
          }
        />
      </section>

      <Modal
        open={open}
        onClose={() => !saving && setOpen(false)}
        title={editing ? 'Edit user' : 'Add user'}
        width={520}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="admin-form" loading={saving}>
              {editing ? 'Save changes' : 'Grant access'}
            </Button>
          </>
        }
      >
        <form id="admin-form" className="ui-formStack" onSubmit={submit} noValidate>
          {formError ? <Alert>{formError}</Alert> : null}
          <FormField inputId="admin-email" label="Email *">
            <input
              id="admin-email"
              className="ui-input"
              type="email"
              autoComplete="off"
              value={form.email_id}
              onChange={(e) => setForm({ ...form, email_id: e.target.value })}
              placeholder="name@example.com"
            />
          </FormField>
          <FormField inputId="admin-password" label={editing ? 'New password' : 'Password *'}>
            <div className="ui-inputGroup">
              <input
                id="admin-password"
                className="ui-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder={editing ? 'Unchanged' : 'Create a password'}
              />
              <button
                type="button"
                className="ui-inputAddon"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
          </FormField>
          <FormField inputId="admin-role" label="Role *">
            <SelectMenu
              inputId="admin-role"
              value={form.role}
              options={toSelectOptions(['Admin', 'Volunteer'])}
              onChange={(v) => setForm({ ...form, role: v as User['role'] })}
              placeholder="Select role"
            />
          </FormField>
        </form>
      </Modal>
      <ConfirmModal
        open={!!revoke}
        onClose={() => setRevoke(null)}
        onConfirm={async () => {
          if (revoke) {
            await deactivateAdmin(revoke.user_id);
            toast('Access revoked.', 'success');
            setRevoke(null);
            load();
          }
        }}
        title="Revoke access?"
        message={`${revoke?.email_id} will no longer be able to sign in to SaHo.`}
        confirmLabel="Revoke access"
      />
    </Page>
  );
}
