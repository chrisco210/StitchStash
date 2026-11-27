import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { offlineBackend } from './lib/backend';
import { NOTES } from './lib/library';
import { need, pattern, thread } from './test/fixtures';
import { renderWithLibrary } from './test/render';

describe('App shell', () => {
  it('warns that nothing is saved without a backend', () => {
    renderWithLibrary(<App />, { backend: offlineBackend() });
    expect(screen.getByText(NOTES.signIn)).toBeInTheDocument();
  });

  it('says uploads are unavailable when the backend has no file storage', () => {
    renderWithLibrary(<App />, { assets: false });
    expect(screen.getByText(NOTES.noUploads)).toBeInTheDocument();
  });

  it('shows library totals and tab counts in the header', () => {
    renderWithLibrary(<App />, {
      docs: [
        pattern({ status: 'In progress', threads: [need('DMC', '310', 3)] }),
        pattern({ status: 'Finished' }),
        thread('DMC', '310', 1),
        thread('DMC', '321', 4),
      ],
    });
    const stat = (label: string) => screen.getByText(label).previousSibling;
    expect(stat('patterns')).toHaveTextContent('2');
    expect(stat('threads on hand')).toHaveTextContent('5');
    expect(stat('to buy')).toHaveTextContent('2');
    const nav = screen.getByRole('navigation', { name: 'Sections' });
    expect(within(nav).getByRole('link', { name: /^WIP/ })).toHaveTextContent('WIP1');
    expect(within(nav).getByRole('link', { name: /^Thread stash/ })).toHaveTextContent('Thread stash2');
  });

  it('switches tabs from the URL hash', async () => {
    location.hash = '#stash';
    const { user } = renderWithLibrary(<App />);
    expect(screen.getByRole('region', { name: 'Thread stash' })).toBeVisible();
    expect(screen.queryByRole('region', { name: 'Patterns' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /^Shopping list/ }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Shopping list' })).toBeInTheDocument());
    expect(screen.getByRole('link', { name: /^Shopping list/ })).toHaveAttribute('aria-current', 'true');
  });

  it('falls back to Patterns for an unknown hash', () => {
    location.hash = '#nope';
    renderWithLibrary(<App />);
    expect(screen.getByRole('region', { name: 'Patterns' })).toBeInTheDocument();
  });
});
