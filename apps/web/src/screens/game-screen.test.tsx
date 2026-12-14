import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { STEP_MS } from '../hooks/use-stepped-line';
import { routes } from '../routes';
import { boardGestures, playOnBoard } from '../test-support/board';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { aGameAnalysis, aGameListItem, epdAfter, gameDay, playedGame } from '../test-support/factories';
import { FakeWorker } from '../test-support/fake-worker';
import { inProcessApi } from '../test-support/in-process-api';
import { renderApp } from '../test-support/render';

describe('GameScreen', () => {
  it('should show a mistake before it is played with both arrows', async () => {
    await openGame(aGameListItem());

    expect((await screen.findByRole('heading', { name: 'vs magnus (1620)' })).textContent).toBe('vs magnus (1620)');
    expect(screen.getByText('You played 2.Bc4, repertoire says Nf3')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Open on Lichess' }).getAttribute('href')).toBe('https://lichess.org/g1');
  });

  it('should link a mistake to practise its line', async () => {
    await openGame(aGameListItem());

    expect((await screen.findByRole('link', { name: 'Practice this line' })).getAttribute('href')).toBe(
      routes.practice('rep-white', { all: true, line: ['e2e4', 'e7e5'] as Uci[] }),
    );
  });

  it('should show a gap after the opponent move and build from there', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'gap', repertoireId: 'rep-white', ply: 1 } }));

    expect((await screen.findByRole('link', { name: 'Build from here' })).getAttribute('href')).toBe(
      routes.build('rep-white', ['e2e4', 'e7e5'] as Uci[]),
    );
    expect(currentMove()).toBe('e5');
  });

  it('should say if the games cannot be loaded', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    api.failRoute('GET', '/api/games', 500, { error: 'disk full' });

    renderApp(routes.game('lichess:g1'));

    expect(await screen.findByRole('heading', { name: 'Could not load your games' })).toBeDefined();
    expect(screen.getByText('disk full')).toBeDefined();
  });

  it('should show the final position of a game that stayed in book', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'in-book', repertoireId: 'rep-white' } }));

    await screen.findByRole('heading', { name: 'vs magnus (1620)' });
    expect(currentMove()).toBe('Bc4');
    expect(screen.queryByRole('link', { name: /Practice this line|Build from here/ })).toBeNull();
  });

  it('should go back to the list with its filters', async () => {
    await openGame(aGameListItem(), routes.games({ kind: 'mistake' }));
    const view = current!;
    await view.user.click(await screen.findByRole('link', { name: 'Review' }));

    await view.user.click(await within(await screen.findByRole('main')).findByRole('link', { name: 'My games' }));

    expect(`${view.location().pathname}${view.location().search}`).toBe(routes.games({ kind: 'mistake' }));
  });

  it('should say the game was not found', async () => {
    await openGame(aGameListItem(), routes.game('lichess:nope'));

    expect(await screen.findByRole('heading', { name: 'Game not found' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Back to My games' })).toBeDefined();
  });
});

describe('GameScreen analysis', () => {
  it("should show my accuracy, my opponent's and my error counts", async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis());

    await screen.findByText('71.5%');

    expect([
      screen.getByText('my accuracy').textContent,
      screen.getByText('opponent').textContent,
      ...screen.getAllByText(/^\d+ (Blunders?|Mistakes?|Inaccurac(y|ies))$/).map((badge) => badge.textContent),
    ]).toEqual(['71.5% my accuracy', '96% opponent', '1 Blunder', '0 Mistakes', '0 Inaccuracies']);
  });

  it('should mark the flagged moves of both sides in the move list', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), opponentMistake());

    await screen.findByText('71.5%');

    expect(
      within(screen.getByRole('list', { name: 'Moves' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['1.e4e5?', '2.Bc4??']);
    expect(
      within(screen.getByRole('list', { name: 'Mistakes' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Bishop2. Bc4blunder −0.7 → −1.2']);
  });

  it('should show the position after a flagged move when its dot is clicked', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await screen.findByRole('button', { name: 'e4' }));

    await current!.user.click(await screen.findByRole('button', { name: '2. Bc4 blunder' }));

    expect(currentMove()).toBe('Bc4??');
  });

  it('should explain a selected mistake before it is played', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());

    await current!.user.click(await mistake(/2\. Bc4.*blunder \+0\.4 → −2\.5/));
    const why = screen.getByLabelText('Why Bc4 is a blunder');

    expect([
      currentMove(),
      ...within(why)
        .getAllByRole('paragraph')
        .map((p) => p.textContent),
    ]).toEqual(['e5', 'Loses a bishop', 'Best was Nf3 (the only good move): 2.Nf3 Nc6', 'Refutation: 2…Nf6 3.d3']);
  });

  it('should explain a mistake without a refutation line if the engine found none', async () => {
    const analysis = aGameAnalysis();
    const flagged = analysis.result!.flagged.map((flag) => ({ ...flag, facts: { ...flag.facts, refutation: [] } }));
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), {
      ...analysis,
      result: { ...analysis.result!, flagged },
    });

    await current!.user.click(await mistake(/2\. Bc4.*blunder/));

    expect(
      within(screen.getByLabelText('Why Bc4 is a blunder'))
        .getAllByRole('paragraph')
        .map((p) => p.textContent),
    ).toEqual(['Loses a bishop', 'Best was Nf3 (the only good move): 2.Nf3 Nc6']);
  });

  it('should play the refutation as a variation', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await mistake(/2\. Bc4.*blunder/));

    await current!.user.click(screen.getByRole('button', { name: 'Show on board' }));

    await waitFor(() => expect(squaresHeld('c4', 'd2', 'd3', 'f6', 'g8')).toEqual(['c4', 'd3', 'f6']));
    expect(variationMoves()).toEqual(['2…Nf6', '3.d3']);
    expect(currentMove()).toBe('3.d3');
  });

  it('should ask to analyse an old game and show it once done', async () => {
    const api = await inProcessApi({
      gameSources: [
        fakeGameSource('lichess', [
          playedGame('lichess', 'old', ['e4', 'e5', 'Bc4'], { playedAt: '2025-01-10T10:00:00.000Z' }),
        ]),
      ],
    });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    await api.seed.syncGames();

    const view = renderApp(routes.game('lichess:old'));

    const analysing = (await screen.findByText('Analysing this game…')).textContent;
    await waitFor(() => expect(api.requestsTo('POST', '/api/games/:gameId/analysis')).toHaveLength(1));
    await api.server.worker.runUntilIdle();
    await view.queryClient.invalidateQueries();
    await screen.findByText('my accuracy');

    expect({
      analysing,
      stillAnalysing: screen.queryByText('Analysing this game…'),
      counts: screen.getAllByText(/^\d+ (Blunders?|Mistakes?|Inaccurac(y|ies))$/).map((badge) => badge.textContent),
    }).toEqual({
      analysing: 'Analysing this game…',
      stillAnalysing: null,
      counts: ['0 Blunders', '0 Mistakes', '0 Inaccuracies'],
    });
  });
});

