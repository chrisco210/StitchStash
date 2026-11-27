import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { stashMap } from '../lib/domain';
import { folder, need, pattern, thread } from '../test/fixtures';
import { renderWithLibrary } from '../test/render';
import { EmptyState } from './EmptyState';
import { FolderCard } from './FolderCard';
import { Group } from './Group';
import { Header } from './Header';
import { MissingList } from './MissingList';
import { Modal } from './Modal';
import { PatternCard } from './PatternCard';
import { SegmentedControl } from './SegmentedControl';
import { StatusPill } from './StatusPill';

describe('Header', () => {
  it('shows totals and marks the current tab', () => {
    render(
      <Header
        patterns={3}
        threadsOnHand={12}
        toBuy={4}
        current="stash"
        tabs={[
          { view: 'patterns', label: 'Patterns', count: 3 },
          { view: 'stash', label: 'Thread stash', count: 0 },
        ]}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Stitch Stash' })).toBeInTheDocument();
    expect(screen.getByText('threads on hand').previousSibling).toHaveTextContent('12');
    expect(screen.getByRole('link', { name: 'Thread stash' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: /^Patterns/ })).toHaveAttribute('aria-current', 'false');
  });
});

describe('StatusPill', () => {
  it.each([
    ['In progress', 'Stitching', 'ip'],
    ['Needs finishing', 'Needs finishing', 'nf'],
    ['Finished', 'Finished', 'fin'],
  ] as const)('shows %s as %s', (status, label, cls) => {
    render(<StatusPill status={status} />);
    expect(screen.getByText(label)).toHaveClass('pill', cls);
  });
});

describe('PatternCard', () => {
  it('shows designer, mesh and thread coverage, and opens on click', async () => {
    const onOpen = vi.fn();
    const p = pattern({ id: 'p1', name: 'Santa', designer: 'Kirk', mesh: '18', threads: [need('DMC', '310'), need('DMC', '321')] });
    const { user } = renderWithLibrary(<PatternCard pattern={p} stash={stashMap([thread('DMC', '310', 1)])} onOpen={onOpen} />);
    expect(screen.getByText('Kirk · 18 mesh')).toBeInTheDocument();
    expect(screen.getByText('1 of 2 threads in stash')).toBeInTheDocument();
    expect(screen.getByText('No file yet')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Santa/ }));
    expect(onOpen).toHaveBeenCalledWith('p1');
  });

  it('uses the cover image when there is one', () => {
    const p = pattern({ coverId: 'c1', threads: [] });
    const { container } = renderWithLibrary(<PatternCard pattern={p} stash={new Map()} onOpen={() => {}} />);
    expect(container.querySelector('.thumb img')).toHaveAttribute('src', '/_blob/c1');
    expect(screen.getByText('No threads listed')).toBeInTheDocument();
  });
});

describe('FolderCard', () => {
  const group = { name: 'Kirk & Bradley', list: [pattern({ status: 'In progress' }), pattern()] };

  it('shows counts and a folder icon with the initial', async () => {
    const onOpen = vi.fn();
    const onEdit = vi.fn();
    const { user, container } = renderWithLibrary(
      <FolderCard folder={group} canEditImage onOpen={onOpen} onEditImage={onEdit} />,
    );
    expect(screen.getByText('2 patterns · 1 in progress')).toBeInTheDocument();
    expect(container.querySelector('svg.folder text')).toHaveTextContent('K');
    await user.click(screen.getByRole('button', { name: /^Kirk & Bradley 2 patterns/ }));
    await user.click(screen.getByRole('button', { name: 'Edit image for Kirk & Bradley' }));
    expect(onOpen).toHaveBeenCalled();
    expect(onEdit).toHaveBeenCalled();
  });

  it('shows the folder image with its fit, and hides editing without uploads', () => {
    const meta = folder({ id: 'f', key: 'kirk & bradley', coverId: 'logo', fit: 'contain', bg: '#ffffff' });
    const { container } = renderWithLibrary(
      <FolderCard folder={group} shown={1} meta={meta} canEditImage={false} onOpen={() => {}} onEditImage={() => {}} />,
    );
    expect(container.querySelector('img.fimg')).toHaveClass('contain');
    expect(screen.getByText(/^1 of 2 patterns/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit image/ })).not.toBeInTheDocument();
  });

  it('builds a mosaic from pattern covers', () => {
    const covers = { name: 'X', list: [pattern({ coverId: 'a' }), pattern({ coverId: 'b' }), pattern({ coverId: 'c' })] };
    const { container } = renderWithLibrary(<FolderCard folder={covers} canEditImage onOpen={() => {}} onEditImage={() => {}} />);
    expect(container.querySelector('.mosaic.n3')?.querySelectorAll('img')).toHaveLength(3);
  });
});

describe('SegmentedControl', () => {
  it('presses the selected option and reports changes', async () => {
    const onChange = vi.fn();
    render(
      <SegmentedControl label="Pattern view" value="a" onChange={onChange} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} />,
    );
    expect(screen.getByRole('button', { name: 'A' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'B' }));
    expect(onChange).toHaveBeenCalledWith('b');
  });
});

describe('small components', () => {
  it('EmptyState renders title, text and action', () => {
    render(<EmptyState title="Nothing here" action={<button>Add</button>}>Add something.</EmptyState>);
    expect(screen.getByRole('heading', { name: 'Nothing here' })).toBeInTheDocument();
    expect(screen.getByText('Add something.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add' })).toBeInTheDocument();
  });

  it('Group shows a count only when non-zero', () => {
    const { rerender } = render(<Group title="Ready" count={2} sub="All set.">x</Group>);
    expect(screen.getByRole('heading')).toHaveTextContent('Ready 2');
    rerender(<Group title="Ready" count={0}>x</Group>);
    expect(screen.getByRole('heading')).toHaveTextContent(/^Ready$/);
  });

  it('MissingList shows how many more of each thread', () => {
    render(<MissingList missing={[{ thread: need('DMC', '310', 3, 'Black'), have: 1, need: 3 }, { thread: need('Splendor', 'S800'), have: 0, need: 1 }]} />);
    expect(screen.getByText(/DMC 310/)).toHaveTextContent('DMC 310 Black — 2 more');
    expect(screen.getByText(/Splendor/)).toHaveTextContent(/S800 — 1$/);
  });
});

describe('Modal', () => {
  it('opens as a labelled dialog and closes from the header button', async () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn();
    render(
      <Modal title="Add thread" onClose={onClose} onSubmit={onSubmit} footer={<button>Save</button>}>
        <label>
          Brand
          <input />
        </label>
      </Modal>,
    );
    const dialog = screen.getByRole('dialog', { name: 'Add thread' });
    expect(dialog).toHaveAttribute('open');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });
});
