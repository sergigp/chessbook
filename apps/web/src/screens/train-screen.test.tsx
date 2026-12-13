import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { START_EPD } from '@chessbook/domain/chess/epd';
import { playUci } from '@chessbook/domain/chess/position';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import type { TrainPuzzle } from '@chessbook/domain/train/train-puzzle';
import { stockfishEngine } from '../adapters/stockfish-engine';
import { routes } from '../routes';
import { runFakeTime, useFakeTime } from '../test-support/fake-time';
import { FakeWorker } from '../test-support/fake-worker';
import { boardGestures, playOnBoard } from '../test-support/board';
import { epdAfter, explorerPosition, playedGame, trainOverview, trainPuzzle } from '../test-support/factories';
import { inProcessApi, parseMoves, requestsInFlight } from '../test-support/in-process-api';
import { renderApp, renderScreen } from '../test-support/render';
import { TrainScreen } from './train-screen';

describe('TrainScreen', () => {
  it('should show the analysis progress and the positions ready', async () => {
    const api = await inProcessApi({
      gameSources: gamesOf(deviation('g1'), playedGame('lichess', 'g2', ['e4', 'c5'])),
    });
    await seedDeviation(api);
    renderScreen(<TrainScreen />, { route: routes.train() });

    const progress = await screen.findByText('Analysed 1/2 games');

    expect({
      progress: progress.textContent,
      ready: screen.getByText('1 position ready').textContent,
      streak: screen.getByText('Streak: 0').textContent,
      start: screen.getByRole('button', { name: 'Start training' }).hasAttribute('disabled'),
    }).toEqual({ progress: 'Analysed 1/2 games', ready: '1 position ready', streak: 'Streak: 0', start: false });
  });

  it('should show the train overview under the My games tabs', async () => {
    await inProcessApi();
    renderApp(routes.train());

    await screen.findByText('No games to train on yet');
    const tabs = screen.getByRole('navigation', { name: 'My games sections' });
    expect(
      within(tabs)
        .getByRole('link', { name: /^Train/ })
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('should show when every recent game is analysed', async () => {
    const api = await inProcessApi({ gameSources: gamesOf(deviation('g1')) });
    await seedDeviation(api);
    renderScreen(<TrainScreen />, { route: routes.train() });

    expect(await screen.findByText('All 1 recent games analysed')).toBeDefined();
  });

  it('should not start training if no position is ready', async () => {
    const api = await inProcessApi();
    api.overrideRoute('GET', '/api/train/overview', () => Response.json(trainOverview({ duePuzzles: 0 })));
    renderScreen(<TrainScreen />, { route: routes.train() });

    await screen.findByText('0 positions ready');

    expect(screen.getByRole('button', { name: 'Start training' }).hasAttribute('disabled')).toEqual(true);
  });

  it('should show an error if the overview fails to load', async () => {
    const api = await inProcessApi();
    api.failRoute('GET', '/api/train/overview', 500);
    renderScreen(<TrainScreen />, { route: routes.train() });

    expect((await screen.findByRole('alert')).textContent).toEqual('Server error');
  });

  it('should link to the Games tab if there are no games', async () => {
    await inProcessApi();
    const view = renderScreen(<TrainScreen />, { route: routes.train(), routes: { '/games': <p>Games</p> } });

    await screen.findByText('No games to train on yet');
    await view.user.click(screen.getByRole('link', { name: 'Go to My games' }));

    expect(view.location().pathname).toEqual(routes.games());
  });

  describe('playing a position', () => {
    beforeEach(() => boardGestures());
    afterEach(() => FakeWorker.reset());

    it("should start from the opponent's last move and ask for a good move", async () => {
      await startTraining([trainPuzzle(), trainPuzzle(), trainPuzzle()]);

      await screen.findByText('Find a good move');
      await waitFor(() => expect(lastMoveSquares()).toEqual(['e5', 'e7']));

      expect({
        position: screen.getByText('Position 1 of 3').textContent,
        pawns: pieceSquares()
          .filter((square) => square.startsWith('e'))
          .toSorted(),
        alert: screen.queryByRole('alert'),
        next: screen.queryByRole('button', { name: 'Next position' }),
      }).toEqual({ position: 'Position 1 of 3', pawns: ['e1', 'e4', 'e5', 'e8'], alert: null, next: null });
    });

    it("should show the position before the opponent's move first", async () => {
      await startTraining([trainPuzzle()]);
      await screen.findByText('Position 1 of 1');
      await waitFor(() => expect(ePawns()).toEqual(['e1', 'e4', 'e7', 'e8']));

      await screen.findByText('Find a good move');
      await waitFor(() => expect(lastMoveSquares()).toEqual(['e5', 'e7']));

      expect(ePawns()).toEqual(['e1', 'e4', 'e5', 'e8']);
    });

    it('should go back to before my move once a position ends', async () => {
      await startTraining([trainPuzzle()]);
      await play('g1', 'f3');
      await screen.findByText('Best');
      // the board takes my move back after the grade shows
      await waitFor(() => expect(knightSquares()).toEqual(['g1']));
    });

    it('should grade a checkmating move best for either side', async () => {
      const whiteMates = trainPuzzle({
        id: epdAfter('1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6'),
        line: parseMoves('1.e4 e5 2.Qh5 Nc6 3.Bc4 Nf6'),
        solution: ['c4f7'],
        bestScores: [{ cp: 500 }],
        knownMoves: [],
      });
      const blackMates = trainPuzzle({
        id: epdAfter('1.f3 e5 2.g4'),
        mySide: 'black',
        line: parseMoves('1.f3 e5 2.g4'),
        solution: ['b8c6'],
        bestScores: [{ cp: -50 }],
        knownMoves: [],
      });
      const { api, view } = await startTraining([whiteMates, blackMates]);

      await play('h5', 'f7');
      await screen.findByText('Best');
      await view.user.click(screen.getByRole('button', { name: 'Next position' }));
      await play('d8', 'h4');

      await screen.findByText('Best');
      await waitFor(() =>
        expect(answers(api)).toEqual([
          { puzzleId: whiteMates.id, grade: 'best' },
          { puzzleId: blackMates.id, grade: 'best' },
        ]),
      );
    });

    it('should grade a stalemating move as a drawn position', async () => {
      const loyd = '1.e3 a5 2.Qh5 Ra6 3.Qxa5 h5 4.h4 Rah6 5.Qxc7 f6 6.Qxd7+ Kf7 7.Qxb7 Qd3 8.Qxb8 Qh7 9.Qxc8 Kg6';
      const puzzle = trainPuzzle({
        id: epdAfter(loyd),
        line: parseMoves(loyd),
        solution: ['c8d7'],
        bestScores: [{ cp: 30 }],
        knownMoves: [],
      });
      const { api } = await startTraining([puzzle]);

      await play('c8', 'e6');

      await screen.findByText('Good');
      await waitFor(() => expect(answers(api)).toEqual([{ puzzleId: puzzle.id, grade: 'good' }]));
    });

    it('should grade the solution move best and send the answer', async () => {
      const { api } = await startTraining([trainPuzzle()]);

      await play('g1', 'f3');

      await screen.findByText('Best');
      await waitFor(() => expect(answers(api)).toEqual([{ puzzleId: epdAfter('1.e4 e5'), grade: 'best' }]));
    });

    it('should grade a known alternative good', async () => {
      vi.stubGlobal('Worker', class extends FakeWorker {});
      await startTraining([trainPuzzle({ knownMoves: [{ uci: 'b1c3', score: { cp: 20 } }] })]);

      await play('b1', 'c3');

      await screen.findByText('Good');
      expect(sent().filter((command) => command === 'go depth 12')).toEqual([]);
    });

    it('should check an unknown move with the engine', async () => {
      vi.stubGlobal('Worker', class extends FakeWorker {});
      await startTraining([trainPuzzle()]);

      await play('d2', 'd4');
      await screen.findByText('Checking your move…');
      await searchStarted();
      act(() => {
        emit('info depth 12 score cp 20 pv e5d4');
        emit('bestmove e5d4');
      });

      await screen.findByText('Inaccuracy');
      // the explanation's search starts in an effect after the grade shows
      await waitFor(() =>
        expect(sent().filter((command) => command.startsWith('go'))).toEqual(['go depth 12', 'go depth 16']),
      );
    });

    it('should take back an unknown move without the engine', async () => {
      const { api } = await startTraining([trainPuzzle()]);

      await play('d2', 'd4');

      await screen.findByText("This move can't be checked here, try another one");
      await waitFor(() => expect(pieceSquares()).toContain('d2'));
      expect({
        alert: screen.getByRole('alert').textContent,
        prompt: screen.getByText('Find a good move').textContent,
        answers: answers(api),
      }).toEqual({
        alert: "This move can't be checked here, try another one",
        prompt: 'Find a good move',
        answers: [],
      });
    });

    it('should grade a wrong opening move as a mistake and show my repertoire move', async () => {
      await startTraining([trainPuzzle({ kind: 'opening', repertoireUcis: ['g1f3'], bestScores: [], knownMoves: [] })]);

      await play('f1', 'c4');

      await screen.findByText('Mistake');
      expect(screen.getByText('Your repertoire: Nf3')).toBeDefined();
    });
  });

  describe('forcing lines', () => {
    beforeEach(() => boardGestures());
    afterEach(() => FakeWorker.reset());

    const forcing = () =>
      trainPuzzle({
        solution: ['g1f3', 'b8c6', 'f1b5'],
        bestScores: [{ cp: 50 }, { cp: 60 }],
        knownMoves: [{ uci: 'b1c3', score: { cp: 20 } }],
      });

    it('should play the reply and ask the next move of a forcing line', async () => {
      const { api } = await startTraining([forcing()]);

      await play('g1', 'f3');
      await replyShown();
      const early = { answers: answers(api), alert: screen.queryByRole('alert') };
      await play('f1', 'b5');

      await screen.findByText('Best');
      await waitFor(() => expect(answers(api)).toEqual([{ puzzleId: epdAfter('1.e4 e5'), grade: 'best' }]));
      expect(early).toEqual({ answers: [], alert: null });
    });

    it("should not grade a later move by the position's known scores", async () => {
      const { api } = await startTraining([forcing()]);

      await play('g1', 'f3');
      await replyShown();
      await play('b1', 'c3');

      await screen.findByText("This move can't be checked here, try another one");
      await waitFor(() => expect(pieceSquares()).toContain('b1'));
      expect({ alert: screen.getByRole('alert').textContent, answers: answers(api) }).toEqual({
        alert: "This move can't be checked here, try another one",
        answers: [],
      });
    });

    it('should fail a forcing line at the first wrong move', async () => {
      vi.stubGlobal('Worker', class extends FakeWorker {});
      const { api } = await startTraining([forcing()]);

      await play('g1', 'f3');
      await replyShown();
      await play('a2', 'a3');
      await screen.findByText('Checking your move…');
      await searchStarted();
      act(() => {
        // black to move: +3 for black
        emit('info depth 12 score cp 300 pv d7d5');
        emit('bestmove d7d5');
      });

      await screen.findByText('Mistake');
      await waitFor(() => expect(answers(api)).toEqual([{ puzzleId: epdAfter('1.e4 e5'), grade: 'mistake' }]));
      await waitFor(() => expect(squaresHeld('a2', 'a3', 'b8', 'c6')).toEqual(['a2', 'c6']));

      expect(screen.getByText(/^Best move:/).textContent).toEqual('Best move: Bb5');
    });

    it('should end a forcing line solved on an accepted alternative move', async () => {
      const { api } = await startTraining([forcing()]);

      await play('b1', 'c3');

      await screen.findByText('Good');
      await waitFor(() => expect(answers(api)).toEqual([{ puzzleId: epdAfter('1.e4 e5'), grade: 'good' }]));
    });
  });

  describe('feedback and session flow', () => {
    beforeEach(() => boardGestures());

    it('should show the best move and the game after a position', async () => {
      await startTraining([trainPuzzle()]);

      await play('g1', 'f3');

      await screen.findByText('Best');
      expect({
        best: screen.getByText('Best move: Nf3').textContent,
        game: screen.getByText(/In the game you played/).textContent,
      }).toEqual({
        best: 'Best move: Nf3',
        game: expect.stringMatching(/^In the game you played Ke2 vs rival \(1490\) · Nov 28.* · blitz$/) as unknown,
      });
    });

    it('should update the streak after each answer', async () => {
      await startTraining([trainPuzzle(), trainPuzzle()], 4);
      screen.getByText('Streak: 4');

      await play('g1', 'f3');

      expect(await screen.findByText('Streak: 1')).toBeDefined();
    });

    it('should summarise the session and train again', async () => {
      const { api, view } = await startTraining([trainPuzzle(), trainPuzzle(), trainPuzzle()]);
      for (const [from, to] of [
        ['g1', 'f3'],
        ['g1', 'f3'],
        ['e1', 'e2'],
      ] as const) {
        await play(from, to);
        await view.user.click(await screen.findByRole('button', { name: 'Next position' }));
      }

      await screen.findByText('Solved 2 of 3');
      await view.user.click(screen.getByRole('button', { name: 'Train again' }));

      expect(await screen.findByText('Position 1 of 3')).toBeDefined();
      expect({
        sessions: api.requestsTo('POST', '/api/train/sessions').map((request) => request.path),
        answers: answers(api),
      }).toEqual({
        sessions: ['/api/train/sessions', '/api/train/sessions'],
        answers: [
          { puzzleId: epdAfter('1.e4 e5'), grade: 'best' },
          { puzzleId: epdAfter('1.e4 e5'), grade: 'best' },
          { puzzleId: epdAfter('1.e4 e5'), grade: 'mistake' },
        ],
      });
    });

    it('should mark each position solved or failed as the session goes', async () => {
      const { view } = await startTraining([trainPuzzle(), trainPuzzle(), trainPuzzle()]);
      await play('g1', 'f3');
      await view.user.click(await screen.findByRole('button', { name: 'Next position' }));
      const second = sessionProgress();

      await play('e1', 'e2');
      await screen.findByText('Mistake');

      expect([second, sessionProgress()]).toEqual([
        {
          pips: ['Position 1: solved', 'Position 2: current', 'Position 3: to do'],
          counts: '1 done · 1 solved · 0 failed',
        },
        {
          pips: ['Position 1: solved', 'Position 2: failed', 'Position 3: to do'],
          counts: '2 done · 1 solved · 1 failed',
        },
      ]);
    });

    it('should mark the pip of the position being trained as the current step', async () => {
      const { view } = await startTraining([trainPuzzle(), trainPuzzle(), trainPuzzle()]);
      await play('g1', 'f3');

      await view.user.click(await screen.findByRole('button', { name: 'Next position' }));
      await screen.findByText('Find a good move');

      expect(
        within(screen.getByRole('list', { name: 'Session progress' }))
          .getAllByRole('listitem')
          .map((pip) => pip.getAttribute('aria-current')),
      ).toEqual([null, 'step', null]);
    });

    it('should summarise accuracy, results per kind and best run', async () => {
      const { view } = await startTraining([trainPuzzle(), trainPuzzle(), trainPuzzle({ kind: 'ordinary' })]);
      for (const [from, to] of [
        ['g1', 'f3'],
        ['g1', 'f3'],
        ['e1', 'e2'],
      ] as const) {
        await play(from, to);
        await view.user.click(await screen.findByRole('button', { name: 'Next position' }));
      }

      await screen.findByRole('heading', { name: 'Solved 2 of 3' });

      expect({
        accuracy: screen.getByText(/^Accuracy/).textContent,
        kinds: within(screen.getByRole('list', { name: 'Results per kind' }))
          .getAllByRole('listitem')
          .map((item) => item.textContent),
        run: screen.getByText(/^Best run/).textContent,
        pips: sessionProgress().pips,
      }).toEqual({
        accuracy: 'Accuracy 67%',
        kinds: ['Blunders 2/2', 'Ordinary 0/1'],
        run: 'Best run 2',
        pips: ['Position 1: solved', 'Position 2: solved', 'Position 3: failed'],
      });
    });

    it('should go back to the overview after the summary', async () => {
      const { view } = await startTraining([trainPuzzle()]);
      await play('g1', 'f3');
      await view.user.click(await screen.findByRole('button', { name: 'Next position' }));

      await view.user.click(await screen.findByRole('button', { name: 'Back to Train' }));

      expect(await screen.findByRole('button', { name: 'Start training' })).toBeDefined();
    });

    it('should show an error if the session fails to start', async () => {
      const api = await inProcessApi();
      api.overrideRoute('GET', '/api/train/overview', () => Response.json(trainOverview({ duePuzzles: 1 })));
      api.failRoute('POST', '/api/train/sessions', 500);
      const view = renderScreen(<TrainScreen />, { route: routes.train() });

      await view.user.click(await screen.findByRole('button', { name: 'Start training' }));

      expect((await screen.findByRole('alert')).textContent).toEqual('Server error');
    });
  });

  describe('full-screen session', () => {
    it('should train without the My games header', async () => {
      const api = await inProcessApi();
      api.overrideRoute('GET', '/api/train/overview', () => Response.json(trainOverview({ duePuzzles: 1 })));
      api.overrideRoute('POST', '/api/train/sessions', () => Response.json({ streak: 0, puzzles: [trainPuzzle()] }));
      const view = renderApp(routes.train());

      await view.user.click(await screen.findByRole('button', { name: 'Start training' }));

      await screen.findByText('Position 1 of 1');
      expect({
        panel: screen.getByRole('heading', { name: 'Train' }).textContent,
        header: screen.queryByRole('heading', { name: 'My games' }),
        tabs: screen.queryByRole('navigation', { name: 'My games sections' }),
      }).toEqual({ panel: 'Train', header: null, tabs: null });
    });

    it('should go back to the overview from a session', async () => {
      const { view } = await startTraining([trainPuzzle()]);

      await view.user.click(await screen.findByRole('button', { name: 'Back' }));

      expect(await screen.findByRole('button', { name: 'Start training' })).toBeDefined();
      expect(screen.getByRole('heading', { name: 'My games' })).toBeDefined();
    });
  });

  describe('mistake explanation', () => {
    beforeEach(() => boardGestures());
    afterEach(() => FakeWorker.reset());

    it('should show my move and the best move scores after a failed position', async () => {
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');

      expect(await screen.findByText('Your move Ke2: -2.00 · Best Nf3: +0.50')).toBeDefined();
    });

    it('should show the engine refutation of a failed move', async () => {
      stubEngine(explaining());
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');

      await screen.findByText('Refutation: 2…d5 3.exd5 Qxd5');
      await waitFor(() => expect(screen.queryByText('Analysing your move…')).toBeNull());
      expect({
        show: screen.getByRole('button', { name: 'Show on board' }).textContent,
        searches: sent().filter((command) => command.startsWith('go') || command.startsWith('position')),
      }).toEqual({
        show: 'Show on board',
        searches: [
          `position fen ${epdAfter('1.e4 e5 2.Ke2')} 0 1`,
          'go depth 16',
          `position fen ${epdAfter('1.e4 e5')} 0 1`,
          'go depth 16',
          `position fen ${epdAfter('1.e4 e5')} 0 1`,
          'go depth 18',
        ],
      });
    });

    it('should say the move is being analysed until the refutation is found', async () => {
      stubEngine();
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');
      await screen.findByText('Analysing your move…');
      await searchStarted();
      const before = {
        scores: screen.getByText(/^Your move Ke2/).textContent,
        next: screen.getByRole('button', { name: 'Next position' }).textContent,
        refutation: screen.queryByText(/^Refutation:/),
      };
      act(() => {
        emit('info depth 16 score cp 200 pv d7d5 e4d5 d8d5');
        emit('bestmove d7d5');
      });

      await screen.findByText('Refutation: 2…d5 3.exd5 Qxd5');
      expect(before).toEqual({
        scores: 'Your move Ke2: -2.00 · Best Nf3: +0.50',
        next: 'Next position',
        refutation: null,
      });
    });

    it('should show the scores without a refutation if the engine cannot run', async () => {
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');

      await screen.findByText('Your move Ke2: -2.00 · Best Nf3: +0.50');
      expect({
        analysing: screen.queryByText('Analysing your move…'),
        refutation: screen.queryByText(/^Refutation:/),
        show: screen.queryByRole('button', { name: 'Show on board' }),
      }).toEqual({ analysing: null, refutation: null, show: null });
    });

    it('should not explain a solved position', async () => {
      stubEngine(explaining());
      await startTraining([trainPuzzle()]);

      await play('g1', 'f3');

      await screen.findByText('Best');
      expect(explanationShown()).toEqual({ scores: null, analysing: null, refutation: null, searches: [] });
    });

    it('should not explain a failed opening position', async () => {
      stubEngine(explaining());
      await startTraining([trainPuzzle({ kind: 'opening', repertoireUcis: ['g1f3'], bestScores: [], knownMoves: [] })]);

      await play('e1', 'e2');

      await screen.findByText('Mistake');
      expect(explanationShown()).toEqual({ scores: null, analysing: null, refutation: null, searches: [] });
    });
  });

  describe('mistake reason', () => {
    beforeEach(() => boardGestures());
    afterEach(() => FakeWorker.reset());

    it('should say a failed move loses a piece', async () => {
      stubEngine(explaining('cp 300 pv b8a6 g1f3'));
      await startTraining([trainPuzzle({ knownMoves: [{ uci: 'f1a6', score: { cp: -300 } }] })]);

      await play('f1', 'a6');

      expect(await screen.findByText('Loses a bishop')).toBeDefined();
    });

    it('should give the reason only once the best line is found', async () => {
      stubEngine();
      await startTraining([trainPuzzle({ knownMoves: [{ uci: 'f1a6', score: { cp: -300 } }] })]);
      await play('f1', 'a6');
      const searches = () => sent().filter((command) => command.startsWith('go'));
      await waitFor(() => expect(searches()).toHaveLength(1));
      act(() => emit('info depth 16 score cp 300 pv b8a6 g1f3'));
      act(() => emit('bestmove b8a6'));
      await waitFor(() => expect(searches()).toHaveLength(2));
      const early = screen.queryByText('Loses a bishop');

      act(() => emit('info depth 16 score cp 50 pv g1f3'));
      act(() => emit('bestmove g1f3'));

      expect({ early, late: (await screen.findByText('Loses a bishop')).textContent }).toEqual({
        early: null,
        late: 'Loses a bishop',
      });
    });

    it('should say a failed move allows mate', async () => {
      stubEngine(explaining('mate 2 pv d8h4'));
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');

      expect(await screen.findByText('Allows mate in 2')).toBeDefined();
    });

    it('should say a failed move missed a mate', async () => {
      stubEngine(explaining());
      await startTraining([trainPuzzle({ bestScores: [{ mate: 3 }] })]);

      await play('e1', 'e2');

      expect(await screen.findByText('Missed mate in 3')).toBeDefined();
    });

    it('should say a failed move missed winning material', async () => {
      const epd = epdAfter('1.e4 d5');
      stubEngine((searched) => ({
        info: [`info depth 16 score ${searched === epd ? 'cp 100 pv e4d5' : 'cp 200 pv g8f6'}`],
        bestMove: searched === epd ? 'e4d5' : 'g8f6',
      }));
      await startTraining([
        trainPuzzle({ id: epd, line: parseMoves('1.e4 d5'), solution: ['e4d5'], bestScores: [{ cp: 100 }] }),
      ]);

      await play('e1', 'e2');

      expect(await screen.findByText('Missed winning a pawn')).toBeDefined();
    });

    it('should give no reason if the lines prove none', async () => {
      stubEngine(explaining());
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');

      await screen.findByText('Refutation: 2…d5 3.exd5 Qxd5');
      await waitFor(() => expect(screen.queryByText('Analysing your move…')).toBeNull());
      expect(screen.queryByText(/^(Allows|Missed|Loses) /)).toBeNull();
    });
  });

  describe('analysis board', () => {
    beforeEach(() => boardGestures());
    afterEach(() => FakeWorker.reset());

    it('should show the analysis board as soon as a position is solved', async () => {
      stubEngine();
      await startTraining([trainPuzzle()]);

      await play('g1', 'f3');
      await screen.findByText('Best');
      await waitFor(() => expect(knightSquares()).toEqual(['g1']));

      expect({
        evaluation: screen.getByRole('meter', { name: 'Engine evaluation' }).getAttribute('aria-valuetext'),
        moves: screen.getByText('Starting position').textContent,
        analyse: screen.queryByRole('button', { name: 'Analyse' }),
        close: screen.queryByRole('button', { name: 'Close analysis' }),
      }).toEqual({ evaluation: 'No evaluation', moves: 'Starting position', analyse: null, close: null });
    });

    it('should show the analysis board at the position before a failed move', async () => {
      await startTraining([trainPuzzle()]);

      await play('e1', 'e2');
      await screen.findByText('Mistake');

      await waitFor(() => expect(kingSquares()).toEqual(['e1']));
      expect(screen.getByText('Starting position').textContent).toEqual('Starting position');
    });

    it('should link to the chess.com analysis board at the training position', async () => {
      const epd = epdAfter('1.e4 e5 2.Nf3');
      const puzzle = trainPuzzle({
        id: epd,
        mySide: 'black',
        line: parseMoves('1.e4 e5 2.Nf3'),
        solution: ['b8c6'],
        bestScores: [{ cp: 20 }],
        knownMoves: [],
        game: { ...trainPuzzle().game, source: 'chesscom' },
      });
      await startTraining([puzzle]);

      await play('b8', 'c6');

      const link = await screen.findByRole('link', { name: 'Analyse on Chess.com' });
      expect([link.getAttribute('href'), link.getAttribute('target')]).toEqual([
        'https://www.chess.com/analysis?fen=rnbqkbnr%2Fpppp1ppp%2F8%2F4p3%2F4P3%2F5N2%2FPPPP1PPP%2FRNBQKB1R%20b%20KQkq%20-%200%201&flip=true',
        '_blank',
      ]);
    });

    it('should link to the Lichess analysis board at the training position', async () => {
      await startTraining([trainPuzzle()]);

      await play('g1', 'f3');

      const link = await screen.findByRole('link', { name: 'Analyse on Lichess' });
      expect(link.getAttribute('href')).toBe(
        'https://lichess.org/analysis/standard/rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR_w_KQkq_-_0_1',
      );
    });

    it('should show the refutation on the analysis board', async () => {
      stubEngine(explaining());
      const { view } = await startTraining([trainPuzzle()]);
      await play('e1', 'e2');

      await view.user.click(await screen.findByRole('button', { name: 'Show on board' }));

      await waitFor(() => expect(kingSquares()).toEqual(['e2']));
      expect({ moves: listedMoves(), current: currentMove() }).toEqual({
        moves: ['Ke2', 'd5', 'exd5', 'Qxd5'],
        current: 'Ke2',
      });
    });

    it('should show the refutation over the moves played on the analysis board', async () => {
      stubEngine(explaining());
      const { view } = await startTraining([trainPuzzle()]);
      await play('e1', 'e2');
      await screen.findByText('Mistake');
      await analysisMove('b1', 'c3', 'Nc3');

      await view.user.click(await screen.findByRole('button', { name: 'Show on board' }));

      await waitFor(() => expect(kingSquares()).toEqual(['e2']));
      expect({ moves: listedMoves(), current: currentMove() }).toEqual({
        moves: ['Ke2', 'd5', 'exd5', 'Qxd5'],
        current: 'Ke2',
      });
    });

    it('should go to the next position from the analysis board', async () => {
      stubEngine();
      const { view } = await startTraining([trainPuzzle(), trainPuzzle()]);
      await play('g1', 'f3');
      await screen.findByText('Best');

      await view.user.click(screen.getByRole('button', { name: 'Next position' }));

      await screen.findByText('Find a good move');
      expect({
        position: screen.getByText('Position 2 of 2').textContent,
        evaluation: screen.queryByRole('meter'),
      }).toEqual({ position: 'Position 2 of 2', evaluation: null });
    });
  });

  describe('analysis board moves', () => {
    beforeEach(() => boardGestures());

    it('should play moves for both sides on the analysis board', async () => {
      const { view } = await analyseSolved();

      await analysisMove('b1', 'c3', 'Nc3');
      await analysisMove('b8', 'c6', 'Nc6');
      const played = listedMoves();
      await view.user.keyboard('{ArrowLeft}');

      await waitFor(() => expect(squaresHeld('b1', 'c3', 'b8', 'c6')).toEqual(['b8', 'c3']));
      expect({ played, current: currentMove() }).toEqual({ played: ['Nc3', 'Nc6'], current: 'Nc3' });
    });

    it('should step through the analysis moves with the arrow keys', async () => {
      const { view } = await analyseSolved();
      await analysisMove('b1', 'c3', 'Nc3');
      await analysisMove('b8', 'c6', 'Nc6');
      const shown: (string | null | undefined)[] = [];

      for (const key of ['{ArrowLeft}', '{ArrowLeft}', '{ArrowRight}', '{End}', '{Home}']) {
        await view.user.keyboard(key);
        shown.push(currentMove());
      }

      expect(shown).toEqual(['Nc3', undefined, 'Nc3', 'Nc6', undefined]);
    });

    it('should replace the rest of the line when another move is played', async () => {
      const { view } = await analyseSolved();
      await analysisMove('b1', 'c3', 'Nc3');
      await analysisMove('b8', 'c6', 'Nc6');
      await view.user.keyboard('{Home}');

      await analysisMove('b1', 'c3', 'Nc3');
      const kept = { moves: listedMoves(), current: currentMove() };
      await view.user.keyboard('{Home}');
      await analysisMove('g1', 'f3', 'Nf3');

      expect({ kept, replaced: listedMoves() }).toEqual({
        kept: { moves: ['Nc3', 'Nc6'], current: 'Nc3' },
        replaced: ['Nf3'],
      });
    });

    it('should go to a move clicked in the move list', async () => {
      const { view } = await analyseSolved();
      await analysisMove('b1', 'c3', 'Nc3');
      await analysisMove('b8', 'c6', 'Nc6');

      await view.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'Nc3' }));

      await waitFor(() => expect(squaresHeld('b1', 'c3', 'b8', 'c6')).toEqual(['b8', 'c3']));
      expect(currentMove()).toEqual('Nc3');
    });

    it('should highlight the last move shown on the analysis board', async () => {
      const { view } = await analyseSolved();
      await waitFor(() => expect(lastMoveSquares()).toEqual(['e5', 'e7']));
      await analysisMove('b1', 'c3', 'Nc3');
      await analysisMove('b8', 'c6', 'Nc6');
      await waitFor(() => expect(lastMoveSquares()).toEqual(['b8', 'c6']));

      await view.user.keyboard('{ArrowLeft}');

      await waitFor(() => expect(lastMoveSquares()).toEqual(['b1', 'c3']));
    });

    it('should go back to the training position', async () => {
      const { view } = await analyseSolved();
      await analysisMove('b1', 'c3', 'Nc3');

      await view.user.click(screen.getByRole('button', { name: 'Back to the position' }));

      await waitFor(() => expect(squaresHeld('b1', 'c3')).toEqual(['b1']));
      expect(screen.getByText('Starting position')).toBeDefined();
    });

    it('should draw the best move arrow only at the training position', async () => {
      const { view } = await analyseSolved();
      await waitFor(() => expect(boardArrows()).toEqual(['g1 f3 green']));

      await analysisMove('b1', 'c3', 'Nc3');
      await waitFor(() => expect(boardArrows()).toEqual([]));
      await view.user.keyboard('{Home}');

      await waitFor(() => expect(boardArrows()).toEqual(['g1 f3 green']));
    });
  });

  describe('analysis board engine', () => {
    beforeEach(() => boardGestures());
    afterEach(() => FakeWorker.reset());

    it('should show the evaluation and three engine lines', async () => {
      stubEngine(threeLines);
      await analyseSolved();

      await screen.findByRole('button', { name: '+0.50 2.Nf3 Nc6 3.Bb5' });

      expect({
        lines: engineLines(),
        evaluation: screen.getByRole('meter', { name: 'Engine evaluation' }).getAttribute('aria-valuetext'),
        options: sent().filter((command) => command.startsWith('setoption') || command.startsWith('go')),
      }).toEqual({
        lines: ['+0.50 2.Nf3 Nc6 3.Bb5', '+0.20 2.Nc3 Nf6', '-0.10 2.d4 exd4'],
        evaluation: '+0.50',
        options: ['setoption name MultiPV value 3', 'go depth 18'],
      });
    });

    it('should list the engine lines while the best move changes with depth', async () => {
      const errors = vi.spyOn(console, 'error');
      stubEngine(() => ({
        info: [
          'info depth 17 multipv 1 score cp 50 pv g1f3',
          'info depth 17 multipv 2 score cp 20 pv b1c3',
          'info depth 18 multipv 1 score cp 40 pv b1c3 g8f6',
        ],
        bestMove: 'b1c3',
      }));
      await analyseSolved();

      await screen.findByRole('button', { name: '+0.40 2.Nc3 Nf6' });

      expect({ lines: engineLines(), errors: errors.mock.calls }).toEqual({
        lines: ['+0.40 2.Nc3 Nf6', '+0.20 2.Nc3'],
        errors: [],
      });
    });

    it('should number the engine lines from the move shown', async () => {
      stubEngine(() => ({ info: ['info depth 18 multipv 1 score cp 20 pv g8f6 g1f3'], bestMove: 'g8f6' }));
      await analyseSolved();

      await analysisMove('b1', 'c3', 'Nc3');

      expect(await screen.findByRole('button', { name: '-0.20 2…Nf6 3.Nf3' })).toBeDefined();
    });

    it('should play an engine line when clicked', async () => {
      stubEngine(threeLines);
      const { view } = await analyseSolved();

      await view.user.click(await screen.findByRole('button', { name: '+0.50 2.Nf3 Nc6 3.Bb5' }));

      await waitFor(() => expect(currentMove()).toEqual('Nf3'));
      expect({ moves: listedMoves(), pieces: squaresHeld('g1', 'f3', 'b8', 'c6') }).toEqual({
        moves: ['Nf3', 'Nc6', 'Bb5'],
        pieces: ['b8', 'f3'],
      });
    });

    it("should start the analysis search only after the explanation's searches", async () => {
      stubEngine();
      await startTraining([trainPuzzle()]);
      await play('e1', 'e2');

      await searchStarted();
      const searches = () => sent().filter((command) => command.startsWith('go') || command === 'stop');
      const early = searches();
      act(() => emit('bestmove d7d5'));
      await waitFor(() => expect(searches()).toHaveLength(2));
      act(() => emit('bestmove g1f3'));

      await waitFor(() => expect(searches()).toHaveLength(3));
      expect({ early, all: searches() }).toEqual({
        early: ['go depth 16'],
        all: ['go depth 16', 'go depth 16', 'go depth 18'],
      });
    });

    it('should analyse without the engine', async () => {
      await analyseSolved();

      await analysisMove('b1', 'c3', 'Nc3');

      expect({
        evaluation: screen.queryByRole('meter'),
        note: screen.getByText("The engine can't run in this browser").textContent,
        moves: listedMoves(),
      }).toEqual({ evaluation: null, note: "The engine can't run in this browser", moves: ['Nc3'] });
    });
  });

  describe('common replies', () => {
    beforeEach(() => boardGestures());

    it('should list the common replies of the analysed position', async () => {
      await solveWithReplies({ g1f3: 1200, f1c4: 800, b1c3: 40, d2d4: 30, f2f4: 20, d1h5: 10 });

      const rows = await commonReplies();

      expect({
        rows: rows.map((row) => row.textContent),
        results: within(rows[0]!).getByRole('img').getAttribute('aria-label'),
      }).toEqual({
        rows: ['Nf31,200', 'Bc4800', 'Nc340', 'd430', 'f420'],
        results: 'White wins 100%, draws 0%, Black wins 0%',
      });
    });

    it('should play a common reply on the analysis board', async () => {
      const { api, view } = await solveWithReplies({ g1f3: 1200 });
      api.server.explorer.setLichess(epdAfter('1.e4 e5 2.Nf3'), bandPosition('1.e4 e5 2.Nf3', { b8c6: 700 }));

      await view.user.click(within((await commonReplies())[0]!).getByRole('button'));

      await waitFor(() => expect(squaresHeld('g1', 'f3')).toEqual(['f3']));
      await screen.findByRole('button', { name: /^Nc6/ });
      expect({ moves: listedMoves(), current: currentMove() }).toEqual({ moves: ['Nf3'], current: 'Nf3' });
    });

    it('should hide the common replies if the position has no games', async () => {
      const { api } = await solveWithReplies({});

      await waitFor(() => expect(api.requestsTo('GET', '/api/positions/explorer')).toHaveLength(1));
      await waitFor(() => expect(requestsInFlight()).toBe(0));

      await waitFor(() => expect(screen.queryByText('Looking up common replies…')).toBeNull());
      expect(screen.queryByRole('heading', { name: 'Common replies' })).toBeNull();
    });

    it('should say the common replies are loading while they are pending', async () => {
      const { api, view } = await startTraining([trainPuzzle()]);
      api.server.explorer.setLichess(epdAfter('1.e4 e5'), explorerPosition({ g1f3: 5 }));
      api.failRoute('GET', '/api/positions/explorer', 200, { moves: [], pending: true }, { times: 1 });
      await play('g1', 'f3');
      const loading = (await screen.findByText('Looking up common replies…')).textContent;

      await view.queryClient.invalidateQueries();

      expect([loading, (await commonReplies()).length]).toEqual(['Looking up common replies…', 1]);
      expect(screen.queryByText('Looking up common replies…')).toBeNull();
    });

    it('should show the common replies found so far while more are pending', async () => {
      const { api } = await startTraining([trainPuzzle()]);
      api.server.explorer.setLichess(epdAfter('1.e4 e5'), bandPosition('1.e4 e5', { g1f3: 1200 }));
      api.overrideRoute('GET', '/api/positions/explorer', async (request) => {
        const answer = (await (await api.forward(request)).json()) as object;
        return Response.json({ ...answer, pending: true });
      });
      await play('g1', 'f3');

      const rows = await commonReplies();

      expect({
        rows: rows.map((row) => row.textContent),
        loading: screen.queryByText('Looking up common replies…'),
      }).toEqual({ rows: ['Nf31,200'], loading: null });
    });

    it('should hide the common replies if they cannot be loaded', async () => {
      const { api } = await startTraining([trainPuzzle()]);
      api.failRoute('GET', '/api/positions/explorer', 500, { error: 'explorer down' });
      await play('g1', 'f3');

      await waitFor(() => expect(api.requestsTo('GET', '/api/positions/explorer')).toHaveLength(1));
      await waitFor(() => expect(requestsInFlight()).toBe(0));

      await waitFor(() => expect(screen.queryByText('Looking up common replies…')).toBeNull());
      expect({
        replies: screen.queryByRole('heading', { name: 'Common replies' }),
        analysis: screen.getByRole('heading', { name: 'Analysis' }).textContent,
      }).toEqual({ replies: null, analysis: 'Analysis' });
    });

    it('should keep saying the common replies are loading once the server answers they are pending', async () => {
      const { api } = await startTraining([trainPuzzle()]);
      api.failRoute('GET', '/api/positions/explorer', 200, { moves: [], pending: true });
      await play('g1', 'f3');

      await waitFor(() => expect(api.requestsTo('GET', '/api/positions/explorer')).toHaveLength(1));
      await waitFor(() => expect(requestsInFlight()).toBe(0));

      expect((await screen.findByText('Looking up common replies…')).textContent).toBe('Looking up common replies…');
    });

    it('should list the common replies of the move shown when stepping back on the analysis board', async () => {
      const { api, view } = await solveWithReplies({ g1f3: 1200 });
      api.server.explorer.setLichess(epdAfter('1.e4 e5 2.Nc3'), bandPosition('1.e4 e5 2.Nc3', { b8c6: 700 }));
      await analysisMove('b1', 'c3', 'Nc3');
      await waitFor(() => expect(shownReplies()).toEqual(['Nc6700']));

      await view.user.keyboard('{ArrowLeft}');

      await waitFor(() => expect(shownReplies()).toEqual(['Nf31,200']));
    });
  });

  describe('background analysis', () => {
    beforeEach(() => vi.stubGlobal('Worker', class extends FakeWorker {}));
    afterEach(() => FakeWorker.reset());

    it('should analyse the unscored positions and store their evaluations', async () => {
      const api = await oneGameApi();
      FakeWorker.answerSearches((epd) => answerWith(epd === START_EPD ? 'e2e4' : 'e7e5'));

      renderAnalysing();

      await screen.findByText('All 1 recent games analysed');
      expect({
        searches: sent().filter((command) => command.startsWith('go')),
        bodies: api.requestsTo('POST', '/api/positions/evaluation').map((request) => request.body),
      }).toEqual({
        searches: ['go depth 12', 'go depth 12'],
        bodies: [
          { epd: START_EPD, depth: 12, cp: 20, bestUci: 'e2e4', source: 'train' },
          { epd: epdAfter('1.e4'), depth: 12, cp: -20, bestUci: 'e7e5', source: 'train' },
        ],
      });
    });

    it('should compute and store a forcing line', async () => {
      const api = await oneGameApi();
      await api.seed.evaluation('', { cp: 300 });
      await api.seed.evaluation('1.e4', { cp: -300 });
      const searched: Record<string, readonly [string, string]> = {
        [START_EPD]: ['cp 300 pv d2d4 d7d5', 'cp 0 pv a2a3'],
        [epdAfter('1.d4 d5')]: ['cp 300 pv c2c4 e7e6', 'cp 0 pv a2a3'],
        [epdAfter('1.d4 d5 2.c4 e6')]: ['cp 300 pv b1c3 g8f6', 'cp 290 pv g1f3'],
      };
      FakeWorker.answerSearches((epd) => ({
        info: (searched[epd] ?? []).map((line, index) => `info depth 16 multipv ${index + 1} score ${line}`),
        bestMove: 'a2a3',
      }));

      renderAnalysing();

      await screen.findByText('All 1 recent games analysed');
      expect({
        options: sent().filter((command) => command.startsWith('setoption')),
        bodies: api.requestsTo('POST', '/api/train/lines').map((request) => request.body),
      }).toEqual({
        options: ['setoption name MultiPV value 2'],
        bodies: [{ epd: START_EPD, moves: ['d2d4', 'd7d5', 'c2c4'], scores: [{ cp: 300 }, { cp: 300 }] }],
      });
    });

    it('should search an interrupted position again', async () => {
      const api = await oneGameApi();
      await api.seed.evaluation('1.e4', { cp: 20 });
      renderAnalysing();
      const searches = () => sent().filter((command) => command.startsWith('go'));
      await waitFor(() => expect(searches()).toHaveLength(1));

      act(() => {
        stockfishEngine()?.analyse({ epd: epdAfter('1.d4'), depth: 18, onUpdate: () => undefined });
        emit('bestmove e2e4');
        emit('bestmove d7d5');
      });
      await waitFor(() => expect(searches()).toHaveLength(3));
      act(() => {
        emit('info depth 12 score cp 20 pv e2e4');
        emit('bestmove e2e4');
      });

      await screen.findByText('All 1 recent games analysed');
      expect(api.requestsTo('POST', '/api/positions/evaluation').map((request) => request.body)).toEqual([
        { epd: START_EPD, depth: 12, cp: 20, bestUci: 'e2e4', source: 'train' },
      ]);
    });

    it('should not start the engine if there is nothing to analyse', async () => {
      const api = await oneGameApi();
      await api.seed.evaluation('', { cp: 20 });
      await api.seed.evaluation('1.e4', { cp: 20 });

      renderAnalysing();

      await screen.findByText('All 1 recent games analysed');
      expect(FakeWorker.instances.length).toEqual(0);
    });

    it('should wait for a search I am waiting for', async () => {
      await oneGameApi();
      stockfishEngine()?.analyse({ epd: epdAfter('1.d4'), depth: 18, onUpdate: () => undefined });

      renderAnalysing();
      await screen.findByText('Analysed 0/1 games');
      act(() => emit('bestmove d7d5'));

      await waitFor(() =>
        expect(sent().filter((command) => command.startsWith('go') || command === 'stop')).toEqual([
          'go depth 18',
          'go depth 12',
        ]),
      );
    });

    it('should stop analysing once closed', async () => {
      const api = await oneGameApi();
      const release = api.delayRoute('POST', '/api/positions/evaluation');
      FakeWorker.answerSearches((epd) => answerWith(epd === START_EPD ? 'e2e4' : 'e7e5'));
      const view = renderAnalysing();
      await waitFor(() => expect(api.requestsTo('POST', '/api/positions/evaluation')).not.toEqual([]));

      view.unmount();
      release();

      await waitFor(() => expect(requestsInFlight()).toEqual(0));
      expect({
        searches: sent().filter((command) => command.startsWith('go')),
        bodies: api.requestsTo('POST', '/api/positions/evaluation').map((request) => request.body),
      }).toEqual({
        searches: ['go depth 12'],
        bodies: [{ epd: START_EPD, depth: 12, cp: 20, bestUci: 'e2e4', source: 'train' }],
      });
    });

    it('should not analyse without the engine', async () => {
      vi.stubGlobal('Worker', undefined);
      const api = await oneGameApi();

      renderAnalysing();

      await screen.findByText('Analysed 0/1 games');
      expect({
        workers: FakeWorker.instances.length,
        evaluations: api.requestsTo('POST', '/api/positions/evaluation'),
      }).toEqual({ workers: 0, evaluations: [] });
    });

    it('should retry thirty seconds after a failed store', async () => {
      useFakeTime();
      const api = await oneGameApi();
      api.failRoute('POST', '/api/positions/evaluation', 500, undefined, { times: 1 });
      FakeWorker.answerSearches((epd) => answerWith(epd === START_EPD ? 'e2e4' : 'e7e5'));
      const searches = () => sent().filter((command) => command.startsWith('go')).length;

      renderAnalysing();
      await runFakeTime(1000);
      await runFakeTime(27_000);
      const before = searches();
      await runFakeTime(4000);

      expect({ before, after: searches() }).toEqual({ before: 1, after: 3 });
    });

    it('should keep retrying while storing fails', async () => {
      useFakeTime();
      const api = await oneGameApi();
      api.failRoute('POST', '/api/positions/evaluation', 500, undefined, { times: 2 });
      FakeWorker.answerSearches((epd) => answerWith(epd === START_EPD ? 'e2e4' : 'e7e5'));
      const searches = () => sent().filter((command) => command.startsWith('go')).length;

      renderAnalysing();
      await runFakeTime(32_000);
      const once = searches();
      await runFakeTime(32_000);

      expect({ once, twice: searches() }).toEqual({ once: 2, twice: 4 });
    });
  });
});