describe('GameScreen moves', () => {
  beforeEach(() => boardGestures());

  it('should follow the game when the game move is played', async () => {
    await openAt('e4');

    await moveOnBoard('e7', 'e5', () => expect(currentMove()).toBe('e5'));

    expect(screen.queryByRole('listitem', { name: 'Variation' })).toBeNull();
  });

  it('should start a variation from a game position', async () => {
    await openAt('e4');

    await playInTurn(['c7', 'c5']);

    await waitFor(() => expect(squaresHeld('c5', 'c7')).toEqual(['c5']));
    expect(variationMoves()).toEqual(['1…c5']);
  });

  it('should replace the variation when another one is started', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5']);
    await current!.user.click(screen.getByRole('button', { name: /^Bc4/ }));
    await waitFor(() => expect(squaresHeld('c4', 'e5')).toEqual(['c4', 'e5']));

    await moveOnBoard('d7', 'd6', () => expect(variationMoves()).toEqual(['2…d6']));
  });

  it('should enter the variation when its first move is played from where it starts', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5'], ['g1', 'f3'], ['d7', 'd6']);
    await current!.user.click(screen.getByRole('button', { name: 'Back to game' }));
    await waitFor(() => expect(squaresHeld('c5', 'd6', 'f3')).toEqual([]));

    await moveOnBoard('c7', 'c5', () => expect(currentMove()).toBe('1…c5'));

    await waitFor(() => expect(squaresHeld('c5', 'd6', 'f3')).toEqual(['c5']));
    expect(variationMoves()).toEqual(['1…c5', '2.Nf3', 'd6']);
  });

  it('should play on and change moves inside the variation', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5'], ['g1', 'f3'], ['d7', 'd6']);
    const playedOn = variationMoves();
    await current!.user.click(screen.getByRole('button', { name: '1…c5' }));
    await waitFor(() => expect(squaresHeld('d6', 'f3')).toEqual([]));

    await moveOnBoard('c2', 'c3', () => expect(variationMoves()).toEqual(['1…c5', '2.c3']));

    expect(playedOn).toEqual(['1…c5', '2.Nf3', 'd6']);
  });
});

