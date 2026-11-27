import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from '../App';
import { fid } from '../lib/domain';
import { folder, need, pattern, thread } from '../test/fixtures';
import { renderWithLibrary } from '../test/render';

const library = () => [
  pattern({ id: 'p1', name: 'Santa', designer: 'Kirk & Bradley', status: 'In progress', threads: [need('DMC', '310')] }),
  pattern({ id: 'p2', name: 'Reindeer', designer: 'kirk & bradley', status: 'Wishlist' }),
  pattern({ id: 'p3', name: 'Tulips', designer: 'Melissa Shirley', status: 'Finished' }),
  pattern({ id: 'p4', name: 'Mystery', designer: '' }),
  thread('DMC', '310', 1),
];

const patternsTab = () => screen.getByRole('region', { name: 'Patterns' });

describe('Patterns view', () => {
  it('shows an empty library with an add button', async () => {
    const { user } = renderWithLibrary(<App />);
    expect(screen.getByRole('heading', { name: 'Your pattern library is empty' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[1]);
    expect(screen.getByRole('dialog', { name: 'New pattern' })).toBeInTheDocument();
  });

  it('groups patterns into designer folders, with "No designer" last', () => {
    renderWithLibrary(<App />, { docs: library() });
    const titles = within(patternsTab()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(titles).toEqual(['Kirk & Bradley', 'Melissa Shirley', 'No designer']);
    expect(screen.getByText('2 patterns · 1 in progress')).toBeInTheDocument();
  });

  it('opens a folder, adds to it with the designer filled in, and goes back', async () => {
    const { user } = renderWithLibrary(<App />, { docs: library() });
    await user.click(screen.getByRole('button', { name: /^Kirk & Bradley 2 patterns/ }));
    expect(screen.getByRole('heading', { level: 2, name: 'Kirk & Bradley' })).toBeInTheDocument();
    const cards = within(patternsTab()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(cards).toEqual(['Santa', 'Reindeer']);

    await user.click(screen.getByRole('button', { name: '+ Add to this folder' }));
    expect(screen.getByLabelText('Designer')).toHaveValue('Kirk & Bradley');
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    await user.click(screen.getByRole('button', { name: '← All designers' }));
    expect(screen.getByRole('button', { name: /^Melissa Shirley/ })).toBeInTheDocument();
  });

  it('lists every pattern in "All patterns" mode and remembers the choice', async () => {
    const { user, unmount } = renderWithLibrary(<App />, { docs: library() });
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    const names = within(patternsTab()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual(['Santa', 'Mystery', 'Reindeer', 'Tulips']);
    expect(localStorage.getItem('pmode')).toBe('all');
    unmount();
    renderWithLibrary(<App />, { docs: library() });
    expect(screen.getByRole('button', { name: 'All patterns' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('searches across designers and thread numbers', async () => {
    const { user } = renderWithLibrary(<App />, { docs: library() });
    await user.type(screen.getByRole('searchbox', { name: 'Search patterns' }), 'dmc 310');
    expect(screen.getByText('Matches across all designers')).toBeInTheDocument();
    expect(within(patternsTab()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Santa']);
    await user.clear(screen.getByRole('searchbox', { name: 'Search patterns' }));
    await user.type(screen.getByRole('searchbox', { name: 'Search patterns' }), 'zzz');
    expect(screen.getByText('No patterns match that search.')).toBeInTheDocument();
  });

  it('filters folders by status', async () => {
    const { user } = renderWithLibrary(<App />, { docs: library() });
    await user.selectOptions(screen.getByRole('combobox', { name: 'Filter by status' }), 'Finished');
    expect(within(patternsTab()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Melissa Shirley']);
    expect(screen.getByText('1 of 1 pattern')).toBeInTheDocument();
  });

  it('renames a folder by updating each pattern and moving its image', async () => {
    const meta = folder({ id: fid('kirk & bradley'), key: 'kirk & bradley', coverId: 'logo', fit: 'contain', bg: '#ffffff' });
    const { user, docs } = renderWithLibrary(<App />, { docs: [...library(), meta] });
    await user.click(screen.getByRole('button', { name: /^Kirk & Bradley 2 patterns/ }));
    await user.click(screen.getByRole('button', { name: 'Rename folder' }));
    const input = screen.getByLabelText('Designer name');
    await user.clear(input);
    await user.type(input, 'Kirk and Bradley');
    await user.click(screen.getByRole('button', { name: 'Rename' }));

    expect(screen.getByRole('heading', { level: 2, name: 'Kirk and Bradley' })).toBeInTheDocument();
    expect(screen.getByText('Folder renamed')).toBeInTheDocument();
    await waitFor(() => expect(docs.get('p2')).toMatchObject({ designer: 'Kirk and Bradley' }));
    expect(docs.get('p1')).toMatchObject({ designer: 'Kirk and Bradley' });
    expect(docs.has(meta.id)).toBe(false);
    expect(docs.get(fid('kirk and bradley'))).toMatchObject({ key: 'kirk and bradley', coverId: 'logo', fit: 'contain' });
  });

  it('saves a folder image fit and background', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: library() });
    await user.click(screen.getByRole('button', { name: 'Edit image for Melissa Shirley' }));
    const dialog = screen.getByRole('dialog', { name: 'Melissa Shirley' });
    await user.upload(within(dialog).getByTestId('folder-image-input'), new File(['x'], 'logo.png', { type: 'image/png' }));
    expect(within(dialog).getByRole('img', { name: 'Folder image preview' })).toHaveClass('contain');
    await user.click(within(dialog).getByRole('button', { name: 'Fill the tile' }));
    await user.click(within(dialog).getByRole('button', { name: 'Background #e3eef6' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(docs.get(fid('melissa shirley'))).toMatchObject({ kind: 'folder', key: 'melissa shirley', fit: 'cover', bg: '#e3eef6', coverId: 'a1' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('hides folder image editing without file storage', () => {
    renderWithLibrary(<App />, { docs: library(), assets: false });
    expect(screen.queryByRole('button', { name: /^Edit image for/ })).not.toBeInTheDocument();
  });
});
