import { useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { epdAfterLine } from '@chessbook/domain/chess/position';
import { BoardLayout } from '../components/board/board-layout';
import { Chessboard } from '../components/board/chessboard';
import { SidePanel } from '../components/board/side-panel';
import { TreeBranch } from '../components/browse/tree-branch';
import { TreeLegend } from '../components/browse/tree-legend';
import { TrimBranchDialog, type TrimFollowUp } from '../components/browse/trim-branch-dialog';
import { Button } from '../components/ui/button';
import { EmptyState } from '../components/ui/empty-state';
import { Segmented } from '../components/ui/segmented';
import { Skeleton } from '../components/ui/skeleton';
import { branchTrim, type BranchTrim } from '../lib/branch-trim';
import { lineKey, parseLineParam } from '../lib/line-param';
import { countTree, filterTree, type TreeFilter } from '../lib/tree-filter';
import { removedMovesMessage } from '../lib/move-removal';
import { useRemoveBranch, useRepertoires, useRepertoireTree } from '../queries/repertoires';
import { useRestoreMove } from '../queries/positions';
import { useToast } from '../hooks/use-toast';
import { routes } from '../routes';
import { SelectedMovePanel } from '../components/browse/selected-move-panel';
import { treeMoveSummary } from '../lib/tree-move-summary';
import { nodePath } from '../lib/repertoire-tree';
import styles from './tree-screen.module.css';

/** Forks nested deeper than this start collapsed. */
const OPEN_INDENT = 3;

/** `/openings/:id/tree?line=`: a repertoire's move tree beside the board of the selected move, with trim. */
export function TreeScreen() {
  const { id: repertoireId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const repertoires = useRepertoires();
  const selected = repertoires.data?.find((item) => item.id === repertoireId);
  const id = repertoireId ?? '';
  const tree = useRepertoireTree(id);
  const [filter, setFilter] = useState<TreeFilter>('all');
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());
  const counts = countTree(tree.data ?? []);
  const nodes = filterTree(tree.data ?? [], filter);
  const line = parseLineParam(searchParams.get('line') ?? undefined);
  const trim = branchTrim(tree.data ?? [], line);

  const [confirming, setConfirming] = useState(false);
  const removeBranch = useRemoveBranch(id);
  const restoreMove = useRestoreMove();
  const toast = useToast();

  const trimBranch = (removal: BranchTrim, followUp: TrimFollowUp) =>
    removeBranch.mutate(removal.move, {
      onSuccess: ({ removed, undoToken }) => {
        setConfirming(false);
        toast.show(removedMovesMessage(removal.san, removed), {
          tone: 'success',
          duration: 6000,
          action: undoToken
            ? {
                label: 'Undo',
                onClick: () =>
                  restoreMove.mutate(
                    { repertoireId: id, token: undoToken },
                    { onError: (error) => toast.show(error.message, { tone: 'danger' }) },
                  ),
              }
            : undefined,
        });
        const parent = [...removal.parent];
        if (followUp === 'rebuild') void navigate(routes.build(id, parent));
        else void navigate(routes.tree(id, parent), { replace: true });
      },
      onError: (error) => {
        setConfirming(false);
        toast.show(error.message, { tone: 'danger' });
      },
    });

  const toggle = (path: string) =>
    setToggled((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });

  const path = trim ? nodePath(tree.data ?? [], line) : [];

  return (
    <>
      <TrimBranchDialog
        trim={confirming ? trim : undefined}
        pending={removeBranch.isPending}
        onCancel={() => setConfirming(false)}
        onTrim={(followUp) => trim && trimBranch(trim, followUp)}
      />
      <BoardLayout
        board={
          <Chessboard
            epd={epdAfterLine(trim ? line : []) ?? ''}
            orientation={selected?.side ?? 'white'}
            movableColor="none"
            lastMove={trim ? line.at(-1) : undefined}
            sound={false}
          />
        }
        panel={
          <SidePanel
            title="Repertoire tree"
            footer={
              trim ? (
                <SelectedMovePanel
                  summary={treeMoveSummary(path)}
                  practiceTo={routes.practice(id, { all: true, line })}
                  buildTo={routes.build(id, line)}
                  onTrim={() => setConfirming(true)}
                />
              ) : (
                <p className={styles.hint}>Select a move to see its position, practise it or trim it.</p>
              )
            }
          >
            <div className={styles.body}>
              <Segmented
                label="Show"
                size="sm"
                options={[
                  { id: 'all', label: 'All lines' },
                  { id: 'gaps', label: `Gaps (${counts.gaps})` },
                  { id: 'due', label: `Due (${counts.due})` },
                ]}
                value={filter}
                onChange={setFilter}
              />
              <TreeLegend />
              {tree.isLoading ? (
                <div className={styles.tree}>
                  {[70, 55, 62, 40].map((width) => (
                    <Skeleton key={width} width={`${width}%`} height={18} />
                  ))}
                </div>
              ) : tree.isError ? (
                <EmptyState
                  title="Could not load this repertoire"
                  description={tree.error.message}
                  action={<Button onClick={() => void tree.refetch()}>Try again</Button>}
                />
              ) : nodes.length === 0 ? (
                <EmptyState
                  title={
                    filter === 'all'
                      ? 'Nothing saved yet'
                      : filter === 'gaps'
                        ? 'No gaps in your saved lines'
                        : 'Nothing due'
                  }
                  description={
                    filter === 'all'
                      ? 'Open the builder and choose your first move.'
                      : 'Switch to All lines to see the whole repertoire.'
                  }
                  action={
                    filter === 'all' ? (
                      <Button variant="primary" onClick={() => void navigate(routes.build(id))}>
                        Start building
                      </Button>
                    ) : undefined
                  }
                />
              ) : (
                <ul className={styles.tree} role="tree" aria-label="Repertoire tree">
                  <TreeBranch
                    nodes={nodes}
                    path={[]}
                    indent={0}
                    selected={trim ? lineKey(line) : undefined}
                    onSelect={(next) => void navigate(routes.tree(id, next), { replace: true })}
                    expansion={
                      filter === 'all'
                        ? { isOpen: (path, indent) => indent < OPEN_INDENT !== toggled.has(path), onToggle: toggle }
                        : undefined
                    }
                  />
                </ul>
              )}
            </div>
          </SidePanel>
        }
      />
    </>
  );
}