describe('GameScreen variation list', () => {
  beforeEach(() => boardGestures());

  it('should show the variation after the move it replaces', async () => {
    await openAt('e4');

    await playInTurn(['c7', 'c5']);

    expect(
      within(screen.getByRole('list', { name: 'Moves' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['1.e4e5', '1…c5', '2.Bc4??']);
  });

  it('should show a variation move when clicked', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5'], ['g1', 'f3'], ['d7', 'd6']);

    await current!.user.click(screen.getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(squaresHeld('d6', 'd7', 'f3')).toEqual(['d7', 'f3']));
    expect(currentMove()).toBe('2.Nf3');
  });

  it('should go back to the game and keep the variation listed', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5'], ['g1', 'f3']);

    await current!.user.click(screen.getByRole('button', { name: 'Back to game' }));

    await waitFor(() => expect(squaresHeld('c5', 'c7', 'f3', 'g1')).toEqual(['c7', 'g1']));
    expect([currentMove(), variationMoves()]).toEqual(['e4', ['1…c5', '2.Nf3']]);
    expect(screen.queryByRole('button', { name: 'Back to game' })).toBeNull();
  });

  it('should keep the variation listed when a mistake is selected', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5']);

    await current!.user.click(await mistake(/2\. Bc4/));

    await waitFor(() => expect(currentMove()).toBe('e5'));
    expect(variationMoves()).toEqual(['1…c5']);
  });
});

describe('GameScreen navigation', () => {
  beforeEach(() => boardGestures());

  it('should step through the game with the arrow keys and the move buttons', async () => {
    await openAt('e4');
    const seen: (string | null | undefined)[] = [];
    const after = async (act: () => Promise<void>) => {
      await act();
      seen.push(currentMove());
    };

    await after(() => current!.user.keyboard('{ArrowRight}'));
    await after(() => current!.user.keyboard('{ArrowLeft}'));
    await after(() => press('Next move'));
    await after(() => press('Previous move'));
    await after(() => press('Last move'));
    await after(() => press('First move'));
    await after(() => current!.user.keyboard('{End}'));

    expect(seen).toEqual(['e5', 'e4', 'e5', 'e4', 'Bc4??', undefined, 'Bc4??']);
  });

  it('should step out of the variation to the game', async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5']);

    await current!.user.keyboard('{ArrowLeft}');
    const back = currentMove();
    await current!.user.keyboard('{ArrowRight}');

    expect([back, currentMove()]).toEqual(['e4', 'e5']);
  });

  it("should jump to the game's start and the variation's end with Home and End", async () => {
    await openAt('e4');
    await playInTurn(['c7', 'c5'], ['g1', 'f3']);
    await current!.user.keyboard('{ArrowLeft}');

    await current!.user.keyboard('{End}');
    const end = currentMove();
    await current!.user.keyboard('{Home}');

    expect([end, currentMove()]).toEqual(['2.Nf3', undefined]);
    await waitFor(() => expect(squaresHeld('e2', 'e4')).toEqual(['e2']));
  });

  it('should show the last move at once when jumping to it', async () => {
    await openAt('e4', opponentMistake());

    await press('Last move');

    expect(screen.getByRole('img', { name: 'blunder on c4' }).textContent).toBe('??');
  });

  it('should disable the move buttons at the ends', async () => {
    await openAt('e4');
    const disabled = () =>
      ['First move', 'Previous move', 'Next move', 'Last move'].map((name) =>
        screen.getByRole('button', { name }).hasAttribute('disabled'),
      );

    await press('First move');
    const atStart = disabled();
    await press('Last move');

    expect([atStart, disabled()]).toEqual([
      [true, true, false, false],
      [false, false, true, true],
    ]);
  });
});

