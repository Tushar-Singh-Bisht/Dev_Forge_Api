import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Terminal } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiErrorMessage } from '../api/client';
import { ExperienceLevel } from '../types/api';
import { Button } from '../components/ui/Button';
import { Input, Select } from '../components/ui/FormFields';
import { Card } from '../components/ui/Primitives';

export function RegisterPage() {
  const { register } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>('intermediate');
  const [stackRaw, setStackRaw] = useState('TypeScript, Node.js, React');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const favoriteStack = stackRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      await register({ name, email, password, experienceLevel, favoriteStack });
      notify('Account created! Welcome to DevForge.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to create account'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-white">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600">
              <Terminal className="w-5 h-5" />
            </div>
            <span className="text-xl font-bold">DevForge</span>
          </Link>
          <h1 className="text-2xl font-bold text-white">Create your developer account</h1>
          <p className="text-sm text-slate-400">Start building streaks, XP, and structured logs.</p>
        </div>

        <Card className="p-6 bg-slate-900/80 border-slate-800">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-400"
              >
                {error}
              </div>
            )}

            <Input
              label="Full Name"
              placeholder="Alex Rivera"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              minLength={2}
            />

            <Input
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="alex@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 chars, include letters & digits"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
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

            <Input
              label="Favorite Tech Stack (comma-separated)"
              value={stackRaw}
              onChange={(e) => setStackRaw(e.target.value)}
            />

            <Button type="submit" className="w-full" loading={loading}>
              Create Account
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-400">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand-400 hover:text-brand-300">
              Sign in
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
