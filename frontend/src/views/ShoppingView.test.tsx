import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { need, pattern, thread } from '../test/fixtures';
import { renderWithLibrary } from '../test/render';

const shop = () => screen.getByRole('region', { name: 'Shopping list' });
const docs = () => [
  pattern({ name: 'Santa', status: 'In progress', threads: [need('DMC', '310', 3, 'Black'), need('Appleton', '991')] }),
  pattern({ name: 'Elf', status: 'Not started', threads: [need('DMC', '310', 1)] }),
  pattern({ name: 'Dream', status: 'Wishlist', threads: [need('Bravo!', '7')] }),
  thread('DMC', '310', 2, { id: 't1' }),
];

describe('Shopping list view', () => {
  beforeEach(() => {
    location.hash = '#shopping';
  });

  it('shows what to buy for active patterns, grouped by brand', () => {
    renderWithLibrary(<App />, { docs: docs() });
    expect(within(shop()).getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Appleton', 'DMC']);
    expect(within(shop()).getByText('Buy 2 · need 4, have 2 · for Santa, Elf')).toBeInTheDocument();
  });

  it('adds wishlist patterns when asked', async () => {
    const { user } = renderWithLibrary(<App />, { docs: docs() });
    expect(within(shop()).queryByRole('heading', { name: 'Bravo!' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Include wishlist patterns' }));
    expect(within(shop()).getByRole('heading', { name: 'Bravo!' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Shopping list/ })).toHaveTextContent('Shopping list3');
  });

  it('"Bought it" adds to the stash and drops the line', async () => {
    const { user, docs: stored } = renderWithLibrary(<App />, { docs: docs() });
    const row = within(shop()).getByText('310').closest('.row') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Bought it' }));
    expect(screen.getByText('DMC 310 added to stash')).toBeInTheDocument();
    expect(within(shop()).queryByRole('heading', { name: 'DMC' })).not.toBeInTheDocument();
    await waitFor(() => expect(stored.get('t1')).toMatchObject({ qty: 4 }));

    const appleton = within(shop()).getByText('991').closest('.row') as HTMLElement;
    await user.click(within(appleton).getByRole('button', { name: 'Bought it' }));
    expect(screen.getByRole('heading', { name: 'Nothing to buy' })).toBeInTheDocument();
    expect(screen.getByText('Your stash covers every active pattern.')).toBeInTheDocument();
    expect([...stored.values()].find((d) => d.kind === 'thread' && d.brand === 'Appleton')).toMatchObject({ qty: 1 });
  });

  it('copies the list as text', async () => {
    const { user } = renderWithLibrary(<App />, { docs: docs() });
    await user.click(screen.getByRole('button', { name: 'Copy list' }));
    expect(screen.getByText('Shopping list copied')).toBeInTheDocument();
    expect(await navigator.clipboard.readText()).toBe('Appleton 991 — buy 1\nDMC 310 (Black) — buy 2');
  });

  it('says there is nothing to copy for an empty list', async () => {
    const { user } = renderWithLibrary(<App />);
    expect(screen.getByText('Add patterns with their thread lists and anything you’re missing shows up here.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Copy list' }));
    expect(screen.getByText('Nothing to buy', { selector: '.toast' })).toBeInTheDocument();
  });
});