describe('GameScreen engine', () => {
  beforeEach(() => {
    boardGestures();
    // a new class each test: the app shares one engine per worker class
    vi.stubGlobal('Worker', class extends FakeWorker {});
    FakeWorker.answerSearches(searched);
  });
  afterEach(() => FakeWorker.reset());

  it('should show the eval bar, depth, engine name and five lines of the position shown', async () => {
    await openAt('e4');

    expect(await engineLines('-0.10 1…e5')).toEqual([
      '-0.10 1…e5',
      '-0.20 1…c5 2.♘f3 d6',
      '-0.30 1…e6',
      '-0.40 1…c6',
      '-0.50 1…d5',
    ]);
    expect(evaluation()).toBe('-0.10');
    expect(screen.getByText('depth=18 | Stockfish 19 Lite')).toBeDefined();
  });

  it('should analyse the new position when stepping into the variation', async () => {
    await openAt('e4');
    await engineLines('-0.10 1…e5');

    await playInTurn(['c7', 'c5']);

    expect(await engineLines('+0.70 2.♘f3')).toEqual(['+0.70 2.♘f3']);
    expect(evaluation()).toBe('+0.70');
  });

  it('should keep analysing the position picked while a coach-text move is hovered', async () => {
    const analysis = scoredAnalysis();
    await openAt('e4', { ...analysis, coach: coach({ summary: 'Then 2.Bc4 lost.' }).coach });
    await engineLines('-0.10 1…e5');

    await current!.user.hover(screen.getByRole('button', { name: '2.Bc4' }));
    await waitFor(() => expect(squaresHeld('c4', 'f1')).toEqual(['c4']));

    expect([await engineLines('-0.10 1…e5'), evaluation()]).toEqual([
      ['-0.10 1…e5', '-0.20 1…c5 2.♘f3 d6', '-0.30 1…e6', '-0.40 1…c6', '-0.50 1…d5'],
      '-0.10',
    ]);
  });

  it('should play an engine line from the position shown', async () => {
    await openAt('e4');
    await engineLines('-0.10 1…e5');

    await press('-0.20 1…c5 2.♘f3 d6');

    await waitFor(() => expect(squaresHeld('c5', 'c7', 'f3')).toEqual(['c5']));
    expect(variationMoves()).toEqual(['1…c5', '2.Nf3', 'd6']);
  });

  it('should hide the engine when switched off and remember it on reload', async () => {
    await openAt('e4');
    await engineLines('-0.10 1…e5');

    await current!.user.click(screen.getByRole('switch', { name: 'Engine' }));
    const off = [screen.queryByRole('meter'), screen.queryByRole('list', { name: 'Engine lines' })];
    current!.unmount();
    current = renderApp(routes.game('lichess:g1'));
    const toggle = await screen.findByRole('switch', { name: 'Engine' });

    expect([off, toggle.getAttribute('aria-checked'), screen.queryByRole('meter')]).toEqual([
      [null, null],
      'false',
      null,
    ]);
  });

  it('should show nothing of the engine but its switch when switched off', async () => {
    localStorage.setItem('chessbook.games.engine', '0');

    await openAt('e4');

    expect([
      screen.queryByText(/^depth=/),
      screen.queryByRole('list', { name: 'Engine lines' }),
      screen.queryByRole('meter'),
      screen.getByRole('switch', { name: 'Engine' }).getAttribute('aria-checked'),
    ]).toEqual([null, null, null, 'false']);
  });

  it("should not say the engine can't run when switched off", async () => {
    vi.stubGlobal('Worker', undefined);
    localStorage.setItem('chessbook.games.engine', '0');

    await openAt('e4');

    expect(screen.queryByText("The engine can't run in this browser")).toBeNull();
  });

  it('should colour the score of each line by the side ahead', async () => {
    FakeWorker.answerSearches((epd) => ({
      info:
        epd === epdAfter('1.e4')
          ? [
              'info depth 18 multipv 1 score cp -20 pv e7e5',
              'info depth 18 multipv 2 score cp 0 pv c7c5',
              'info depth 18 multipv 3 score cp 30 pv e7e6',
            ]
          : [],
      bestMove: '(none)',
    }));
    await openAt('e4');

    await engineLines('+0.20 1…e5');

    expect(
      within(screen.getByRole('list', { name: 'Engine lines' }))
        .getAllByText(/^[+-]?\d+\.\d\d$/)
        .map((score) => [score.textContent, score.getAttribute('data-ahead')]),
    ).toEqual([
      ['+0.20', 'white'],
      ['0.00', 'white'],
      ['-0.30', 'black'],
    ]);
  });

  it('should ignore an engine line clicked while the board is still stepping', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await mistake(/2\. Bc4.*blunder/));

    await current!.user.click(screen.getByRole('button', { name: 'Show on board' }));
    await press(await engineLineAt('-0.60 2…♞c6'));

    await waitFor(() => expect(squaresHeld('b8', 'c6', 'd3', 'f6')).toEqual(['b8', 'd3', 'f6']));
    expect(variationMoves()).toEqual(['2…Nf6', '3.d3']);
  });

  it('should say when the engine cannot run', async () => {
    vi.stubGlobal('Worker', undefined);
    await openAt('e4');

    await playInTurn(['c7', 'c5']);

    expect(screen.getByText("The engine can't run in this browser")).toBeDefined();
    expect(screen.queryByRole('meter')).toBeNull();
    expect(variationMoves()).toEqual(['1…c5']);
  });
});

describe('GameScreen verdict', () => {
  beforeEach(() => boardGestures());

  it('should show the verdict and the best move of a flagged game move', async () => {
    await openAt('Bc4');

    expect(verdict()).toEqual(['-1.16??Bc4 is a blunder', '-0.67Nf3 is best 2.♘f3 ♞c6']);
  });

  it("should show only the move when the engine's move was played", async () => {
    await openAt('e4', scoredAnalysis());

    expect(verdict()).toEqual(['+0.20e4 is best']);
  });

  it('should show no verdict in a variation or at the start', async () => {
    await openAt('e4', scoredAnalysis());
    await playInTurn(['c7', 'c5']);
    const inVariation = screen.queryByLabelText('Verdict');

    await current!.user.keyboard('{Home}');

    expect([inVariation, screen.queryByLabelText('Verdict')]).toEqual([null, null]);
  });

  it('should show the verdict with the engine off', async () => {
    localStorage.setItem('chessbook.games.engine', '0');

    await openAt('Bc4');

    expect(verdict()[0]).toBe('-1.16??Bc4 is a blunder');
  });
});

