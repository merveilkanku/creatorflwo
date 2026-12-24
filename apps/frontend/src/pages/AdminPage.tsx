import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/api';

interface AdminServiceItem {
  name: string;
  status: string;
  latency: string;
  ok: boolean;
}

interface AdminMetrics {
  usersCount: number;
  devicesCount: number;
  blockedDevicesCount: number;
  projectsCount: number;
  socialAccountsCount: number;
}

interface ManagedUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  plan: 'free' | 'starter' | 'creator' | 'pro' | 'agency';
  credits: number;
  status: 'active' | 'suspended';
  createdAt: string;
}

interface TrackedDevice {
  id: string;
  label: string;
  os: string;
  browser: string;
  ip: string;
  userEmail: string;
  status: 'active' | 'blocked';
  firstSeen: string;
  lastSeen: string;
  requestCount: number;
}

interface AuditEntry {
  id: string;
  time: string;
  user: string;
  action: string;
  ip: string;
  status: 'SUCCESS' | 'DENIED' | 'WARNING';
  details?: string;
}

const ADMIN_TOKEN_KEY = 'cf_admin_token';

export const AdminPage: React.FC = () => {
  const [adminToken, setAdminToken] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(ADMIN_TOKEN_KEY);
    } catch {
      return null;
    }
  });
  const [adminEmail, setAdminEmail] = useState<string>('');

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'devices' | 'audit'>('overview');
  const [services, setServices] = useState<AdminServiceItem[]>([]);
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [devices, setDevices] = useState<TrackedDevice[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // New user form
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPlan, setNewUserPlan] = useState<ManagedUser['plan']>('free');
  const [newUserCredits, setNewUserCredits] = useState(50);

  const handleLogout = useCallback(() => {
    try {
      sessionStorage.removeItem(ADMIN_TOKEN_KEY);
    } catch {}
    setAdminToken(null);
    setAdminEmail('');
  }, []);

  const adminFetch = useCallback(
    async (path: string, init?: RequestInit) => {
      if (!adminToken) throw new Error('Non authentifié');
      const res = await apiFetch(`/api/admin${path}`, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          'x-admin-token': adminToken,
          ...(init?.headers || {}),
        },
      });
      if (res.status === 401) {
        handleLogout();
        throw new Error('Session administrateur expirée.');
      }
      return res;
    },
    [adminToken, handleLogout]
  );

  const loadAllAdminData = useCallback(async () => {
    if (!adminToken) return;
    setLoadingData(true);
    try {
      const [meRes, ovRes, usrRes, devRes, audRes] = await Promise.all([
        adminFetch('/me'),
        adminFetch('/overview'),
        adminFetch('/users'),
        adminFetch('/devices'),
        adminFetch('/audit'),
      ]);

      const [meJson, ovJson, usrJson, devJson, audJson] = await Promise.all([
        meRes.json(),
        ovRes.json(),
        usrRes.json(),
        devRes.json(),
        audRes.json(),
      ]);

      if (meJson?.admin?.email) setAdminEmail(meJson.admin.email);
      if (ovJson?.data) {
        setServices(ovJson.data.services || []);
        setMetrics(ovJson.data.metrics || null);
      }
      if (Array.isArray(usrJson?.data)) setUsers(usrJson.data);
      if (Array.isArray(devJson?.data)) setDevices(devJson.data);
      if (Array.isArray(audJson?.data)) setAuditLogs(audJson.data);
    } catch {
      // handled in adminFetch
    } finally {
      setLoadingData(false);
    }
  }, [adminToken, adminFetch]);

  useEffect(() => {
    if (adminToken) {
      loadAllAdminData();
    }
  }, [adminToken, loadAllAdminData]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      const res = await apiFetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPassword }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.token) {
        setLoginError(json?.error || 'Identifiants invalides.');
        return;
      }
      try {
        sessionStorage.setItem(ADMIN_TOKEN_KEY, json.token);
      } catch {}
      setAdminToken(json.token);
      setAdminEmail(json.admin?.email || loginEmail.trim());
      setLoginPassword('');
    } catch {
      setLoginError('Impossible de joindre le serveur d’administration.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleUpdateUser = async (id: string, patch: Partial<ManagedUser>) => {
    setActionNotice(null);
    try {
      const res = await adminFetch(`/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setUsers((prev) => prev.map((u) => (u.id === id ? json.data : u)));
        setActionNotice(`Utilisateur ${json.data.email} mis à jour.`);
        loadAllAdminData();
      }
    } catch {}
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionNotice(null);
    try {
      const res = await adminFetch('/users', {
        method: 'POST',
        body: JSON.stringify({
          email: newUserEmail.trim(),
          fullName: newUserName.trim(),
          plan: newUserPlan,
          credits: newUserCredits,
        }),
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setUsers((prev) => [json.data, ...prev]);
        setNewUserEmail('');
        setNewUserName('');
        setShowAddUser(false);
        setActionNotice(`Utilisateur ${json.data.email} créé.`);
        loadAllAdminData();
      }
    } catch {}
  };

  const handleToggleDevice = async (device: TrackedDevice) => {
    setActionNotice(null);
    const nextStatus = device.status === 'blocked' ? 'active' : 'blocked';
    try {
      const res = await adminFetch(`/devices/${encodeURIComponent(device.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (res.ok && json?.data) {
        setDevices((prev) => prev.map((d) => (d.id === device.id ? json.data : d)));
        setActionNotice(
          `Appareil ${device.id} ${nextStatus === 'blocked' ? 'bloqué' : 'débloqué'}.`
        );
        loadAllAdminData();
      }
    } catch {}
  };

  const handleRemoveDevice = async (deviceId: string) => {
    setActionNotice(null);
    try {
      const res = await adminFetch(`/devices/${encodeURIComponent(deviceId)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setDevices((prev) => prev.filter((d) => d.id !== deviceId));
        setActionNotice(`Appareil ${deviceId} supprimé.`);
        loadAllAdminData();
      }
    } catch {}
  };

  // ── Login Gate ────────────────────────────────────────────────────────────
  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto mt-12">
        <div className="p-6 md:p-8 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-sm space-y-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Accès restreint
            </span>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-white mt-1">
              Console d’administration
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Connectez-vous avec votre compte administrateur pour gérer les utilisateurs, appareils et journaux.
            </p>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-900/20 text-xs text-red-700 dark:text-red-300">
              {loginError}
            </div>
          )}

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Email administrateur
              </label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@exemple.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1.5">
                Mot de passe
              </label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white focus:outline-none focus:border-zinc-500"
              />
            </div>

            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {isLoggingIn ? 'Vérification...' : 'Accéder à l’espace admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Services & Vue' },
    { id: 'users', label: `Utilisateurs (${users.length})` },
    { id: 'devices', label: `Appareils (${devices.length})` },
    { id: 'audit', label: `Audit (${auditLogs.length})` },
  ] as const;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Administration & Contrôle
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Connecté en tant que <strong className="text-zinc-800 dark:text-zinc-200">{adminEmail}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/60">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadAllAdminData}
            disabled={loadingData}
            className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            {loadingData ? 'Actualisation...' : 'Actualiser'}
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
          >
            Déconnexion
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 text-xs text-zinc-800 dark:text-zinc-200 flex items-center justify-between">
          <span>{actionNotice}</span>
          <button type="button" onClick={() => setActionNotice(null)} className="font-semibold">
            ✕
          </button>
        </div>
      )}

      {/* ── Tab 1: Overview & Services ────────────────────────────────────── */}
      {activeTab === 'overview' && (
        <div className="space-y-5">
          {metrics && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: 'Utilisateurs', value: metrics.usersCount },
                { label: 'Appareils suivis', value: metrics.devicesCount },
                { label: 'Appareils bloqués', value: metrics.blockedDevicesCount },
                { label: 'Projets enregistrés', value: metrics.projectsCount },
                { label: 'Comptes sociaux', value: metrics.socialAccountsCount },
              ].map((m, i) => (
                <div key={i} className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 block">{m.label}</span>
                  <span className="text-2xl font-bold text-zinc-900 dark:text-white mt-1 block">{m.value}</span>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {services.map((svc, i) => (
              <div key={i} className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-zinc-900 dark:text-white">{svc.name}</span>
                  <span className="text-xs text-zinc-400 font-mono">{svc.latency}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-medium ${svc.ok ? 'text-zinc-700 dark:text-zinc-300' : 'text-red-600 dark:text-red-400'}`}>
                    {svc.status}
                  </span>
                  <span className={`w-2 h-2 rounded-md ${svc.ok ? 'bg-emerald-500' : 'bg-red-500'}`} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Tab 2: Users Management ───────────────────────────────────────── */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-white">
              Gestion des utilisateurs, offres et crédits
            </h2>
            <button
              type="button"
              onClick={() => setShowAddUser(!showAddUser)}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold"
            >
              {showAddUser ? 'Fermer' : '+ Ajouter un utilisateur'}
            </button>
          </div>

          {showAddUser && (
            <form onSubmit={handleCreateUser} className="p-4 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="user@exemple.com"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Nom</label>
                <input
                  type="text"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Nom complet"
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Offre</label>
                <select
                  value={newUserPlan}
                  onChange={(e) => setNewUserPlan(e.target.value as ManagedUser['plan'])}
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                >
                  <option value="free">Free</option>
                  <option value="starter">Starter</option>
                  <option value="creator">Creator</option>
                  <option value="pro">Pro</option>
                  <option value="agency">Agency</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-zinc-600 dark:text-zinc-400 mb-1">Crédits</label>
                <input
                  type="number"
                  min={0}
                  value={newUserCredits}
                  onChange={(e) => setNewUserCredits(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                />
              </div>
              <button
                type="submit"
                className="py-2 px-3 rounded-lg bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-semibold"
              >
                Créer
              </button>
            </form>
          )}

          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800 uppercase tracking-wider">
                  <tr>
                    <th className="p-3 font-semibold">Utilisateur</th>
                    <th className="p-3 font-semibold">Offre</th>
                    <th className="p-3 font-semibold">Crédits</th>
                    <th className="p-3 font-semibold">Statut</th>
                    <th className="p-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="p-3">
                        <p className="font-semibold text-zinc-900 dark:text-white">{u.fullName}</p>
                        <p className="text-[11px] text-zinc-500">{u.email}</p>
                      </td>
                      <td className="p-3">
                        <select
                          value={u.plan}
                          onChange={(e) => handleUpdateUser(u.id, { plan: e.target.value as ManagedUser['plan'] })}
                          className="px-2 py-1 rounded-lg bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-xs text-zinc-900 dark:text-white"
                        >
                          <option value="free">Free</option>
                          <option value="starter">Starter</option>
                          <option value="creator">Creator</option>
                          <option value="pro">Pro</option>
                          <option value="agency">Agency</option>
                        </select>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-zinc-900 dark:text-white">{u.credits}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateUser(u.id, { credits: u.credits + 100 })}
                            className="px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 text-[10px] font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            +100
                          </button>
                        </div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            u.status === 'active'
                              ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                              : 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                          }`}
                        >
                          {u.status === 'active' ? 'Actif' : 'Suspendu'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateUser(u.id, {
                              status: u.status === 'active' ? 'suspended' : 'active',
                            })
                          }
                          className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          {u.status === 'active' ? 'Suspendre' : 'Réactiver'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Tab 3: Devices Management ─────────────────────────────────────── */}
      {activeTab === 'devices' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                Appareils & sessions connectés
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                Bloquer un appareil coupe immédiatement son accès aux APIs de l’application.
              </p>
            </div>
            <span className="text-xs text-zinc-400">{devices.length} appareil(s)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800 uppercase tracking-wider">
                <tr>
                  <th className="p-3 font-semibold">Appareil</th>
                  <th className="p-3 font-semibold">Utilisateur</th>
                  <th className="p-3 font-semibold">IP</th>
                  <th className="p-3 font-semibold">Requêtes</th>
                  <th className="p-3 font-semibold">Statut</th>
                  <th className="p-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {devices.map((dev) => (
                  <tr key={dev.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                    <td className="p-3">
                      <p className="font-semibold text-zinc-900 dark:text-white">{dev.label}</p>
                      <p className="text-[10px] font-mono text-zinc-400">{dev.id}</p>
                    </td>
                    <td className="p-3 text-zinc-700 dark:text-zinc-300">{dev.userEmail}</td>
                    <td className="p-3 font-mono text-zinc-500">{dev.ip}</td>
                    <td className="p-3 text-zinc-600 dark:text-zinc-300">{dev.requestCount}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          dev.status === 'active'
                            ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                            : 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                        }`}
                      >
                        {dev.status === 'active' ? 'Autorisé' : 'Bloqué'}
                      </span>
                    </td>
                    <td className="p-3 text-right space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleDevice(dev)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                          dev.status === 'active'
                            ? 'border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                            : 'border-zinc-300 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
                        }`}
                      >
                        {dev.status === 'active' ? 'Bloquer' : 'Débloquer'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveDevice(dev.id)}
                        className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-500 hover:text-red-600"
                      >
                        Retirer
                      </button>
                    </td>
                  </tr>
                ))}
                {devices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-zinc-400">
                      Aucun appareil enregistré pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab 4: Audit Logs ─────────────────────────────────────────────── */}
      {activeTab === 'audit' && (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Journal d'audit sécurité</h3>
            <span className="text-xs text-zinc-400">Événements temps réel (UTC)</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-800/60 text-zinc-500 dark:text-zinc-400 border-b border-zinc-200 dark:border-zinc-800 uppercase tracking-wider">
                <tr>
                  <th className="p-3 font-semibold">Horodatage</th>
                  <th className="p-3 font-semibold">Utilisateur</th>
                  <th className="p-3 font-semibold">Action</th>
                  <th className="p-3 font-semibold">Détails</th>
                  <th className="p-3 font-semibold">IP</th>
                  <th className="p-3 font-semibold">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 transition-colors">
                    <td className="p-3 text-zinc-500 dark:text-zinc-400 font-mono">{log.time}</td>
                    <td className="p-3 text-zinc-900 dark:text-white font-medium">{log.user}</td>
                    <td className="p-3 font-mono text-xs text-zinc-700 dark:text-zinc-300">{log.action}</td>
                    <td className="p-3 text-zinc-500 dark:text-zinc-400">{log.details || '—'}</td>
                    <td className="p-3 text-zinc-500 dark:text-zinc-400 font-mono">{log.ip}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-md font-medium text-[11px] ${
                          log.status === 'SUCCESS'
                            ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                            : log.status === 'WARNING'
                              ? 'bg-zinc-100 dark:bg-zinc-800/80 text-amber-700 dark:text-amber-400'
                              : 'bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                  </tr>
                ))}
                {auditLogs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-zinc-400">
                      Aucun événement enregistré pour le moment.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
