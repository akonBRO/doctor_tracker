'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Clipboard, Mail, UserPlus } from 'lucide-react';
import {
  inviteAdminSchema,
  type AdminManagement,
  type IssuedAdminInvitation,
} from '@doctor-tracker/shared';
import { api } from '../../lib/api';
import { useDoctorQuery } from '../doctors/use-doctor-query';
import './admin-management.css';

type PendingAction = { id: string; operation: 'disable' | 'enable' | 'revoke'; email: string };

export function AdminManagementPage() {
  const roster = useDoctorQuery<AdminManagement>('/admin', 0, 0, true);
  const inFlight = useRef(false);
  const inviteInput = useRef<HTMLInputElement>(null);
  const confirmation = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [issued, setIssued] = useState<IssuedAdminInvitation>();
  const [pending, setPending] = useState<PendingAction>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (pending && !confirmation.current?.open) confirmation.current?.showModal();
  }, [pending]);

  function requestChange(action: PendingAction) {
    setError('');
    setPending(action);
  }

  async function update(action: () => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await api.get('/auth/me');
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The change could not be confirmed.');
    } finally {
      roster.retry();
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const parsed = inviteAdminSchema.safeParse({ email: new FormData(form).get('email') });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid email address.');
      inviteInput.current?.focus();
      return;
    }
    await update(async () => {
      const result = await api.post<IssuedAdminInvitation>('/admin/invitations', parsed.data);
      setIssued(result);
      form.reset();
      setNotice('Invitation created.');
    });
  }

  function confirmChange() {
    if (!pending) return;
    void update(async () => {
      if (pending.operation === 'revoke') {
        await api.delete(`/admin/invitations/${pending.id}`);
        if (issued?.invitation.id === pending.id) setIssued(undefined);
        setNotice('Invitation revoked.');
      } else {
        const disabled = pending.operation === 'disable';
        await api.patch(`/admin/${pending.id}`, { disabled });
        setNotice(disabled ? 'Account disabled and signed out.' : 'Account enabled.');
      }
      confirmation.current?.close();
    });
  }

  async function copyInvitation(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setError('');
      setNotice('Invitation link copied.');
    } catch {
      setError('Copy the link directly from the invitation field.');
    }
  }

  return (
    <div className="admin-management">
      <header>
        <h1>Administrators</h1>
        <p className="muted">Manage invitations and workspace access.</p>
      </header>
      {roster.error ? (
        <section className="admin-management-card" role="alert">
          <p>{roster.error.message}</p>
          {roster.error.status === 403 ? (
            <Link href="/dashboard" className="quiet-link">
              Back to dashboard
            </Link>
          ) : (
            <button type="button" className="secondary-button" onClick={roster.retry}>
              Try again
            </button>
          )}
        </section>
      ) : !roster.data ? (
        <p className="muted" role="status">
          Loading administrators…
        </p>
      ) : (
        <>
          {error && !pending && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="admin-management-notice" role="status">
              {notice}
            </p>
          )}
          <section className="admin-management-card" aria-labelledby="invite-heading">
            <h2 id="invite-heading">Invite an administrator</h2>
            <form className="admin-invite-form" onSubmit={invite}>
              <div className="field">
                <label htmlFor="invite-email">Email address</label>
                <input
                  ref={inviteInput}
                  id="invite-email"
                  name="email"
                  type="email"
                  autoComplete="off"
                  required
                  maxLength={254}
                  disabled={busy}
                />
              </div>
              <button className="button" type="submit" disabled={busy}>
                <UserPlus size={18} /> Create invitation
              </button>
            </form>
            {issued && (
              <div className="admin-issued-invitation">
                <p>
                  Share this one-time link with <strong>{issued.invitation.email}</strong>. It
                  expires in 24 hours.
                </p>
                <div className="field">
                  <label htmlFor="issued-invitation">Invitation link</label>
                  <input
                    id="issued-invitation"
                    readOnly
                    value={issued.url}
                    onFocus={(event) => event.currentTarget.select()}
                  />
                </div>
                <div className="admin-management-actions">
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => void copyInvitation(issued.url)}
                  >
                    <Clipboard size={16} /> Copy link
                  </button>
                  <a
                    className="secondary-button"
                    href={`mailto:${encodeURIComponent(issued.invitation.email)}?subject=${encodeURIComponent('Your Doctor Tracker invitation')}&body=${encodeURIComponent(`Use this link to create your Doctor Tracker administrator account. It expires in 24 hours.\n\n${issued.url}`)}`}
                  >
                    <Mail size={16} /> Open email draft
                  </a>
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => setIssued(undefined)}
                  >
                    Hide link
                  </button>
                </div>
              </div>
            )}
          </section>
          {pending && (
            <dialog
              ref={confirmation}
              className="admin-management-dialog"
              aria-labelledby="admin-confirm-title"
              onClose={() => setPending(undefined)}
              onCancel={(event) => {
                if (busy) event.preventDefault();
              }}
            >
              <h2 id="admin-confirm-title">
                {pending.operation === 'revoke'
                  ? 'Revoke the invitation for'
                  : pending.operation === 'disable'
                    ? 'Disable access for'
                    : 'Enable access for'}{' '}
                <strong>{pending.email}</strong>?
              </h2>
              {pending.operation === 'disable' && (
                <p className="muted">This signs the administrator out of all devices.</p>
              )}
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <div className="admin-management-actions">
                <button type="button" className="button" disabled={busy} onClick={confirmChange}>
                  Confirm
                </button>
                <button
                  type="button"
                  className="secondary-button"
                  disabled={busy}
                  onClick={() => confirmation.current?.close()}
                >
                  Cancel
                </button>
              </div>
            </dialog>
          )}
          <section className="admin-management-card" aria-labelledby="accounts-heading">
            <h2 id="accounts-heading">Accounts</h2>
            <ul className="admin-management-list">
              {roster.data.admins.map((admin) => (
                <li key={admin.id}>
                  <div>
                    <strong>{admin.name}</strong>
                    <p className="muted">{admin.email}</p>
                  </div>
                  <div>
                    <p>{admin.role === 'super_admin' ? 'Super administrator' : 'Administrator'}</p>
                    <span className="muted">
                      {admin.disabled
                        ? 'Disabled'
                        : admin.mfaEnabled
                          ? 'Active'
                          : 'Awaiting MFA setup'}
                    </span>
                  </div>
                  {admin.role === 'admin' && (
                    <button
                      type="button"
                      className="secondary-button"
                      disabled={busy}
                      aria-label={`${admin.disabled ? 'Enable' : 'Disable'} access for ${admin.email}`}
                      onClick={() =>
                        requestChange({
                          id: admin.id,
                          email: admin.email,
                          operation: admin.disabled ? 'enable' : 'disable',
                        })
                      }
                    >
                      {admin.disabled ? 'Enable' : 'Disable'} access
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className="admin-management-card" aria-labelledby="invitations-heading">
            <h2 id="invitations-heading">Recent invitations</h2>
            {roster.data.invitations.length === 0 ? (
              <p className="muted">No recent invitations.</p>
            ) : (
              <ul className="admin-management-list">
                {roster.data.invitations.map((invitation) => (
                  <li key={invitation.id}>
                    <strong>{invitation.email}</strong>
                    <div>
                      <p>
                        {invitation.status === 'accepted'
                          ? 'Accepted'
                          : invitation.status === 'revoked'
                            ? 'Revoked'
                            : 'Pending'}
                      </p>
                      {invitation.status === 'pending' && (
                        <p className="muted">
                          Expires{' '}
                          <time dateTime={invitation.expiresAt}>
                            {new Date(invitation.expiresAt).toLocaleString()}
                          </time>
                        </p>
                      )}
                    </div>
                    {invitation.status === 'pending' && (
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={busy}
                        aria-label={`Revoke invitation for ${invitation.email}`}
                        onClick={() =>
                          requestChange({
                            id: invitation.id,
                            email: invitation.email,
                            operation: 'revoke',
                          })
                        }
                      >
                        Revoke invitation
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