describe('GameScreen board icon', () => {
  beforeEach(() => boardGestures());

  it('should show the icon of the move shown on its square', async () => {
    await openAt('Bc4', opponentMistake());
    const mine = (await screen.findByRole('img', { name: 'blunder on c4' })).textContent;

    await current!.user.keyboard('{ArrowLeft}');
    const theirs = (await screen.findByRole('img', { name: 'mistake on e5' })).textContent;

    expect([mine, theirs]).toEqual(['??', '?']);
  });

  it('should show no icon on the board in a variation', async () => {
    await openAt('e5', opponentMistake());
    await screen.findByRole('img', { name: 'mistake on e5' });

    await playInTurn(['d2', 'd4']);

    expect(screen.queryByRole('img', { name: / on [a-h][1-8]$/ })).toBeNull();
  });
});

describe('GameScreen coach', () => {
  it('should show the coach summary with its bold moves and bullets', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());

    const card = (await screen.findByRole('heading', { name: 'AI coach' })).closest('section')!;
    await current!.user.click(within(card).getByRole('button', { name: 'Show more' }));

    expect([within(card).getByText('Nf3').tagName, within(card).getByRole('listitem').textContent]).toEqual([
      'STRONG',
      'slow down',
    ]);
  });

  it('should say how to get the coach when the Claude CLI is missing and still list the mistakes', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ availability: 'missing', status: 'unavailable', summary: undefined }),
    );

    const card = (await screen.findByRole('heading', { name: 'AI coach' })).closest('section')!;

    expect([
      card.textContent,
      ...within(screen.getByRole('list', { name: 'Mistakes' }))
        .getAllByRole('button')
        .map((button) => button.textContent),
    ]).toEqual(['AI coachInstall and sign in to the Claude CLI to get AI coaching', 'Bishop2. Bc4blunder +0.4 → −2.5']);
  });

  it('should show the coach explanation of a mistake', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ explanations: [{ ply: 2, status: 'done', text: 'It drops **the e4 pawn**.' }] }),
    );

    await current!.user.click(await mistake(/2\. Bc4/));

    expect(screen.getByLabelText('Why Bc4 is a blunder').textContent).toContain('It drops the e4 pawn.');
  });

  it('should ask the coach to explain a move it has not explained', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    api.overrideRoute('POST', '/api/games/:gameId/coach', () => Response.json({ status: 'pending' }, { status: 202 }));
    await current!.user.click(await mistake(/2\. Bc4/));

    await current!.user.click(screen.getByRole('button', { name: 'Explain' }));

    await waitFor(() =>
      expect(api.requestsTo('POST', '/api/games/:gameId/coach').map((request) => request.body)).toEqual([{ ply: 2 }]),
    );
  });

  it('should show only the first paragraph of a long summary until it is expanded', async () => {
    await openGame(
      aGameListItem(),
      routes.game('lichess:g1'),
      coach({ summary: 'First you left the book.\n\nThen you dropped a pawn.\n\nNext time, castle.' }),
    );
    const card = (await screen.findByRole('heading', { name: 'AI coach' })).closest('section')!;
    const paragraphs = () => [...card.querySelectorAll('p')].map((paragraph) => paragraph.textContent);
    const collapsed = paragraphs();

    await current!.user.click(within(card).getByRole('button', { name: 'Show more' }));
    const expanded = paragraphs();
    await current!.user.click(within(card).getByRole('button', { name: 'Show less' }));

    expect({ collapsed, expanded, again: paragraphs() }).toEqual({
      collapsed: ['First you left the book.'],
      expanded: ['First you left the book.', 'Then you dropped a pawn.', 'Next time, castle.'],
      again: ['First you left the book.'],
    });
  });

  it('should offer to show more of a one-paragraph summary longer than 4 lines', async () => {
    const summary = 'You left the book early and then drifted for many moves. '.repeat(5);
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach({ summary }));
    const card = (await screen.findByRole('heading', { name: 'AI coach' })).closest('section')!;

    expect(within(card).getByRole('button', { name: 'Show more' })).toBeDefined();
  });

  it('should show a short summary whole', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach({ summary: 'A clean game.' }));

    await screen.findByText('A clean game.');

    expect(screen.queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('should not offer to regenerate a finished summary', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach());

    await screen.findByRole('heading', { name: 'AI coach' });

    expect(screen.queryByRole('button', { name: 'Regenerate' })).toBeNull();
  });

  it('should try again to write a failed summary', async () => {
    const api = await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ status: 'failed', summary: undefined, error: 'Claude is busy' }),
    );
    api.overrideRoute('POST', '/api/games/:gameId/coach', () => Response.json({ status: 'pending' }, { status: 202 }));
    await screen.findByText('Claude is busy');

    await current!.user.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() =>
      expect(api.requestsTo('POST', '/api/games/:gameId/coach').map((request) => request.body)).toEqual([
        { force: true },
      ]),
    );
  });

  it('should list the mistakes before the chat with the coach', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach());

    await screen.findByRole('heading', { name: 'Ask your coach' });

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'AI coach',
      'Mistakes',
      'Ask your coach',
    ]);
  });
});