/** Installs the fake engine, answering each search if `answer` is given. */
function stubEngine(answer?: Parameters<typeof FakeWorker.answerSearches>[0]): void {
  vi.stubGlobal('Worker', class extends FakeWorker {});
  if (answer) FakeWorker.answerSearches(answer);
}

/** Answers the refutation of 2.Ke2 with `refutation` and the search before it with `best` (info after `score`). */
function explaining(refutation = 'cp 200 pv d7d5 e4d5 d8d5', best = 'cp 50 pv g1f3') {
  return (epd: string) => {
    const line = epd === epdAfter('1.e4 e5') ? best : refutation;
    const bestMove = line.split(' pv ')[1]?.split(' ')[0] ?? '(none)';
    return { info: [`info depth 16 score ${line}`], bestMove };
  };
}

/** Answers every search with three lines of the position after 1.e4 e5. */
function threeLines() {
  return {
    info: ['cp 50 pv g1f3 b8c6 f1b5', 'cp 20 pv b1c3 g8f6', 'cp -10 pv d2d4 e5d4'].map(
      (line, index) => `info depth 18 multipv ${index + 1} score ${line}`,
    ),
    bestMove: 'g1f3',
  };
}

/** The engine lines listed, as read by their buttons. */
function engineLines(): (string | null)[] {
  return within(screen.getByRole('list', { name: 'Engine lines' }))
    .getAllByRole('button')
    .map((button) => button.textContent);
}

