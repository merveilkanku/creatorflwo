import React, { useState } from 'react';
import { UserRole } from '@creatorflow/shared';

export const TeamClientsPage: React.FC = () => {
  const [members, setMembers] = useState([
    { id: '1', name: 'Alexandre Mercier', email: 'alex@creatorflow.ai', role: 'creator' as UserRole, status: 'Actif' },
    { id: '2', name: 'Sophie Bernard', email: 'sophie.cm@creatorflow.ai', role: 'team_member' as UserRole, status: 'Actif' },
    { id: '3', name: 'Lucas Martin', email: 'lucas.video@creatorflow.ai', role: 'team_member' as UserRole, status: 'Invitation en attente' },
  ]);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('team_member');
  const [showInviteModal, setShowInviteModal] = useState(false);

  const handleSendInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;

    setMembers([
      ...members,
      {
        id: String(Date.now()),
        name: inviteEmail.split('@')[0],
        email: inviteEmail,
        role: inviteRole,
        status: 'Invitation en attente',
      },
    ]);
    setInviteEmail('');
    setShowInviteModal(false);
  };

  const roleLabel = (role: UserRole) => {
    if (role === 'creator') return 'Créateur';
    if (role === 'administrator') return 'Administrateur';
    return 'Membre';
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Équipe & espaces clients
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Contrôle d'accès RBAC, étanchéité multi-tenants et gestion des espaces agence.
          </p>
        </div>

        <button
          onClick={() => setShowInviteModal(true)}
          className="px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm transition-all self-start sm:self-auto shadow-sm"
        >
          Inviter un collaborateur
        </button>
      </div>

      {/* Workspaces */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { name: 'Studio Alexandre', type: 'Espace principal', accounts: 4, members: 3 },
          { name: 'TechCorp SaaS', type: 'Client agence', accounts: 2, members: 2 },
          { name: 'FitLife Brand', type: 'Client agence', accounts: 3, members: 1 },
        ].map((ws, i) => (
          <div key={i} className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2 hover:border-zinc-300 dark:hover:border-zinc-700 transition-all">
            <span className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">{ws.type}</span>
            <h3 className="font-semibold text-zinc-900 dark:text-white">{ws.name}</h3>
            <div className="flex items-center gap-2 text-xs text-zinc-400 pt-1">
              <span>{ws.accounts} comptes</span>
              <span>·</span>
              <span>{ws.members} membres</span>
            </div>
          </div>
        ))}
      </div>

      {/* Members Table */}
      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
            Utilisateurs actifs ({members.length})
          </h3>
          <span className="text-xs text-zinc-400">Isolation stricte des espaces</span>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {members.map((m) => (
            <div key={m.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
              <div>
                <span className="font-semibold text-zinc-900 dark:text-white text-sm">{m.name}</span>
                <span className="text-zinc-400 dark:text-zinc-500 block text-xs mt-0.5">{m.email}</span>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700">
                  {roleLabel(m.role)}
                </span>
                <span className={`text-xs font-semibold ${m.status === 'Actif' ? 'text-zinc-700 dark:text-zinc-300' : 'text-zinc-400'}`}>
                  {m.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-zinc-900 dark:text-white">Inviter un collaborateur</h3>
              <button
                onClick={() => setShowInviteModal(false)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors"
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSendInvite} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Adresse e-mail</label>
                <input
                  type="email"
                  required
                  placeholder="collaborateur@organisation.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">Rôle assigné</label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-900 dark:text-white text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-500 transition-colors"
                >
                  <option value="team_member">Membre (Création & consultation)</option>
                  <option value="creator">Créateur (Droits complets)</option>
                  <option value="administrator">Administrateur de l'espace</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowInviteModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white text-sm transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm shadow-sm transition-colors"
                >
                  Envoyer l'invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