describe('GameScreen moves in coach texts', () => {
  it('should preview a game move of the summary while it is hovered', async () => {
    const card = await openSummary('You opened with 1.e4 as usual.');
    const move = within(card).getByRole('button', { name: '1.e4' });
    await current!.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'e5' }));

    await current!.user.hover(move);
    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
    const hovered = currentMove();
    await current!.user.unhover(move);

    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e5']));
    expect([hovered, currentMove()]).toEqual(['e4', 'e5']);
  });

  it('should preview a game move of the summary while it has the keyboard focus', async () => {
    const card = await openSummary('You opened with 1.e4 as usual.');
    const move = within(card).getByRole('button', { name: '1.e4' });
    await current!.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'e5' }));

    act(() => move.focus());
    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
    const focused = currentMove();
    act(() => move.blur());

    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e5']));
    expect([focused, currentMove()]).toEqual(['e4', 'e5']);
  });

  it('should keep the position of a clicked game move', async () => {
    const card = await openSummary('You opened with 1.e4 as usual.');
    const move = within(card).getByRole('button', { name: '1.e4' });

    await current!.user.click(move);
    await current!.user.unhover(move);

    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
    expect(currentMove()).toBe('e4');
  });

  it('should show a clicked game move at once without replaying the moves before it', async () => {
    const card = await openSummary('It went 1.e4 e5 2.Bc4 quickly.');
    await current!.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'e4' }));
    await waitFor(() => expect(squaresHeld('c4', 'e5', 'e7', 'f1')).toEqual(['e7', 'f1']));
    const move = within(card).getByRole('button', { name: '2.Bc4' });

    await current!.user.click(move);
    await current!.user.unhover(move);
    // halfway through the first step of a replay
    await act(() => new Promise((resolve) => setTimeout(resolve, STEP_MS / 2)));

    expect(squaresHeld('c4', 'e5', 'e7', 'f1')).toEqual(['c4', 'e5']);
  });

  it('should preview each game move that follows a numbered one', async () => {
    const card = await openSummary('It went 1.e4 e5 2.Bc4 quickly.');
    const shown: (string | null | undefined)[] = [];

    for (const name of ['1.e4', 'e5', '2.Bc4']) {
      await current!.user.hover(within(card).getByRole('button', { name }));
      shown.push(currentMove());
    }

    expect(shown).toEqual(['e4', 'e5', 'Bc4??']);
  });

  it('should preview a game move of a coach explanation', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ explanations: [{ ply: 2, status: 'done', text: 'It all began with 1.e4 there.' }] }),
    );
    await current!.user.click(await mistake(/2\. Bc4/));

    await current!.user.hover(screen.getByRole('button', { name: '1.e4' }));

    expect(currentMove()).toBe('e4');
  });

  it('should preview a game move of a coach answer', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    api.overrideRoute('GET', '/api/games/:gameId/chat', () =>
      Response.json([{ role: 'coach', ply: 0, text: 'Start with 1.e4 again.', createdAt: '2026-11-29T10:00:00.000Z' }]),
    );
    const conversation = await screen.findByRole('list', { name: 'Conversation' });

    await current!.user.hover(within(conversation).getByRole('button', { name: '1.e4' }));

    expect(currentMove()).toBe('e4');
  });

  it('should leave a move without a number as plain text', async () => {
    const card = await openSummary('Bc4 was too slow.');

    expect([
      within(card).getByText('Bc4 was too slow.').textContent,
      within(card).queryByRole('button', { name: 'Bc4' }),
    ]).toEqual(['Bc4 was too slow.', null]);
  });
});