/** The pips' names and the counts line of the running or finished session. */
function sessionProgress() {
  return {
    pips: within(screen.getByRole('list', { name: 'Session progress' }))
      .getAllByRole('listitem')
      .map((pip) => pip.getAttribute('aria-label')),
    counts: screen.getByText(/ done · /).textContent,
  };
}

function explanationShown() {
  return {
    scores: screen.queryByText(/^Your move /),
    analysing: screen.queryByText('Analysing your move…'),
    refutation: screen.queryByText(/^Refutation:/),
    searches: sent().filter((command) => command === 'go depth 16'),
  };
}

/** Opens the train screen over a session of `puzzles` and starts it; answers reach the real server. */
async function startTraining(puzzles: readonly TrainPuzzle[], streak = 0) {
  const api = await inProcessApi();
  api.overrideRoute('GET', '/api/train/overview', () =>
    Response.json(trainOverview({ duePuzzles: puzzles.length, streak })),
  );
  api.overrideRoute('POST', '/api/train/sessions', () => Response.json({ streak, puzzles }));
  const view = renderScreen(<TrainScreen />, { route: routes.train() });
  await view.user.click(await screen.findByRole('button', { name: 'Start training' }));
  return { api, view };
}

/** Plays a move once the position asks for one. */
async function play(from: string, to: string): Promise<void> {
  await screen.findByText('Find a good move');
  // the board becomes movable in an effect of the render that shows the prompt: let React run it
  await act(async () => {});
  act(() => playOnBoard(from, to));
}

