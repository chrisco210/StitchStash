import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import type { Sampler } from '../lib/backend';
import { need, pattern, thread } from '../test/fixtures';
import { renderWithLibrary } from '../test/render';

const dialog = () => screen.getByRole('dialog');
const png = (name = 'guide.png') => new File(['png'], name, { type: 'image/png' });

function fakeSampler(reply: unknown | (() => Promise<unknown>)): Sampler & { json: ReturnType<typeof vi.fn> } {
  return {
    limits: vi.fn(async () => ({ images: { maxCount: 6 } })),
    json: vi.fn(typeof reply === 'function' ? (reply as () => Promise<unknown>) : async () => reply),
  };
}

describe('Pattern editor', () => {
  it('adds a pattern with threads and shows it as a card', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [thread('DMC', '310', 5)] });
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    const d = dialog();
    await user.type(within(d).getByLabelText('Pattern name'), 'Snowman');
    await user.type(within(d).getByLabelText('Designer'), 'Kirk & Bradley');
    await user.selectOptions(within(d).getByLabelText('Status'), 'Stitching');
    await user.selectOptions(within(d).getByLabelText('Mesh'), '18');
    await user.click(within(d).getByRole('button', { name: '+ Thread' }));
    expect(within(d).getByLabelText('Color number')).toHaveFocus();
    await user.type(within(d).getByLabelText('Brand'), 'DMC');
    await user.type(within(d).getByLabelText('Color number'), '310');
    expect(within(d).getByText('In stash (5)')).toBeInTheDocument();
    await user.click(within(d).getByRole('button', { name: '+ Thread' }));
    expect(within(d).getAllByLabelText('Brand')[1]).toHaveValue('DMC');
    await user.type(within(d).getAllByLabelText('Color number')[1], '321');
    expect(within(d).getByText('Need 1 more')).toBeInTheDocument();
    await user.click(within(d).getByRole('button', { name: 'Save pattern' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Pattern saved')).toBeInTheDocument();
    const saved = [...docs.values()].find((x) => x.kind === 'pattern');
    expect(saved).toMatchObject({
      name: 'Snowman',
      designer: 'Kirk & Bradley',
      status: 'In progress',
      mesh: '18',
      threads: [need('DMC', '310'), need('DMC', '321')],
    });
  });

  it('does not save without a name', async () => {
    const { user, docs } = renderWithLibrary(<App />);
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    await user.click(within(dialog()).getByRole('button', { name: 'Save pattern' }));
    expect(dialog()).toBeInTheDocument();
    expect(docs.size).toBe(0);
  });

  it('edits an existing pattern and drops blank thread rows', async () => {
    const p = pattern({ id: 'p1', name: 'Santa', notes: 'old', threads: [need('DMC', '310', 2)] });
    const { user, docs } = renderWithLibrary(<App />, { docs: [p] });
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    await user.click(screen.getByRole('heading', { level: 3, name: 'Santa' }));
    const d = screen.getByRole('dialog', { name: 'Santa' });
    expect(within(d).getByLabelText('Quantity')).toHaveValue(2);
    await user.click(within(d).getByRole('button', { name: '+ Thread' }));
    // A new row copies the brand above it, so clear that to leave it blank.
    await user.clear(within(d).getAllByLabelText('Brand')[1]);
    await user.clear(within(d).getByLabelText('Notes'));
    await user.type(within(d).getByLabelText('Notes'), 'new notes');
    await user.click(within(d).getByRole('button', { name: 'Save pattern' }));
    await waitFor(() => expect(docs.get('p1')).toMatchObject({ notes: 'new notes', threads: [need('DMC', '310', 2)] }));
  });

  it('removes a thread row', async () => {
    const p = pattern({ id: 'p1', name: 'Santa', threads: [need('DMC', '310'), need('DMC', '321')] });
    const { user } = renderWithLibrary(<App />, { docs: [p] });
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    await user.click(screen.getByRole('heading', { level: 3, name: 'Santa' }));
    await user.click(within(dialog()).getAllByRole('button', { name: 'Remove thread' })[0]);
    expect(within(dialog()).getAllByLabelText('Color number').map((i) => (i as HTMLInputElement).value)).toEqual(['321']);
  });

  it('deletes a pattern and its files after confirming', async () => {
    const p = pattern({ id: 'p1', name: 'Santa', assetId: 'file1', coverId: 'cov1', fileType: 'application/pdf', fileName: 'santa.pdf' });
    const { user, docs, backend } = renderWithLibrary(<App />, { docs: [p] });
    const del = vi.spyOn(backend.assets!, 'delete');
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    await user.click(screen.getByRole('heading', { level: 3, name: 'Santa' }));
    expect(within(dialog()).getByTitle('Pattern PDF')).toBeInTheDocument();
    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }));

    const confirm = screen.getByRole('dialog', { name: 'Delete “Santa”?' });
    expect(within(confirm).getByText('This also removes the uploaded file. It can’t be undone.')).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Pattern deleted')).toBeInTheDocument();
    await waitFor(() => expect(docs.has('p1')).toBe(false));
    expect(del).toHaveBeenCalledWith('file1');
    expect(del).toHaveBeenCalledWith('cov1');
  });

  it('keeps the pattern when the delete is cancelled', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [pattern({ id: 'p1', name: 'Santa' })] });
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    await user.click(screen.getByRole('heading', { level: 3, name: 'Santa' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(docs.has('p1')).toBe(true);
  });

  it('uploads the pattern file and a cover photo on save', async () => {
    const { user, docs, files } = renderWithLibrary(<App />);
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    const d = dialog();
    await user.type(within(d).getByLabelText('Pattern name'), 'Tulips');
    await user.upload(within(d).getByLabelText('Pattern file (PDF or photo)'), new File(['%PDF'], 'tulips.pdf', { type: 'application/pdf' }));
    expect(within(d).getByRole('button', { name: 'Use page 1 of PDF' })).toBeInTheDocument();
    await user.upload(within(d).getByTestId('cover-input'), png('cover.png'));
    expect(within(d).getByRole('img', { name: 'Cover photo' })).toBeInTheDocument();
    expect(within(d).getByText('New cover — tap Save pattern to keep it.')).toBeInTheDocument();
    await user.click(within(d).getByRole('button', { name: 'Save pattern' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const saved = [...docs.values()].find((x) => x.kind === 'pattern');
    expect(saved).toMatchObject({ assetId: 'a1', fileName: 'tulips.pdf', fileType: 'application/pdf', coverId: 'a2' });
    expect(files.size).toBe(2);
  });

  it('disables uploads without file storage', async () => {
    const { user } = renderWithLibrary(<App />, { assets: false });
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    expect(within(dialog()).getByLabelText('Pattern file (PDF or photo)')).toBeDisabled();
    expect(within(dialog()).getByRole('button', { name: 'Choose photo' })).toBeDisabled();
  });

  it('removes an existing cover on save', async () => {
    const { user, docs } = renderWithLibrary(<App />, { docs: [pattern({ id: 'p1', name: 'Santa', coverId: 'c1' })] });
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    await user.click(screen.getByRole('heading', { level: 3, name: 'Santa' }));
    await user.click(within(dialog()).getByRole('button', { name: 'Remove' }));
    expect(within(dialog()).getByText('No cover')).toBeInTheDocument();
    await user.click(within(dialog()).getByRole('button', { name: 'Save pattern' }));
    await waitFor(() => expect(docs.get('p1')).toMatchObject({ coverId: '' }));
  });
});

describe('Read threads from pattern', () => {
  it('is hidden without a sampler', async () => {
    const { user } = renderWithLibrary(<App />);
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    expect(within(dialog()).queryByRole('button', { name: 'Read threads from pattern' })).not.toBeInTheDocument();
  });

  it('asks for a file first', async () => {
    const sampler = fakeSampler([]);
    const { user } = renderWithLibrary(<App />, { sampler });
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    await user.click(within(dialog()).getByRole('button', { name: 'Read threads from pattern' }));
    expect(within(dialog()).getByText('Choose the pattern file above first.')).toBeInTheDocument();
    expect(sampler.json).not.toHaveBeenCalled();
  });

  it('adds the threads Claude finds in a photo, skipping ones already listed', async () => {
    const sampler = fakeSampler([
      { brand: 'DMC', code: '310', name: 'Black', qty: 2 },
      { brand: 'dmc', code: '321', name: 'Red' },
      { brand: '', code: '' },
      'junk',
    ]);
    const p = pattern({ id: 'p1', name: 'Santa', threads: [need('DMC', '321')] });
    const { user } = renderWithLibrary(<App />, { sampler, docs: [p, thread('Silk & Ivory', '01', 1)] });
    await user.click(screen.getByRole('button', { name: 'All patterns' }));
    await user.click(screen.getByRole('heading', { level: 3, name: 'Santa' }));
    const d = dialog();
    await user.upload(within(d).getByLabelText('Pattern file (PDF or photo)'), png());
    await user.click(within(d).getByRole('button', { name: 'Read threads from pattern' }));

    await waitFor(() =>
      expect(within(d).getByText('Added 1 thread (outlined in teal). Check them against the pattern, then Save pattern.')).toBeInTheDocument(),
    );
    const codes = within(d).getAllByLabelText('Color number').map((i) => (i as HTMLInputElement).value);
    expect(codes).toEqual(['321', '310']);
    expect(within(d).getAllByLabelText('Color number')[1].closest('.trow')).toHaveClass('new');

    const [prompt, opts] = sampler.json.mock.calls[0];
    expect(prompt).toContain('("guide.png")');
    expect(prompt).toContain('spell the brand exactly like this: Silk & Ivory; DMC.');
    expect(opts.images).toHaveLength(1);
  });

  it('hides the button when Claude is not allowed', async () => {
    const sampler = fakeSampler(() => Promise.reject({ code: 'not_granted' }));
    const { user } = renderWithLibrary(<App />, { sampler });
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    await user.upload(within(dialog()).getByLabelText('Pattern file (PDF or photo)'), png());
    await user.click(within(dialog()).getByRole('button', { name: 'Read threads from pattern' }));
    await waitFor(() => expect(within(dialog()).getByText(/isn’t allowed for this page/)).toBeInTheDocument());
    expect(within(dialog()).queryByRole('button', { name: 'Read threads from pattern' })).not.toBeInTheDocument();
  });

  it('stops a read in progress', async () => {
    const sampler = fakeSampler(
      () =>
        new Promise((_, reject) => {
          const signal = sampler.json.mock.calls[0][1].signal as AbortSignal;
          signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const { user } = renderWithLibrary(<App />, { sampler });
    await user.click(screen.getAllByRole('button', { name: '+ Add pattern' })[0]);
    await user.upload(within(dialog()).getByLabelText('Pattern file (PDF or photo)'), png());
    await user.click(within(dialog()).getByRole('button', { name: 'Read threads from pattern' }));
    await user.click(await within(dialog()).findByRole('button', { name: 'Stop' }));
    await waitFor(() => expect(within(dialog()).getByText('Stopped.')).toBeInTheDocument());
    expect(within(dialog()).queryByRole('button', { name: 'Stop' })).not.toBeInTheDocument();
  });
});
