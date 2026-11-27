import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { need, pattern, thread } from '../test/fixtures';
import { renderWithLibrary } from '../test/render';

const region = (name: string) => screen.getByRole('region', { name });
const cardNames = (el: HTMLElement) => within(el).queryAllByRole('heading', { level: 3 }).map((h) => h.textContent);

const docs = () => [
  pattern({ id: 'ready', name: 'Ready One', threads: [need('DMC', '1')] }),
  pattern({ id: 'wish', name: 'Wish One', status: 'Wishlist', threads: [need('DMC', '1')] }),
  pattern({ id: 'close', name: 'Close One', threads: [need('DMC', '1'), need('DMC', '2', 1, 'Red')] }),
  pattern({ id: 'bare', name: 'Bare One', threads: [] }),
  thread('DMC', '1', 1),
];

describe('Ready to stitch view', () => {
  it('lists ready and almost-ready patterns', async () => {
    location.hash = '#ready';
    const { user } = renderWithLibrary(<App />, { docs: docs() });
    const ready = region('Ready to stitch');
    expect(within(ready).getByRole('heading', { level: 2, name: 'Ready to stitch 2' })).toBeInTheDocument();
    expect(cardNames(ready)).toEqual(['Ready One', 'Wish One', 'Close One']);
    expect(within(ready).getByText(/DMC 2/)).toHaveTextContent('DMC 2 Red — 1');
    expect(within(ready).getByText(/1 pattern has no threads listed yet/)).toBeInTheDocument();

    await user.click(within(ready).getByRole('checkbox', { name: 'Include wishlist' }));
    expect(cardNames(ready)).toEqual(['Ready One', 'Close One']);
    expect(screen.getByRole('link', { name: /^Ready to stitch/ })).toHaveTextContent('Ready to stitch1');
  });

  it('starts stitching a ready pattern, which moves it to WIP', async () => {
    location.hash = '#ready';
    const { user, docs: stored } = renderWithLibrary(<App />, { docs: docs() });
    const tile = within(region('Ready to stitch')).getByRole('heading', { name: 'Ready One' }).closest('.almost') as HTMLElement;
    await user.click(within(tile).getByRole('button', { name: 'Start stitching' }));
    expect(screen.getByText('“Ready One” is on the needle')).toBeInTheDocument();
    expect(within(tile).getByText('Already on the needle')).toBeInTheDocument();
    await waitFor(() => expect(stored.get('ready')).toMatchObject({ status: 'In progress' }));
  });

  it('explains an empty library', () => {
    location.hash = '#ready';
    renderWithLibrary(<App />);
    expect(screen.getByRole('heading', { name: 'No patterns yet' })).toBeInTheDocument();
  });
});

describe('WIP view', () => {
  it('points to Ready to stitch when nothing is in progress', () => {
    location.hash = '#wip';
    renderWithLibrary(<App />);
    expect(screen.getByRole('heading', { name: 'Nothing on the needle' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See what’s ready' })).toHaveAttribute('href', '#ready');
  });

  it('moves a pattern from stitching to finishing to finished', async () => {
    location.hash = '#wip';
    const { user, docs: stored } = renderWithLibrary(<App />, {
      docs: [pattern({ id: 'p1', name: 'Santa', status: 'In progress', notes: 'Make into a pillow', threads: [need('DMC', '9', 2)] })],
    });
    const wip = region('WIP');
    expect(within(wip).getByText(/DMC 9/)).toHaveTextContent('DMC 9 — 2');
    await user.click(within(wip).getByRole('button', { name: 'Done stitching' }));
    expect(screen.getByText('“Santa” is stitched — on to finishing')).toBeInTheDocument();
    expect(within(wip).getByText('Nothing on the needle right now.')).toBeInTheDocument();
    expect(within(wip).getByText('Make into a pillow')).toBeInTheDocument();

    await user.click(within(wip).getByRole('button', { name: 'Mark finished' }));
    expect(screen.getByText('“Santa” marked finished — congrats!')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nothing on the needle' })).toBeInTheDocument();
    await waitFor(() => expect(stored.get('p1')).toMatchObject({ status: 'Finished' }));
  });

  it('searches works in progress', async () => {
    location.hash = '#wip';
    const { user } = renderWithLibrary(<App />, {
      docs: [pattern({ name: 'Santa', status: 'In progress' }), pattern({ name: 'Elf', status: 'Needs finishing' })],
    });
    await user.type(screen.getByRole('searchbox', { name: 'Search projects in progress' }), 'elf');
    expect(cardNames(region('WIP'))).toEqual(['Elf']);
    expect(screen.getByText('No matches.')).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Search projects in progress' }), 'zz');
    expect(screen.getByText('No works in progress match that search.')).toBeInTheDocument();
  });
});