/** Solves the default position, which shows the analysis board on it. */
async function analyseSolved() {
  const training = await startTraining([trainPuzzle()]);
  await play('g1', 'f3');
  await screen.findByText('Best');
  return training;
}

/** Plays a move on the analysis board and waits for the list to be at it (chessground reports it a tick later). */
async function analysisMove(from: string, to: string, san: string): Promise<void> {
  await act(async () => {});
  act(() => playOnBoard(from, to));
  await waitFor(() => expect(currentMove()).toEqual(san));
}

/** Of `squares`, those holding a piece, sorted. */
function squaresHeld(...squares: string[]): string[] {
  return pieceSquares()
    .filter((square) => squares.includes(square))
    .toSorted();
}

/** Solves the default position with `games` as the band's moves at it, under their real SAN. */
async function solveWithReplies(games: Record<string, number>) {
  const training = await startTraining([trainPuzzle()]);
  training.api.server.explorer.setLichess(epdAfter('1.e4 e5'), bandPosition('1.e4 e5', games));
  await play('g1', 'f3');
  await screen.findByText('Best');
  return training;
}

/** The explorer's answer at the position after `moves`: `games` per move (UCI), under its real SAN. */
function bandPosition(moves: string, games: Record<string, number>) {
  const position = explorerPosition(games);
  const epd = epdAfter(moves);
  return {
    ...position,
    moves: position.moves.map((move) => ({ ...move, san: playUci(epd, move.uci)?.san ?? move.san })),
  };
}