describe('GameScreen variations in coach texts', () => {
  const SQUARES = ['b5', 'c4', 'c6', 'f1', 'f3', 'g1'];

  it('should preview a suggested variation from the position before it', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 3.Bb5 instead.');
    const shown: string[][] = [];

    for (const name of ['2.Nf3', 'Nc6', '3.Bb5']) {
      const move = within(card).getByRole('button', { name });
      await current!.user.hover(move);
      await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['b5', 'c6', 'f3']));
      shown.push(squaresHeld(...SQUARES));
      await current!.user.unhover(move);
    }

    expect(shown).toEqual([
      ['b5', 'c6', 'f3'],
      ['b5', 'c6', 'f3'],
      ['b5', 'c6', 'f3'],
    ]);
  });

  it('should preview the best line of a mistake as a variation', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    await current!.user.click(await mistake(/2\. Bc4/));

    await current!.user.hover(screen.getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));
  });

  it('should mark no move of the list while a variation is previewed', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 instead.');
    await current!.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'e5' }));

    await current!.user.hover(within(card).getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));
    expect(currentMove()).toBe(undefined);
  });

  it('should keep a clicked variation until a ply is picked', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 instead.');
    const move = within(card).getByRole('button', { name: '2.Nf3' });
    await current!.user.click(move);
    await current!.user.unhover(move);
    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));

    await current!.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'e4' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['f1', 'g1']));
    expect(currentMove()).toBe('e4');
  });

  it('should list a clicked variation in the move list', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 instead.');

    await current!.user.click(within(card).getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(variationMoves()).toEqual(['2.Nf3', 'Nc6']));
    expect(currentMove()).toBe('Nc6');
  });

  it('should keep a variation going across bold markers', async () => {
    const card = await openSummary('Try **2.Nf3** Nc6 3.Bb5 instead.');

    await current!.user.hover(within(card).getByRole('button', { name: '3.Bb5' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['b5', 'c6', 'f3']));
  });

  it('should end a variation at its first illegal move', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 3.Qxh7 instead.');

    await current!.user.hover(within(card).getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));
    expect(within(card).queryByRole('button', { name: '3.Qxh7' })).toBeNull();
  });

  it('should leave an illegal numbered move as plain text', async () => {
    const card = await openSummary('Not 2.Qxh7 at all.');

    expect(within(card).queryByRole('button', { name: '2.Qxh7' })).toBeNull();
  });
});

describe('GameScreen chat', () => {
  async function openAnalysedGame() {
    const api = await inProcessApi({
      gameSources: [
        fakeGameSource('lichess', [playedGame('lichess', 'g1', ['e4', 'e5', 'Nf3'], { playedAt: gameDay(28) })]),
      ],
    });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    await api.seed.syncGames();
    await api.server.worker.runUntilIdle();
    current = renderApp(routes.game('lichess:g1'));
    return api;
  }

  it('should ask about the position on the board and show the answer under the question', async () => {
    const api = await openAnalysedGame();
    await current!.user.click(await screen.findByRole('button', { name: 'e5' }));

    await current!.user.type(screen.getByRole('textbox', { name: 'Ask your coach' }), 'why is this a mistake?');
    await current!.user.click(screen.getByRole('button', { name: 'Send' }));

    const conversation = await screen.findByRole('list', { name: 'Conversation' });
    expect(
      within(conversation)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['after 1… e5 · why is this a mistake?', 'Coach answer 2']);
    expect(api.requestsTo('POST', '/api/games/:gameId/chat').map((request) => request.body)).toEqual([
      { question: 'why is this a mistake?', ply: 2 },
    ]);
  });

  it('should ask the coach about the game position a variation starts from', async () => {
    boardGestures();
    const api = await openAnalysedGame();
    await current!.user.click(await screen.findByRole('button', { name: 'e5' }));
    await playInTurn(['d2', 'd4']);
    const chat = screen.getByRole('textbox', { name: 'Ask your coach' });
    const placeholder = chat.getAttribute('placeholder');

    await current!.user.type(chat, 'why?');
    await current!.user.click(screen.getByRole('button', { name: 'Send' }));

    expect(placeholder).toBe('Ask about the game after 1…e5 (not the variation)');
    await waitFor(() =>
      expect(api.requestsTo('POST', '/api/games/:gameId/chat').map((request) => request.body)).toEqual([
        { question: 'why?', ply: 2 },
      ]),
    );
  });

  it('should ask about the position shown outside a variation', async () => {
    await openAnalysedGame();

    await current!.user.click(await screen.findByRole('button', { name: 'e5' }));

    expect(screen.getByRole('textbox', { name: 'Ask your coach' }).getAttribute('placeholder')).toBe(
      'Ask about the position after 1… e5',
    );
  });

  it('should say when the coach fails to answer', async () => {
    const api = await openAnalysedGame();
    api.failRoute('POST', '/api/games/:gameId/chat', 503, { error: 'The coach took too long to answer' });

    await current!.user.type(await screen.findByRole('textbox', { name: 'Ask your coach' }), 'why?');
    await current!.user.click(screen.getByRole('button', { name: 'Send' }));

    expect((await screen.findByRole('alert')).textContent).toBe('The coach took too long to answer');
  });
});

let current: ReturnType<typeof renderApp> | undefined;

/** An analysed game with an available coach whose texts are done. */
function coach(overrides: object = {}) {
  return aGameAnalysis({
    coach: {
      availability: 'available',
      status: 'done',
      summary: 'You missed **Nf3**.\n\n- slow down',
      explanations: [],
      ...overrides,
    },
  });
}

/** Opens the game with `summary` as the coach's and gives the "AI coach" section. */
async function openSummary(summary: string): Promise<HTMLElement> {
  await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach({ summary }));
  return (await screen.findByRole('heading', { name: 'AI coach' })).closest('section')!;
}

