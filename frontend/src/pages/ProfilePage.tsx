import React, { useEffect, useState } from 'react';
import { Shield, Download, LogOut } from 'lucide-react';
import { authApi, profileApi } from '../api/endpoints';
import { extractApiErrorMessage } from '../api/client';
import { AuditLog, ExperienceLevel, LevelProgress } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Card, Skeleton } from '../components/ui/Primitives';
import { Button } from '../components/ui/Button';
import { Input, Select, Textarea } from '../components/ui/FormFields';

export function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const { notify } = useToast();

  const [loading, setLoading] = useState(true);
  const [levelProgress, setLevelProgress] = useState<LevelProgress | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('intermediate');
  const [stackRaw, setStackRaw] = useState('');
  const [dailyHourGoal, setDailyHourGoal] = useState('2');
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await profileApi.getProfile();
        if (!active) return;
        setUser(res.user);
        setLevelProgress(res.levelProgress);
        setAuditLogs(res.recentAuditLogs);
        setName(res.user.name);
        setBio(res.user.bio);
        setGithubUrl(res.user.githubUrl ?? '');
        setLinkedinUrl(res.user.linkedinUrl ?? '');
        setExperienceLevel(res.user.experienceLevel);
        setStackRaw(res.user.favoriteStack.join(', '));
        setDailyHourGoal(String(res.user.dailyHourGoal));
      } catch (err) {
        if (active) notify(extractApiErrorMessage(err, 'Failed to load profile'), 'error');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [setUser, notify]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = await profileApi.updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        githubUrl: githubUrl.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
        experienceLevel,
        favoriteStack: stackRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        dailyHourGoal: Number(dailyHourGoal),
      });
      setUser(updated);
      notify('Profile updated!', 'success');
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to update profile'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPassword(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      notify('Password updated. Please sign in again.', 'success');
      await logout();
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to change password'), 'error');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleLogoutAll = async () => {
    try {
      await authApi.logoutAll();
      notify('All active sessions revoked.', 'info');
      await logout();
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Failed to revoke sessions'), 'error');
    }
  };

  const handleExport = async (format: 'json' | 'csv') => {
    try {
      const blob = await profileApi.downloadExport(format);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `devforge-export.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify(`Downloaded ${format.toUpperCase()} export`, 'success');
    } catch (err) {
      notify(extractApiErrorMessage(err, 'Export failed'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Developer Profile & Security
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {user?.email} • Level {levelProgress?.level ?? user?.level} ({user?.totalXp} XP)
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
            Profile Settings
          </h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Select
                label="Experience Level"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="senior">Senior</option>
              </Select>
            </div>

            <Textarea
              label="Bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Summarize your engineering focus..."
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="GitHub URL"
                placeholder="https://github.com/username"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
              />
              <Input
                label="LinkedIn URL"
                placeholder="https://linkedin.com/in/username"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Favorite Stack (comma-separated)"
                value={stackRaw}
                onChange={(e) => setStackRaw(e.target.value)}
              />
              <Input
                label="Daily Coding Goal (hours)"
                type="number"
                step="0.5"
                min="0.5"
                max="16"
                value={dailyHourGoal}
                onChange={(e) => setDailyHourGoal(e.target.value)}
              />
            </div>

            <div className="flex justify-end">
              <Button type="submit" loading={savingProfile}>
                Save Profile
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-brand-500" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Password & Sessions
              </h2>
            </div>

            <form onSubmit={handleChangePassword} className="space-y-3">
              <Input
                label="Current Password"
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <Input
                label="New Password"
                type="password"
                placeholder="Min 8 chars with letters & digits"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
              />
              <Button type="submit" variant="secondary" className="w-full" loading={changingPassword}>
                Update Password
              </Button>
            </form>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <Button variant="danger" size="sm" className="w-full" onClick={handleLogoutAll}>
                <LogOut className="w-3.5 h-3.5" />
                Revoke All Active Sessions
              </Button>
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Data Portability
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Download your full learning history, goals, and XP ledger at any time.
            </p>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => handleExport('json')}>
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </Button>
              <Button size="sm" variant="secondary" onClick={() => handleExport('csv')}>
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Security Audit Log */}
      <Card className="p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Recent Account & Security Audit Trail
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase">
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Resource</th>
                <th className="py-2.5 pr-4">IP Address</th>
                <th className="py-2.5">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 pr-4">
                    <Badge tone={log.action.includes('failed') || log.action.includes('reuse') ? 'danger' : 'neutral'}>
                      {log.action}
                    </Badge>
                  </td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                    {log.resourceType}
                  </td>
                  <td className="py-2.5 pr-4 font-mono text-slate-500">
                    {log.ipAddress ?? '—'}
                  </td>
                  <td className="py-2.5 text-slate-500">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