/** The rows of the "Common replies" list, once shown. */
async function commonReplies(): Promise<HTMLElement[]> {
  return within(await screen.findByRole('list', { name: 'Common replies' })).getAllByRole('listitem');
}

/** The rows of the "Common replies" list shown now, as read. */
function shownReplies(): (string | null)[] {
  const list = screen.queryByRole('list', { name: 'Common replies' });
  return list
    ? within(list)
        .getAllByRole('listitem')
        .map((row) => row.textContent)
    : [];
}

/** The arrows drawn on the board, as `from to brush`. */
function boardArrows(): string[] {
  return [...document.querySelectorAll('svg.cg-shapes g[cgHash]')].map((arrow) =>
    String(arrow.getAttribute('cgHash')).split(',').slice(-3).join(' '),
  );
}

/** Waits for the engine's ...Nc6 of the forcing line and the prompt for my next move. */
async function replyShown(): Promise<void> {
  await waitFor(() => expect(pieceSquares()).toContain('c6'));
  await screen.findByText('Find a good move');
}

function answers(api: Awaited<ReturnType<typeof inProcessApi>>): unknown[] {
  return api.requestsTo('POST', '/api/train/answers').map((request) => request.body);
}

/** Squares of the e-file holding a piece, sorted. */
function ePawns(): string[] {
  return pieceSquares()
    .filter((square) => square.startsWith('e'))
    .toSorted();
}

