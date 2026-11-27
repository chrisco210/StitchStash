import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { thread } from '../test/fixtures';
import { renderWithLibrary } from '../test/render';

const stash = () => screen.getByRole('region', { name: 'Thread stash' });

describe('Thread stash view', () => {
  beforeEach(() => {
    location.hash = '#stash';
  });

  it('groups threads by brand in number order', () => {
    renderWithLibrary(<App />, {
      docs: [thread('DMC', '10', 1), thread('DMC', '9', 1), thread('Appleton', '991', 1, { name: 'Red' })],
    });
    const groups = within(stash()).getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(groups).toEqual(['Appleton', 'DMC']);
    const codes = within(stash()).getAllByRole('button', { name: /^\d+/ }).map((b) => b.textContent);
    expect(codes).toEqual(['991 Red', '9 ', '10 ']);
  });

  it('adds a thread', async () => {
    const { user, docs } = renderWithLibrary(<App />);
    expect(screen.getByRole('heading', { name: 'No threads in your stash yet' })).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '+ Add thread' })[0]);
    const d = screen.getByRole('dialog', { name: 'Add thread' });
    await user.type(within(d).getByLabelText('Brand'), 'DMC');
    await user.type(within(d).getByLabelText('Color number'), '310');
    await user.type(within(d).getByLabelText('Color name'), 'Black');
    await user.clear(within(d).getByLabelText('On hand (cards / skeins)'));
    await user.type(within(d).getByLabelText('On hand (cards / skeins)'), '3');
    await user.click(within(d).getByRole('button', { name: 'Save thread' }));
    expect(screen.getByText('Thread saved')).toBeInTheDocument();
    expect(within(stash()).getByRole('button', { name: '310 Black' })).toBeInTheDocument();
    expect([...docs.values()][0]).toMatchObject({ kind: 'thread', brand: 'DMC', code: '310', name: 'Black', qty: 3 });
  });

  it('updates the existing thread when adding a duplicate', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 1, { id: 't1', created: 5 })] });
    await user.click(screen.getByRole('button', { name: '+ Add thread' }));
    await user.type(screen.getByLabelText('Brand'), 'dmc');
    await user.type(screen.getByLabelText('Color number'), '310');
    await user.click(screen.getByRole('button', { name: 'Save thread' }));
    expect(screen.getByText('Already in stash — updated it')).toBeInTheDocument();
    expect(docs.size).toBe(1);
    expect(docs.get('t1')).toMatchObject({ brand: 'dmc', qty: 1, created: 5 });
  });

  it('changes quantities with + and −, saving after a pause', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 1, { id: 't1' })] });
    const more = screen.getByRole('button', { name: 'One more DMC 310' });
    await user.click(more);
    await user.click(more);
    await user.click(screen.getByRole('button', { name: 'One fewer DMC 310' }));
    expect(within(stash()).getByText('2', { selector: 'output' })).toBeInTheDocument();
    expect(docs.get('t1')).toMatchObject({ qty: 1 });
    await waitFor(() => expect(docs.get('t1')).toMatchObject({ qty: 2 }), { timeout: 2000 });
  });

  it('does not go below zero', async () => {
    const { user } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 0)] });
    await user.click(screen.getByRole('button', { name: 'One fewer DMC 310' }));
    expect(within(stash()).getByText('0', { selector: 'output' })).toBeInTheDocument();
  });

  it('edits and deletes a thread', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 1, { id: 't1', name: 'Black' })] });
    await user.click(screen.getByRole('button', { name: '310 Black' }));
    const d = screen.getByRole('dialog', { name: 'Edit thread' });
    expect(within(d).getByLabelText('Color name')).toHaveValue('Black');
    await user.click(within(d).getByRole('button', { name: 'Delete' }));
    await user.click(within(screen.getByRole('dialog', { name: 'Remove DMC 310?' })).getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Thread removed')).toBeInTheDocument();
    await waitFor(() => expect(docs.has('t1')).toBe(false));
  });

  it('searches by brand, number or color name', async () => {
    const { user } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 1, { name: 'Black' }), thread('DMC', '321', 1, { name: 'Red' })] });
    await user.type(screen.getByRole('searchbox', { name: 'Search stash' }), 'red');
    expect(within(stash()).getAllByRole('button', { name: /^3\d\d/ }).map((b) => b.textContent)).toEqual(['321 Red']);
    await user.type(screen.getByRole('searchbox', { name: 'Search stash' }), 'xyz');
    expect(screen.getByText('No threads match that search.')).toBeInTheDocument();
  });

  it('adds a pasted list', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 1, { id: 't1' })] });
    await user.click(screen.getByRole('button', { name: 'Paste a list' }));
    const d = screen.getByRole('dialog', { name: 'Paste a thread list' });
    await user.type(within(d).getByLabelText('Thread list'), 'DMC, 310, Black, 2{Enter}Silk & Ivory, 01, Snow, 1');
    await user.click(within(d).getByRole('button', { name: 'Add to stash' }));
    expect(screen.getByText('Added 2 threads')).toBeInTheDocument();
    await waitFor(() => expect(docs.size).toBe(2));
    expect(docs.get('t1')).toMatchObject({ qty: 3 });
    expect([...docs.values()].find((t) => t.id !== 't1')).toMatchObject({ brand: 'Silk & Ivory', code: '01', name: 'Snow', qty: 1 });
  });
});