async function openGame(
  game: ReturnType<typeof aGameListItem>,
  route = routes.game(game.gameId),
  analysis = aGameAnalysis({ status: 'none', result: undefined }),
) {
  const api = await inProcessApi();
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  api.overrideRoute('GET', '/api/games', () => Response.json([game]));
  api.overrideRoute('GET', '/api/games/:gameId/analysis', () => Response.json(analysis));
  api.overrideRoute('POST', '/api/games/:gameId/analysis', () => Response.json({ status: 'queued' }, { status: 202 }));
  current = renderApp(route);
  return api;
}

async function mistake(name: RegExp) {
  return within(await screen.findByRole('list', { name: 'Mistakes' })).getByRole('button', { name });
}

function currentMove(): string | null | undefined {
  const moves = screen.getByRole('list', { name: 'Moves' });
  return moves.querySelector('[aria-current="step"]')?.textContent;
}

/** Opens `aGameListItem()` with its analysis and shows the game position after `san`. */
async function openAt(san: string, analysis = scoredAnalysis()) {
  const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), analysis);
  await current!.user.click(await screen.findByRole('button', { name: san }));
  await waitFor(() => expect(currentMove()?.startsWith(san)).toBe(true));
  return api;
}

/** Plays each move on the board once the one before is in the variation. */
async function playInTurn(...moves: [string, string][]) {
  for (const [index, [from, to]] of moves.entries()) {
    await moveOnBoard(from, to, () => expect(variationMoves()).toHaveLength(index + 1));
  }
}

/** Repeats the gesture until `played` passes: the board ignores one made before it takes moves again. */
async function moveOnBoard(from: string, to: string, played: () => void) {
  await waitFor(() => {
    try {
      played();
    } catch (error) {
      playOnBoard(from, to);
      throw error;
    }
  });
}

/** The engine's answers: five lines after 1.e4, one after 1…c5 and after 2.Bc4, none elsewhere. */
function searched(epd: string) {
  const lines: Record<string, readonly [number, string][]> = {
    [epdAfter('1.e4')]: [
      [10, 'e7e5'],
      [20, 'c7c5 g1f3 d7d6'],
      [30, 'e7e6'],
      [40, 'c7c6'],
      [50, 'd7d5'],
    ],
    [epdAfter('1.e4 c5')]: [[70, 'g1f3']],
    [epdAfter('1.e4 e5 2.Bc4')]: [[60, 'b8c6']],
  };
  const info = (lines[epd] ?? []).map(
    ([cp, pv], index) => `info depth 18 multipv ${index + 1} score cp ${cp} pv ${pv}`,
  );
  return { info, bestMove: lines[epd]?.[0]?.[1].split(' ')[0] ?? '(none)' };
}

/** The engine lines, once the first one reads `first`. */
async function engineLines(first: string): Promise<(string | null)[]> {
  const buttons = () => within(screen.getByRole('list', { name: 'Engine lines' })).getAllByRole('button');
  await waitFor(() => expect(buttons()[0]?.textContent).toBe(first));
  return buttons().map((button) => button.textContent);
}

/** The name of the engine line reading `text`, once it is on screen. */
async function engineLineAt(text: string): Promise<string> {
  await waitFor(() => within(screen.getByRole('list', { name: 'Engine lines' })).getByRole('button', { name: text }));
  return text;
}

function evaluation(): string | null {
  return screen.getByRole('meter', { name: 'Engine evaluation' }).getAttribute('aria-valuetext');
}

async function press(name: string) {
  await current!.user.click(screen.getByRole('button', { name }));
}

/** `aGameAnalysis()` with scores and the line after Nf3. */
function scoredAnalysis() {
  const { result } = aGameAnalysis();
  const scores = [{ cp: 30 }, { cp: 20 }, { cp: -67 }, { cp: -116 }];
  return aGameAnalysis({
    result: {
      ...result!,
      positions: result!.positions.map((position, index) => ({
        ...position,
        score: scores[index]!,
        ...(index === 2 && { pv: ['g1f3', 'b8c6'] as Uci[] }),
      })),
    },
  });
}

/** `aGameAnalysis()` where 1…e5 is a mistake too. */
function opponentMistake() {
  const { result } = scoredAnalysis();
  return aGameAnalysis({
    result: {
      ...result!,
      moves: result!.moves.map((move, index) => (index === 1 ? { ...move, classification: 'mistake' } : move)),
    },
  });
}

function verdict(): (string | null)[] {
  return within(screen.getByLabelText('Verdict'))
    .getAllByRole('paragraph')
    .map((line) => line.textContent);
}

function variationMoves(): (string | null)[] {
  return within(screen.getByRole('listitem', { name: 'Variation' }))
    .getAllByRole('button')
    .map((button) => button.textContent);
}

/** Of `squares`, those holding a piece, sorted. */
function squaresHeld(...squares: string[]): string[] {
  const held = new Set(
    [...document.querySelectorAll('cg-board piece')].map((piece) => String(Reflect.get(piece, 'cgKey'))),
  );
  return squares.filter((square) => held.has(square)).toSorted();
}