/** Of g1 and f3, the squares holding a piece. */
function knightSquares(): string[] {
  return pieceSquares().filter((square) => square === 'g1' || square === 'f3');
}

/** Of e1 and e2, the squares holding a piece: where White's king is. */
function kingSquares(): string[] {
  return pieceSquares().filter((square) => square === 'e1' || square === 'e2');
}

/** The moves of the move list. */
function listedMoves(): (string | null)[] {
  return within(screen.getByRole('list', { name: 'Moves' }))
    .getAllByRole('button')
    .map((button) => button.textContent);
}

/** The move of the move list the board is at. */
function currentMove(): string | null | undefined {
  return within(screen.getByRole('list', { name: 'Moves' })).queryByRole('button', { current: 'step' })?.textContent;
}

/** Squares highlighted as the last move, sorted. */
function lastMoveSquares(): string[] {
  return [...document.querySelectorAll('cg-board square.last-move')]
    .map((square) => String(Reflect.get(square, 'cgKey')))
    .toSorted();
}

/**
 * Squares holding a piece. The board draws a change on the next animation frame, after the render that shows the
 * screen's text: read it inside `waitFor` unless an earlier `waitFor` already saw the board settle.
 */
function pieceSquares(): string[] {
  return [...document.querySelectorAll('cg-board piece')].map((piece) => String(Reflect.get(piece, 'cgKey')));
}

