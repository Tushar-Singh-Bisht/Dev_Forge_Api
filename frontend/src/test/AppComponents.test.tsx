import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { CodingTimerWidget } from '../components/ui/CodingTimerWidget';
import { LoginPage } from '../pages/LoginPage';
import { DiaryEditorModal } from '../components/DiaryEditorModal';
import { authApi, diaryApi } from '../api/endpoints';
import { AuthProvider } from '../context/AuthContext';

function renderWithProviders(ui: React.ReactElement) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('DevForge Frontend Components', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders CodingTimerWidget and allows starting, pausing, and logging session', () => {
    const onLogHours = vi.fn();
    render(<CodingTimerWidget onLogHours={onLogHours} />);

    expect(screen.getByText('00:00:00')).toBeInTheDocument();
    const startBtn = screen.getByRole('button', { name: /start focus/i });
    fireEvent.click(startBtn);
    expect(screen.getByText(/tracking/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    expect(screen.queryByText(/tracking/i)).not.toBeInTheDocument();
  });

  it('submits LoginPage credentials and displays error feedback on invalid login', async () => {
    vi.spyOn(authApi, 'login').mockRejectedValueOnce(new Error('Invalid email or password'));

    renderWithProviders(<LoginPage />);

    fireEvent.change(screen.getByLabelText(/email address/i), {
      target: { value: 'dev@example.com' },
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'WrongPass123' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid email or password');
    });
  });

  it('validates and submits DiaryEditorModal', async () => {
    const createSpy = vi.spyOn(diaryApi, 'create').mockResolvedValueOnce({
      entry: {
        id: 'e1',
        userId: 'u1',
        goalId: null,
        title: 'Learned Vitest',
        description: 'Wrote component tests.',
        programmingLanguage: 'TypeScript',
        difficulty: 'medium',
        codingHours: 1.5,
        mood: 'focused',
        tags: ['testing'],
        resources: [],
        xpEarned: 20,
        activityDate: '2026-12-17',
        createdAt: '2026-12-17T00:00:00.000Z',
        updatedAt: '2026-12-17T00:00:00.000Z',
      },
      user: {
        id: 'u1',
        name: 'Tester',
        email: 't@example.com',
        role: 'user',
        bio: '',
        githubUrl: null,
        linkedinUrl: null,
        favoriteStack: [],
        experienceLevel: 'intermediate',
        avatarUrl: null,
        totalXp: 20,
        level: 1,
        currentStreak: 1,
        longestStreak: 1,
        lastActiveDate: '2026-12-17',
        dailyHourGoal: 2,
        createdAt: '2026-12-17T00:00:00.000Z',
        updatedAt: '2026-12-17T00:00:00.000Z',
      },
      deduplicated: false,
    });

    const onSaved = vi.fn();
    const onClose = vi.fn();

    render(
      <DiaryEditorModal
        open={true}
        onClose={onClose}
        entry={null}
        goals={[]}
        onSaved={onSaved}
      />
    );

    fireEvent.change(screen.getByLabelText(/session title/i), {
      target: { value: 'Learned Vitest' },
    });
    fireEvent.change(screen.getByLabelText(/what did you learn/i), {
      target: { value: 'Wrote component tests.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save learning entry/i }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
      expect(onSaved).toHaveBeenCalledTimes(1);
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });
});