async function oneGameApi() {
  const api = await inProcessApi({ gameSources: gamesOf(playedGame('lichess', 'g1', ['e4'])) });
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  await api.seed.syncGames();
  return api;
}

function renderAnalysing() {
  return renderScreen(<TrainScreen />, { route: routes.train(), shell: true });
}

function answerWith(move: string) {
  return { info: [`info depth 12 score cp 20 pv ${move}`], bestMove: move };
}

function sent(): readonly string[] {
  return FakeWorker.instances.flatMap((worker) => worker.sent);
}

/** Waits for the engine to be sent a search: the screen says it is analysing a render before the effect sends it. */
async function searchStarted(): Promise<void> {
  await waitFor(() => expect(sent().at(-1)).toMatch(/^go /));
}

function emit(line: string): void {
  FakeWorker.instances[0]?.emit(line);
}

/** 3.Bc4 where the repertoire plays 2.Nf3 */
function deviation(id: string) {
  return playedGame('lichess', id, ['e4', 'e5', 'Bc4']);
}

function gamesOf(...games: ReturnType<typeof playedGame>[]) {
  return [fakeGameSource('lichess', games), fakeGameSource('chesscom')];
}

/** Connects me, saves 1.e4 e5 2.Nf3, syncs and scores every position of the deviating game. */
async function seedDeviation(api: Awaited<ReturnType<typeof inProcessApi>>) {
  await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
  const white = await api.seed.repertoire('white');
  await api.seed.line(white.id, '1.e4 e5 2.Nf3');
  await api.seed.syncGames();
  for (const moves of ['', '1.e4', '1.e4 e5', '1.e4 e5 2.Bc4']) await api.seed.evaluation(moves, { cp: 20 });
}
