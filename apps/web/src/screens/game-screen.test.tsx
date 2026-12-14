import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { STEP_MS } from '../hooks/use-stepped-line';
import { routes } from '../routes';
import { boardGestures, playOnBoard } from '../test-support/board';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { aGameAnalysis, aGameListItem, epdAfter, gameDay, playedGame } from '../test-support/factories';
import { runFakeTime, useFakeTime } from '../test-support/fake-time';
import { FakeWorker } from '../test-support/fake-worker';
import { inProcessApi } from '../test-support/in-process-api';
import { renderApp } from '../test-support/render';

describe('GameScreen header and off-book box', () => {
  it('should show the opening, result, ending, time control, date and colour', async () => {
    await openGame(
      aGameListItem({
        result: 'win',
        ending: 'resignation',
        clockControl: { baseSeconds: 600, incrementSeconds: 0 },
      }),
    );

    expect(await screen.findByRole('heading', { name: "King's Pawn Game" })).toBeDefined();
    expect(screen.getByText(/^Won · resignation · 10 min · Nov 28.* · White$/)).toBeDefined();
  });

  it('should link to the game on its site on the result line', async () => {
    await openGame(aGameListItem({ result: 'win' }));

    const line = await screen.findByText(/^Won · .*White/);
    const link = within(line.closest('p')!).getByRole('link', { name: 'Open on Lichess' });

    expect([link.getAttribute('href'), link.textContent]).toEqual(['https://lichess.org/g1', 'Lichess ↗']);
  });

  it('should show no link back to my games', async () => {
    await openGame(aGameListItem(), routes.games({ kind: 'mistake' }));
    await current!.user.click(await screen.findByRole('link', { name: 'Review' }));
    await screen.findByRole('link', { name: 'Open on Lichess' });

    expect(within(screen.getByRole('main')).queryByRole('link', { name: 'My games' })).toBeNull();
  });

  it('should go back to the list with its filters after switching tab', async () => {
    await openGame(aGameListItem(), routes.games({ kind: 'mistake' }));
    await current!.user.click(await screen.findByRole('link', { name: 'Review' }));
    await openTab('Moves');
    await openTab('Review');

    await current!.back();

    expect(`${current!.location().pathname}${current!.location().search}`).toBe(routes.games({ kind: 'mistake' }));
  });

  it('should show a mistake before it is played with both arrows and link to practise its line', async () => {
    await openGame(aGameListItem());

    expect(await screen.findByText('You played 2.Bc4, repertoire says Nf3')).toBeDefined();
    expect(screen.getByRole('link', { name: 'Practice line' }).getAttribute('href')).toBe(
      routes.practice('rep-white', { all: true, line: ['e2e4', 'e7e5'] as Uci[] }),
    );
    await waitFor(() => expect(squaresHeld('c4', 'e5', 'f1')).toEqual(['e5', 'f1']));
  });

  it('should show a gap after the opponent move and build from there', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'gap', repertoireId: 'rep-white', ply: 1 } }));

    expect((await screen.findByRole('link', { name: 'Build' })).getAttribute('href')).toBe(
      routes.build('rep-white', ['e2e4', 'e7e5'] as Uci[]),
    );
    await waitFor(() => expect(squaresHeld('c4', 'e5')).toEqual(['e5']));
  });

  it('should offer only the action of its kind in the off-book box', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'gap', repertoireId: 'rep-white', ply: 1 } }));
    await screen.findByRole('link', { name: 'Build' });
    const gap = screen.queryByRole('link', { name: 'Practice line' });
    current!.unmount();

    await openGame(aGameListItem());
    await screen.findByRole('link', { name: 'Practice line' });

    expect([gap, screen.queryByRole('link', { name: 'Build' })]).toEqual([null, null]);
  });

  it('should show the final position of a game that stayed in book without an off-book box', async () => {
    await openGame(aGameListItem({ offBook: { kind: 'in-book', repertoireId: 'rep-white' } }));

    await screen.findByRole('heading', { name: "King's Pawn Game" });

    await waitFor(() => expect(squaresHeld('c4', 'e5')).toEqual(['c4', 'e5']));
    expect([screen.queryByText('Stayed in book'), screen.queryByRole('link', { name: /Practice line|Build/ })]).toEqual(
      [null, null],
    );
  });
});

describe('GameScreen errors', () => {
  it('should say if the games cannot be loaded', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    api.failRoute('GET', '/api/games', 500, { error: 'disk full' });

    renderApp(routes.game('lichess:g1'));

    expect(await screen.findByRole('heading', { name: 'Could not load your games' })).toBeDefined();
    expect(screen.getByText('disk full')).toBeDefined();
  });

  it('should say the game was not found', async () => {
    await openGame(aGameListItem(), routes.game('lichess:nope'));

    expect(await screen.findByRole('heading', { name: 'Game not found' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Back to My games' })).toBeDefined();
  });
});

describe('GameScreen player bars', () => {
  beforeEach(() => boardGestures());

  it('should show both players with their ratings', async () => {
    await openGame(aGameListItem({ myRating: 1209, opponentRating: undefined }));

    await screen.findByText('me (1209)');

    expect(bars().map((bar) => [bar.getAttribute('aria-label'), bar.textContent])).toEqual([
      ['Opponent', 'magnus'],
      ['You', 'me (1209)'],
    ]);
  });

  it('should show the clocks at the move shown and my time on it', async () => {
    await openGame(clockedGame());

    await screen.findByText('1:37');

    expect(bars().map((bar) => bar.textContent)).toEqual(['magnus (1620)9:50', 'me2s on this move1:37']);
  });

  it('should update the clocks when stepping through the game', async () => {
    await openGame(clockedGame());
    await screen.findByText('1:37');

    await press('Previous move');

    expect(bars().map((bar) => bar.textContent)).toEqual(['magnus (1620)9:50', 'me9:59']);
  });

  it('should show the base time before the first move', async () => {
    await openGame(clockedGame());
    await screen.findByText('1:37');

    await press('First move');

    expect(bars().map((bar) => bar.textContent)).toEqual(['magnus (1620)10:00', 'me10:00']);
  });

  it('should show the captured pieces and material lead of the position shown', async () => {
    await openAt('e5');
    const before = bars().map((bar) => bar.textContent);

    await playInTurn(['d2', 'd4'], ['e5', 'd4']);

    await waitFor(() =>
      expect([before, bars().map((bar) => bar.textContent)]).toEqual([
        ['magnus (1620)', 'me'],
        ['magnus (1620)♟+1', 'me'],
      ]),
    );
  });

  it('should name me with my Chess.com username on a Chess.com game', async () => {
    const api = await inProcessApi();
    await api.seed.settings({ onboarded: true, lichessUsername: 'me', chesscomUsername: 'me-on-chesscom' });
    const game = aGameListItem({ gameId: 'chesscom:g1', source: 'chesscom', url: 'https://www.chess.com/game/live/1' });
    api.overrideRoute('GET', '/api/games', () => Response.json([game]));
    api.overrideRoute('GET', '/api/games/:gameId/analysis', () => Response.json(aGameAnalysis()));
    current = renderApp(routes.game('chesscom:g1'));

    expect((await screen.findByRole('group', { name: 'You' })).textContent).toBe('me-on-chesscom');
  });

  it("should show Black's captures on my bar when I play Black", async () => {
    await openGame(aGameListItem({ mySide: 'black', offBook: undefined }), movesTab(), scoredAnalysis());
    await current!.user.click(await screen.findByRole('button', { name: 'e5' }));
    await waitFor(() => expect(currentMove()?.startsWith('e5')).toBe(true));

    await playInTurn(['d2', 'd4'], ['e5', 'd4']);

    await waitFor(() => expect(bars().map((bar) => bar.textContent)).toEqual(['magnus (1620)', 'me♟+1']));
  });

  it('should show no clock for a game without clocks', async () => {
    await openGame(aGameListItem());

    await screen.findByText('me');

    expect(bars().map((bar) => bar.textContent)).toEqual(['magnus (1620)', 'me']);
  });
});

describe('GameScreen tabs', () => {
  it('should open on the Review tab', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis());

    expect(await screen.findByRole('list', { name: 'Key moments' })).toBeDefined();
    expect(selectedTab()).toBe('Review');
  });

  it('should keep the selected tab in the URL', async () => {
    await openGame(aGameListItem());
    await screen.findByRole('tab', { name: 'Review' });
    await openTab('Moves');
    const search = current!.location().search;
    current!.unmount();

    current = renderApp(`${routes.game('lichess:g1')}${search}`);
    await screen.findByRole('tab', { name: 'Moves' });

    expect([search, selectedTab()]).toEqual(['?tab=moves', 'Moves']);
  });

  it('should open the Review tab for an unknown tab', async () => {
    await openGame(aGameListItem(), `${routes.game('lichess:g1')}?tab=nope`);

    await screen.findByRole('tab', { name: 'Review' });

    expect(selectedTab()).toBe('Review');
  });

  it('should keep the eval graph on every tab', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('img', { name: 'Winning chances over the game' });
    const graphs: unknown[] = [];

    for (const tab of ['Moves', 'Coach']) {
      await openTab(tab);
      graphs.push(screen.queryByRole('img', { name: 'Winning chances over the game' }) !== null);
    }

    expect(graphs).toEqual([true, true]);
  });
});

describe('GameScreen analysis', () => {
  it('should show no counts of my moves once analysed', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis());

    await moment(/2\. Bc4/);

    expect([
      screen.queryByRole('list', { name: 'My moves' }),
      screen.queryByText('1 blunder'),
      screen.queryByText('1 best'),
    ]).toEqual([null, null, null]);
  });

  it('should mark the flagged moves of both sides in the move list', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), opponentMistake());
    const moments = within(await screen.findByRole('list', { name: 'Key moments' }))
      .getAllByRole('button')
      .map((button) => button.textContent);

    await openTab('Moves');

    expect(
      within(screen.getByRole('list', { name: 'Moves' }))
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['1.e4e5?', '2.Bc4??']);
    expect(moments).toEqual(['??2. Bc4best Nf3−0.7 → −1.2']);
  });

  it('should show the position after a flagged move when its dot is clicked', async () => {
    await openAt('e4', aGameAnalysis());

    await current!.user.click(await screen.findByRole('button', { name: '2. Bc4 blunder' }));

    expect(currentMove()).toBe('Bc4??');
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
    const shown = (await screen.findByText('No inaccuracies, mistakes or blunders. Well played!')).textContent;

    expect({ analysing, stillAnalysing: screen.queryByText('Analysing this game…'), shown }).toEqual({
      analysing: 'Analysing this game…',
      stillAnalysing: null,
      shown: 'No inaccuracies, mistakes or blunders. Well played!',
    });
  });

  it('should say the analysis failed', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis({ status: 'failed', result: undefined }));

    expect(await screen.findByText('The analysis of this game failed; it is retried later.')).toBeDefined();
  });
});

describe('GameScreen coach summary', () => {
  it('should show the coach summary with its bold moves and bullets', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());

    const card = await summaryCard();
    await current!.user.click(within(card).getByRole('button', { name: 'Read full summary' }));

    expect([within(card).getByText('Nf3').tagName, within(card).getByRole('listitem').textContent]).toEqual([
      'STRONG',
      'slow down',
    ]);
  });

  it('should show only the first paragraph of a long summary until read in full', async () => {
    await openGame(
      aGameListItem(),
      routes.game('lichess:g1'),
      coach({ summary: 'First you left the book.\n\nThen you dropped a pawn.\n\nNext time, castle.' }),
    );
    const card = await summaryCard();
    const paragraphs = () => [...card.querySelectorAll('p')].map((paragraph) => paragraph.textContent);
    const collapsed = paragraphs();

    await current!.user.click(within(card).getByRole('button', { name: 'Read full summary' }));
    const expanded = paragraphs();
    await current!.user.click(within(card).getByRole('button', { name: 'Show less' }));

    expect({ collapsed, expanded, again: paragraphs() }).toEqual({
      collapsed: ['First you left the book.'],
      expanded: ['First you left the book.', 'Then you dropped a pawn.', 'Next time, castle.'],
      again: ['First you left the book.'],
    });
  });

  it('should show a short summary whole', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach({ summary: 'A clean game.' }));

    await screen.findByText('A clean game.');

    expect(screen.queryByRole('button', { name: 'Read full summary' })).toBeNull();
  });

  it('should not offer to regenerate a finished summary', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach());

    await summaryCard();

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

    await press('Try again');

    await waitFor(() =>
      expect(api.requestsTo('POST', '/api/games/:gameId/coach').map((request) => request.body)).toEqual([
        { force: true },
      ]),
    );
  });

  it('should say how to get the coach when the Claude CLI is missing and still list the key moments', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ availability: 'missing', status: 'unavailable', summary: undefined }),
    );

    const card = await summaryCard();

    expect([
      card.textContent,
      within(screen.getByRole('list', { name: 'Key moments' })).getAllByRole('button').length,
    ]).toEqual(['Coach summaryInstall and sign in to the Claude CLI to get AI coaching', 1]);
  });
});

describe('GameScreen key moments', () => {
  it('should list my flagged moves with the best move, evals and my clock', async () => {
    await openGame(clockedGame(), routes.game('lichess:g1'), aGameAnalysis());

    expect((await moment(/2\. Bc4/)).textContent).toBe('??2. Bc4best Nf3+0.4 → −2.51:37');
  });

  it('should show a mate in the evals of a key moment', async () => {
    const { result } = aGameAnalysis();
    const positions = result!.positions.map((position, index) =>
      index === 3 ? { ...position, score: { mate: -2 } } : position,
    );
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis({ result: { ...result!, positions } }));

    expect((await moment(/2\. Bc4/)).textContent).toBe('??2. Bc4best Nf3+0.4 → −M2');
  });

  it('should show the win drop if an evaluation is missing', async () => {
    const { result } = aGameAnalysis();
    const positions = result!.positions.slice(0, 3);
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis({ result: { ...result!, positions } }));

    expect((await moment(/2\. Bc4/)).textContent).toBe('??2. Bc4best Nf3−25.0');
  });

  it('should group my flagged moves by severity with the worst first', async () => {
    const analysis = flaggedAs([0, 'inaccuracy'], [2, 'blunder'], [4, 'mistake'], [6, 'blunder']);
    await openGame(longGame(), routes.game('lichess:g1'), analysis);

    expect(await momentGroups()).toEqual([
      ['Blunders (2)', ['2. Bc4', '4. d3']],
      ['Mistakes (1)', ['3. Nc3']],
      ['Inaccuracies (1)', ['1. e4']],
    ]);
  });

  it('should leave out a severity without flagged moves', async () => {
    await openGame(longGame(), routes.game('lichess:g1'), flaggedAs([0, 'blunder'], [2, 'blunder']));

    expect(await momentGroups()).toEqual([['Blunders (2)', ['1. e4', '2. Bc4']]]);
  });

  it('should say well played without flagged moves', async () => {
    const { result } = aGameAnalysis();
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis({ result: { ...result!, flagged: [] } }));

    expect(await screen.findByText('No inaccuracies, mistakes or blunders. Well played!')).toBeDefined();
  });
});

describe('GameScreen open key moment', () => {
  beforeEach(() => boardGestures());

  it('should show the position before the move with both arrows and its explanation', async () => {
    await openGame(
      clockedGame(),
      routes.game('lichess:g1'),
      coach({ explanations: [{ ply: 2, status: 'done', text: 'It drops **the e4 pawn**.' }] }),
    );

    await current!.user.click(await moment(/2\. Bc4/));
    const why = screen.getByLabelText('Why Bc4 is a blunder');

    await waitFor(() => expect(squaresHeld('c4', 'e5', 'f1')).toEqual(['e5', 'f1']));
    expect(why.textContent).toContain('It drops the e4 pawn.');
    expect(why.textContent).toContain('You played it in 2s with 1:37 left.');
    expect(
      within(why)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Try Nf3 on the board', 'Show refutation', 'Ask the coach']);
  });

  it('should show the facts and ask the coach to explain them', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    api.overrideRoute('POST', '/api/games/:gameId/coach', () => Response.json({ status: 'pending' }, { status: 202 }));
    await current!.user.click(await moment(/2\. Bc4/));
    const facts = within(screen.getByLabelText('Why Bc4 is a blunder'))
      .getAllByRole('paragraph')
      .map((p) => p.textContent);

    await press('Explain');

    expect(facts).toEqual(['Loses a bishop', 'Best was Nf3 (the only good move): 2.Nf3 Nc6', 'Refutation: 2…Nf6 3.d3']);
    await waitFor(() =>
      expect(api.requestsTo('POST', '/api/games/:gameId/coach').map((request) => request.body)).toEqual([{ ply: 2 }]),
    );
  });

  it('should collapse the summary and hide the off-book box while a moment is open', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), coach({ summary: 'You missed it.' }));
    await screen.findByText('You missed it.');

    await current!.user.click(await moment(/2\. Bc4/));
    const open = [
      screen.queryByText('You played 2.Bc4, repertoire says Nf3'),
      screen.queryByRole('heading', { name: 'Coach summary' }),
    ];
    await press('Coach summary You missed it.');

    expect(open).toEqual([null, null]);
    expect(screen.getByRole('heading', { name: 'Coach summary' })).toBeDefined();
  });

  it('should close an open moment when clicked again', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await moment(/2\. Bc4/));

    await current!.user.click(await moment(/2\. Bc4/));

    expect([screen.queryByLabelText('Why Bc4 is a blunder'), shownPly()]).toEqual([null, '2']);
  });

  it('should mark the open moment as pressed', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), twoMoments());

    await current!.user.click(await moment(/2\. Bc4/));

    expect([(await moment(/2\. Bc4/)).ariaPressed, (await moment(/1\. e4/)).ariaPressed]).toEqual(['true', 'false']);
  });

  it('should say the coach is explaining the moment', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ explanations: [{ ply: 2, status: 'writing' }] }),
    );

    await current!.user.click(await moment(/2\. Bc4/));

    const why = screen.getByLabelText('Why Bc4 is a blunder');
    expect([why.textContent.includes('Explaining…'), within(why).queryByRole('button', { name: 'Explain' })]).toEqual([
      true,
      null,
    ]);
  });

  it('should say why the coach could not explain the moment', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ explanations: [{ ply: 2, status: 'failed', error: 'The coach took too long' }] }),
    );

    await current!.user.click(await moment(/2\. Bc4/));

    const why = screen.getByLabelText('Why Bc4 is a blunder');
    expect([why.textContent.includes('The coach took too long'), why.textContent.includes('Explaining…')]).toEqual([
      true,
      false,
    ]);
  });

  it('should offer neither Explain nor Ask the coach when the coach is unavailable', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ availability: 'off', status: 'unavailable', summary: undefined }),
    );

    await current!.user.click(await moment(/2\. Bc4/));

    const why = within(screen.getByLabelText('Why Bc4 is a blunder'));
    expect(
      ['Explain', 'Show refutation', 'Ask the coach'].map((name) => why.queryByRole('button', { name }) !== null),
    ).toEqual([false, true, false]);
  });

  it('should show the close alternatives and no refutation when there is none', async () => {
    const { result } = aGameAnalysis();
    const [bc4] = result!.flagged;
    const facts = { ...bc4!.facts, alternatives: [{ san: 'Nc3', winPercent: 54 }], refutation: [] };
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      aGameAnalysis({ result: { ...result!, flagged: [{ ...bc4!, facts }] } }),
    );

    await current!.user.click(await moment(/2\. Bc4/));

    const why = within(screen.getByLabelText('Why Bc4 is a blunder'));
    expect([
      why.getAllByRole('paragraph').map((p) => p.textContent),
      why.queryByRole('button', { name: 'Show refutation' }),
    ]).toEqual([['Loses a bishop', 'Best was Nf3 (the only good move): 2.Nf3 Nc6', 'Also good: Nc3 (54%)'], null]);
  });

  it('should try the best move on the board without recording practice', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await moment(/2\. Bc4/));

    await press('Try Nf3 on the board');

    await waitFor(() => expect(squaresHeld('f3', 'g1')).toEqual(['f3']));
    expect(screen.getByRole('region', { name: 'Your line' })).toBeDefined();
    expect(api.requestsTo('POST', '/api/train/answers')).toEqual([]);
  });

  it('should play the refutation as a variation', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await moment(/2\. Bc4/));

    await press('Show refutation');
    await waitFor(() => expect(squaresHeld('c4', 'd2', 'd3', 'f6', 'g8')).toEqual(['c4', 'd3', 'f6']));
    await openTab('Moves');

    expect(variationMoves()).toEqual(['2…Nf6', '3.d3']);
    expect(currentMove()).toBe('3.d3');
  });

  it('should open the Coach tab at the position after the moment with the field focused', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    await current!.user.click(await moment(/2\. Bc4/));

    await press('Ask the coach');

    const field = await screen.findByRole('textbox', { name: 'Ask your coach' });
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect([selectedTab(), shownPly(), screen.getByText('at 2. Bc4').textContent]).toEqual(['Coach', '3', 'at 2. Bc4']);
  });
});

describe('GameScreen your line', () => {
  beforeEach(() => {
    boardGestures();
    vi.stubGlobal('Worker', class extends FakeWorker {});
    FakeWorker.answerSearches(searched);
  });
  afterEach(() => FakeWorker.reset());

  it('should compare my move with the game move once the engine has checked it', async () => {
    await openMoment();

    await playOwn('d2', 'd4');

    const card = await yourLine();
    await waitFor(() => expect(card.textContent).toContain('Mistake. Drops to −2.5; the game move dropped to −1.2.'));
    expect(within(card).getByRole('heading').textContent).toBe('2. d4 instead of 2. Bc4??');
    expect(lineButtons(card)).toEqual(['-2.50 2…exd4', '-2.60 2…♞c6', '-2.70 2…d6']);
    expect([card.textContent.includes('Engine on for this line'), within(card).queryByRole('alert')]).toEqual([
      false,
      null,
    ]);
  });

  it('should keep the grade of my move once I play a reply', async () => {
    FakeWorker.answerSearches((epd) =>
      epd === epdAfter('1.e4 e5 2.d4 exd4')
        ? { info: ['info depth 18 multipv 1 score cp 0 pv g1f3'], bestMove: 'g1f3' }
        : searched(epd),
    );
    await openMoment();
    await playOwn('d2', 'd4');
    const card = await yourLine();
    await waitFor(() => expect(card.textContent).toContain('Mistake.'));

    await playOwn('e5', 'd4');

    await waitFor(() => expect(lineButtons(card)).toEqual(['0.00 3.♘f3']));
    const text = card.textContent;
    expect([
      text.includes('Mistake. Drops to −2.5; the game move dropped to −1.2.'),
      text.includes('Checking'),
    ]).toEqual([true, false]);
  });

  it('should say it is checking my move until the engine reaches depth 12', async () => {
    FakeWorker.answerSearches((epd) => ({
      info: epd === epdAfter('1.e4 e5 2.d4') ? ['info depth 11 multipv 1 score cp -250 pv e5d4'] : [],
      bestMove: '(none)',
    }));
    await openMoment();

    await playOwn('d2', 'd4');

    expect((await yourLine()).textContent).toContain('Checking your move…');
  });

  it('should grade my move once the engine reaches depth 12', async () => {
    FakeWorker.answerSearches((epd) => ({
      info: epd === epdAfter('1.e4 e5 2.d4') ? ['info depth 12 multipv 1 score cp 250 pv e5d4'] : [],
      bestMove: '(none)',
    }));
    await openMoment();

    await playOwn('d2', 'd4');

    const card = await yourLine();
    await waitFor(() => expect(card.textContent).toContain('Mistake. Drops to −2.5'));
  });

  it('should not say it is checking a move it never graded once I play past it', async () => {
    FakeWorker.answerSearches(() => ({ info: [], bestMove: '(none)' }));
    await openMoment();
    await playOwn('d2', 'd4');
    const checking = (await yourLine()).textContent.includes('Checking your move…');

    await playOwn('e5', 'd4');

    const text = (await yourLine()).textContent;
    expect([checking, text.includes('Checking your move…'), text.includes('Mistake.')]).toEqual([true, false, false]);
  });

  it('should run the engine for the line when it is switched off', async () => {
    localStorage.setItem('chessbook.games.engine', '0');
    await openMoment();
    const before = screen.queryByRole('meter');

    await playOwn('d2', 'd4');
    const card = await yourLine();
    await waitFor(() => expect(lineButtons(card)).toHaveLength(3));
    const during = [card.textContent.includes('Engine on for this line'), screen.queryByRole('meter') !== null];
    await press('Back to game');

    expect([before, during, screen.queryByRole('meter')]).toEqual([null, [true, true], null]);
  });

  it('should say the engine cannot run and give no grade', async () => {
    vi.stubGlobal('Worker', undefined);
    await openMoment();

    await playOwn('d2', 'd4');

    const card = await yourLine();
    expect(card.textContent).toContain("The engine can't run in this browser");
    expect(card.textContent).not.toMatch(/Mistake\.|Best move\./);
  });

  it('should go back to the game with the key moment open again', async () => {
    await openMoment();
    await playOwn('d2', 'd4');
    await yourLine();

    await press('Back to game');

    expect([screen.queryByRole('region', { name: 'Your line' }), shownPly()]).toEqual([null, '2']);
    expect(screen.getByLabelText('Why Bc4 is a blunder')).toBeDefined();
  });

  it('should show my line on a game not analysed yet', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'));
    await screen.findByText('Analysing this game…');

    await playOwn('b8', 'c6');

    expect(within(await yourLine()).getByRole('heading').textContent).toBe('2… Nc6');
  });

  it('should name my move without the game move after the last move', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('list', { name: 'Key moments' });

    await playOwn('b8', 'c6');

    expect(within(await yourLine()).getByRole('heading').textContent).toBe('2… Nc6');
  });
});

describe('GameScreen practice attempt', () => {
  beforeEach(() => {
    boardGestures();
    vi.stubGlobal('Worker', class extends FakeWorker {});
    FakeWorker.answerSearches(searched);
  });
  afterEach(() => FakeWorker.reset());

  it('should record the best move tried at an open moment as practice', async () => {
    const api = await openMoment();

    await playOwn('g1', 'f3');

    expect(await screen.findByText('Counted as practice')).toBeDefined();
    expect(answers(api)).toEqual([{ puzzleId: epdAfter('1.e4 e5'), grade: 'best' }]);
  });

  it('should record a move graded by the engine once it is checked', async () => {
    const api = await openMoment();

    await playOwn('d2', 'd4');

    expect(await screen.findByText('Counted as practice')).toBeDefined();
    expect(answers(api)).toEqual([{ puzzleId: epdAfter('1.e4 e5'), grade: 'mistake' }]);
  });

  it('should record only the first attempt at a moment', async () => {
    const api = await openMoment();
    await playOwn('g1', 'f3');
    await screen.findByText('Counted as practice');
    await press('Back to game');

    await playOwn('d2', 'd4');
    const card = await yourLine();
    await waitFor(() => expect(card.textContent).toContain('Mistake.'));

    expect([answers(api).length, screen.queryByText('Counted as practice')]).toEqual([1, null]);
  });

  it('should not show the practice of an earlier moment for a move still being checked', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), twoMoments());
    await current!.user.click(await moment(/2\. Bc4/));
    await waitFor(() => expect(squaresHeld('c4', 'f1')).toEqual(['f1']));
    await playOwn('g1', 'f3');
    await screen.findByText('Counted as practice');
    await press('Back to game');
    await current!.user.click(await moment(/1\. e4/));
    await waitFor(() => expect(squaresHeld('e2', 'e4', 'f1')).toEqual(['e2', 'f1']));

    await playOwn('g1', 'f3');
    const card = await yourLine();
    await waitFor(() => expect(within(card).getByRole('heading').textContent).toBe('1. Nf3 instead of 1. e4?'));

    expect([
      answers(api),
      card.textContent.includes('Checking your move…'),
      screen.queryByText('Counted as practice'),
    ]).toEqual([[{ puzzleId: epdAfter('1.e4 e5'), grade: 'best' }], true, null]);
  });

  it('should not record a move played without an open moment', async () => {
    const api = await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('list', { name: 'Key moments' });

    await playOwn('g1', 'f3');
    await yourLine();

    expect(answers(api)).toEqual([]);
  });

  it('should not record the game move played again', async () => {
    const api = await openMoment();

    await playOwn('f1', 'c4');

    await waitFor(() => expect(shownPly()).toBe('3'));
    expect(answers(api)).toEqual([]);
  });

  it('should say if the practice could not be saved', async () => {
    const api = await openMoment();
    api.failRoute('POST', '/api/train/answers', 500, { error: 'disk full' });

    await playOwn('g1', 'f3');

    expect(await screen.findByText("Couldn't save this practice: disk full")).toBeDefined();
  });
});

describe('GameScreen moves tab', () => {
  it('should show my accuracy and the opponent on one line', async () => {
    await openGame(aGameListItem(), movesTab(), aGameAnalysis());

    expect(await screen.findByText('Accuracy 71.5% you 96.0% magnus')).toBeDefined();
  });

  it('should show the time spent on each move with a bar', async () => {
    await openGame(clockedGame(), movesTab());

    const list = await screen.findByRole('list', { name: 'Moves' });

    expect(
      within(list)
        .getAllByTestId('move-time')
        .map((time) => [time.textContent, (time.lastElementChild as HTMLElement).style.width]),
    ).toEqual([
      ['1s', '10%'],
      ['10s', '100%'],
      ['2s', '20%'],
    ]);
  });

  it('should show no move times for a game without clocks', async () => {
    await openGame(aGameListItem(), movesTab());

    await screen.findByRole('list', { name: 'Moves' });

    expect(screen.queryByTestId('move-time')).toBeNull();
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

    await openTab('Review');
    await current!.user.click(await moment(/2\. Bc4/));
    await openTab('Moves');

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

  it('should show the eval bar, depth, engine name and three lines of the position shown', async () => {
    await openAt('e4');

    expect(await engineLines('-0.10 1…e5')).toEqual(['-0.10 1…e5', '-0.20 1…c5 2.♘f3 d6', '-0.30 1…e6']);
    expect(evaluation()).toBe('-0.10');
    expect(screen.getByText('Stockfish 19 Lite · depth 18')).toBeDefined();
    expect(FakeWorker.instances.flatMap((worker) => worker.sent)).toContain('setoption name MultiPV value 3');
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
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), {
      ...analysis,
      coach: coach({ summary: 'Then 2.Bc4 lost.' }).coach,
    });
    await screen.findByRole('button', { name: '2.Bc4' });
    await press('Previous move');
    await press('Previous move');
    await waitFor(() => expect(evaluation()).toBe('-0.10'));

    await current!.user.hover(screen.getByRole('button', { name: '2.Bc4' }));
    await waitFor(() => expect(squaresHeld('c4', 'f1')).toEqual(['c4']));

    expect(evaluation()).toBe('-0.10');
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
    current = renderApp(movesTab());
    const toggle = await screen.findByRole('switch', { name: 'Engine' });

    expect([off, toggle.getAttribute('aria-checked'), screen.queryByRole('meter')]).toEqual([
      [null, null],
      'false',
      null,
    ]);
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
    await current!.user.click(await moment(/2\. Bc4/));

    await press('Show refutation');
    await openTab('Moves');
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

describe('GameScreen moves in coach texts', () => {
  it('should preview a game move of the summary while it is hovered', async () => {
    const card = await openSummary('You opened with 1.e4 as usual.');
    const move = within(card).getByRole('button', { name: '1.e4' });
    await press('Previous move');

    await current!.user.hover(move);
    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
    const hovered = squaresHeld('e2', 'e4', 'e5', 'e7');
    await current!.user.unhover(move);

    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e5']));
    expect([hovered, shownPly()]).toEqual([['e4', 'e7'], '2']);
  });

  it('should preview a game move of the summary while it has the keyboard focus', async () => {
    const card = await openSummary('You opened with 1.e4 as usual.');
    const move = within(card).getByRole('button', { name: '1.e4' });
    await press('Previous move');

    act(() => move.focus());
    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
    const focused = squaresHeld('e2', 'e4', 'e5', 'e7');
    act(() => move.blur());

    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e5']));
    expect([focused, shownPly()]).toEqual([['e4', 'e7'], '2']);
  });

  it('should keep the position of a clicked game move', async () => {
    const card = await openSummary('You opened with 1.e4 as usual.');
    const move = within(card).getByRole('button', { name: '1.e4' });

    await current!.user.click(move);
    await current!.user.unhover(move);

    await waitFor(() => expect(squaresHeld('e2', 'e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
    expect(shownPly()).toBe('1');
  });

  it('should show a clicked game move at once without replaying the moves before it', async () => {
    const card = await openSummary('It went 1.e4 e5 2.Bc4 quickly.');
    await press('Previous move');
    await press('Previous move');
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
    const shown: string[][] = [];

    for (const name of ['1.e4', 'e5', '2.Bc4']) {
      await current!.user.hover(within(card).getByRole('button', { name }));
      await waitFor(() => expect(squaresHeld('c4', 'e4', 'e5')).toHaveLength(shown.length + 1));
      shown.push(squaresHeld('c4', 'e4', 'e5'));
    }

    expect(shown).toEqual([['e4'], ['e4', 'e5'], ['c4', 'e4', 'e5']]);
  });

  it('should preview a game move of a coach explanation', async () => {
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1'),
      coach({ explanations: [{ ply: 2, status: 'done', text: 'It all began with 1.e4 there.' }] }),
    );
    await current!.user.click(await moment(/2\. Bc4/));

    await current!.user.hover(screen.getByRole('button', { name: '1.e4' }));

    await waitFor(() => expect(squaresHeld('e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
  });

  it('should preview a game move of a coach answer', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    api.overrideRoute('GET', '/api/games/:gameId/chat', () =>
      Response.json([{ role: 'coach', ply: 0, text: 'Start with 1.e4 again.', createdAt: '2026-11-29T10:00:00.000Z' }]),
    );
    await openTab('Coach');
    const conversation = await screen.findByRole('list', { name: 'Conversation' });

    await current!.user.hover(within(conversation).getByRole('button', { name: '1.e4' }));

    await waitFor(() => expect(squaresHeld('e4', 'e5', 'e7')).toEqual(['e4', 'e7']));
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
    await current!.user.click(await moment(/2\. Bc4/));

    await current!.user.hover(screen.getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));
  });

  it('should mark no move of the list while a variation is previewed', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 instead.');
    await press('Previous move');

    await current!.user.hover(within(card).getByRole('button', { name: '2.Nf3' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));
    expect(screen.queryByRole('listitem', { name: 'Variation' })).toBeNull();
  });

  it('should keep a clicked variation until a ply is picked', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 instead.');
    const move = within(card).getByRole('button', { name: '2.Nf3' });
    await current!.user.click(move);
    await current!.user.unhover(move);
    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['c6', 'f1', 'f3']));

    await openTab('Moves');
    await current!.user.click(within(screen.getByRole('list', { name: 'Moves' })).getByRole('button', { name: 'e4' }));

    await waitFor(() => expect(squaresHeld(...SQUARES)).toEqual(['f1', 'g1']));
    expect(currentMove()).toBe('e4');
  });

  it('should list a clicked variation in the move list', async () => {
    const card = await openSummary('Try 2.Nf3 Nc6 instead.');

    await current!.user.click(within(card).getByRole('button', { name: '2.Nf3' }));

    await openTab('Moves');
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

describe('GameScreen play and flip', () => {
  beforeEach(() => useFakeTime());
  afterEach(() => vi.useRealTimers());

  it('should play the game one move per second until paused', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('slider', { name: 'Move' });
    await press('First move');
    const seen: string[] = [];

    await press('Play');
    await runFakeTime(1000);
    seen.push(shownPly());
    await runFakeTime(1000);
    seen.push(shownPly());
    await press('Pause');
    await runFakeTime(2000);
    seen.push(shownPly());

    expect(seen).toEqual(['1', '2', '2']);
  });

  it('should stop playing when navigating or at the last move', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('slider', { name: 'Move' });
    await press('First move');

    await press('Play');
    await current!.user.keyboard('{ArrowRight}');
    await runFakeTime(2000);
    const afterKey = [shownPly(), screen.queryByRole('button', { name: 'Pause' })];
    await press('Play');
    await runFakeTime(3000);

    expect(afterKey).toEqual(['1', null]);
    expect([shownPly(), screen.getByRole('button', { name: 'Play' }).hasAttribute('disabled')]).toEqual(['3', true]);
  });

  it('should not play until Play is pressed', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('slider', { name: 'Move' });
    await press('First move');

    await runFakeTime(2000);

    expect([shownPly(), screen.getByRole('button', { name: 'Play' }).hasAttribute('disabled')]).toEqual(['0', false]);
  });

  it('should keep playing on a key that does not navigate', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('slider', { name: 'Move' });
    await press('First move');

    await press('Play');
    await current!.user.keyboard('a');
    await runFakeTime(1000);

    expect([shownPly(), screen.queryByRole('button', { name: 'Pause' }) !== null]).toEqual(['1', true]);
  });

  it('should stop playing when a move button or a key moment is clicked', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await screen.findByRole('slider', { name: 'Move' });
    await press('First move');
    await press('Play');

    await press('Next move');
    await runFakeTime(2000);
    const afterButton = shownPly();
    await press('Play');
    await current!.user.click(await moment(/2\. Bc4/));
    await runFakeTime(2000);

    expect([afterButton, shownPly(), screen.queryByRole('button', { name: 'Pause' })]).toEqual(['1', '2', null]);
  });

  it('should flip the board and swap the player bars', async () => {
    await openGame(aGameListItem());
    await screen.findByText('me');
    const order = () => bars().map((bar) => bar.getAttribute('aria-label'));

    await press('Flip board');
    const flipped = order();
    await press('Flip board');

    expect([flipped, order()]).toEqual([
      ['You', 'Opponent'],
      ['Opponent', 'You'],
    ]);
  });
});

describe('GameScreen coach tab', () => {
  async function openAnalysedGame() {
    const api = await inProcessApi({
      gameSources: [
        fakeGameSource('lichess', [playedGame('lichess', 'g1', ['e4', 'e5', 'Nf3'], { playedAt: gameDay(28) })]),
      ],
    });
    await api.seed.settings({ onboarded: true, lichessUsername: 'me' });
    await api.seed.syncGames();
    await api.server.worker.runUntilIdle();
    current = renderApp(routes.game('lichess:g1', { tab: 'coach' }));
    await screen.findByRole('textbox', { name: 'Ask your coach' });
    return api;
  }

  const asked = (api: Awaited<ReturnType<typeof openAnalysedGame>>) =>
    api.requestsTo('POST', '/api/games/:gameId/chat').map((request) => request.body);

  it('should ask about the position shown and show the answer', async () => {
    const api = await openAnalysedGame();
    await press('Previous move');

    await current!.user.type(screen.getByRole('textbox', { name: 'Ask your coach' }), 'why is this a mistake?');
    await press('Send');

    const conversation = await screen.findByRole('list', { name: 'Conversation' });
    expect(
      within(conversation)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['at 1… e5 · why is this a mistake?', 'Coach answer 2']);
    expect(asked(api)).toEqual([{ question: 'why is this a mistake?', ply: 2 }]);
  });

  it('should name the game move asked about from a variation', async () => {
    boardGestures();
    const api = await openAnalysedGame();
    await press('Previous move');
    await playOwn('d2', 'd4');
    const label = screen.getByText('at 1… e5').textContent;

    await current!.user.type(screen.getByRole('textbox', { name: 'Ask your coach' }), 'why?');
    await press('Send');

    expect(label).toBe('at 1… e5');
    await waitFor(() => expect(asked(api)).toEqual([{ question: 'why?', ply: 2 }]));
  });

  it('should send a suggested question', async () => {
    const api = await openAnalysedGame();

    await press('What was the plan?');

    await waitFor(() => expect(asked(api)).toEqual([{ question: 'What was the plan?', ply: 3 }]));
  });

  it('should offer why a move is bad only on my flagged move', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1', { tab: 'coach' }), coach());
    await screen.findByRole('button', { name: 'Why is this bad?' });

    await press('Previous move');

    expect([
      screen.queryByRole('button', { name: 'Why is this bad?' }),
      screen.getByRole('button', { name: 'Explain all my mistakes' }).textContent,
    ]).toEqual([null, 'Explain all my mistakes']);
  });

  it('should offer why a move is bad on my flagged move among several', async () => {
    const analysis = twoMoments();
    await openGame(
      aGameListItem({ offBook: undefined }),
      routes.game('lichess:g1', { tab: 'coach' }),
      aGameAnalysis({ result: analysis.result, coach: coach().coach }),
    );

    expect(await screen.findByRole('button', { name: 'Why is this bad?' })).toBeDefined();
  });

  it('should not focus the question field when the Coach tab is opened by hand', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    await current!.user.click(await moment(/2\. Bc4/));
    await press('Ask the coach');
    await openTab('Moves');

    await openTab('Coach');

    const field = await screen.findByRole('textbox', { name: 'Ask your coach' });
    expect(document.activeElement === field).toBe(false);
  });

  it('should show an empty Coach tab while the game has no coach', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1', { tab: 'coach' }), aGameAnalysis());

    await screen.findByRole('tab', { name: 'Coach', selected: true });

    expect(screen.getByRole('tabpanel').textContent).toBe('');
  });

  it('should say why the coach is unavailable', async () => {
    await openGame(
      aGameListItem(),
      routes.game('lichess:g1', { tab: 'coach' }),
      coach({ availability: 'off', status: 'unavailable', summary: undefined }),
    );

    const note = await screen.findByText(/coach is turned off/i);

    expect([note.textContent, screen.queryByRole('textbox')]).toEqual(['The AI coach is turned off in Settings', null]);
  });

  it('should say when the coach fails to answer', async () => {
    const api = await openAnalysedGame();
    api.failRoute('POST', '/api/games/:gameId/chat', 503, { error: 'The coach took too long to answer' });

    await current!.user.type(screen.getByRole('textbox', { name: 'Ask your coach' }), 'why?');
    await press('Send');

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

/** Opens the game with `summary` as the coach's and gives its "Coach summary" section. */
async function openSummary(summary: string): Promise<HTMLElement> {
  await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach({ summary }));
  return summaryCard();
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

async function moment(name: RegExp) {
  return within(await screen.findByRole('list', { name: 'Key moments' })).getByRole('button', { name });
}

async function summaryCard(): Promise<HTMLElement> {
  return (await screen.findByRole('heading', { name: 'Coach summary' })).closest('section')!;
}

async function openTab(name: string) {
  await current!.user.click(await screen.findByRole('tab', { name }));
}

function selectedTab(): string | null {
  return screen.getByRole('tab', { selected: true }).textContent;
}

function movesTab(): string {
  return routes.game('lichess:g1', { tab: 'moves' });
}

/** The ply the eval graph marks. */
function shownPly(): string {
  return screen.getByRole<HTMLInputElement>('slider', { name: 'Move' }).value;
}

function bars(): HTMLElement[] {
  return screen.getAllByRole('group', { name: /^(You|Opponent)$/ });
}

/** Each severity heading with the moves listed under it. */
async function momentGroups(): Promise<[string | null, (string | undefined)[]][]> {
  await screen.findByRole('list', { name: 'Blunders' });
  return screen.getAllByRole('heading', { level: 4 }).map((heading) => [
    heading.textContent,
    within(screen.getByRole('list', { name: heading.textContent.replace(/ \(\d+\)$/, '') }))
      .getAllByRole('button')
      .map((button) => button.querySelector('strong')?.textContent),
  ]);
}

function longGame() {
  return aGameListItem({
    offBook: undefined,
    moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'b1c3', 'g8f6', 'd2d3'],
    sanMoves: ['e4', 'e5', 'Bc4', 'Nc6', 'Nc3', 'Nf6', 'd3'],
  });
}

/** An analysis flagging my moves at the given plies. */
function flaggedAs(...moves: [number, 'inaccuracy' | 'mistake' | 'blunder'][]) {
  const { result } = aGameAnalysis();
  const sans = longGame().sanMoves;
  const flag = result!.flagged[0]!;
  return aGameAnalysis({
    result: {
      ...result!,
      flagged: moves.map(([ply, classification]) => ({ ...flag, ply, san: sans[ply]!, classification })),
    },
  });
}

/** White's clock 599 then 97, Black's 590; 10 minutes. */
function clockedGame() {
  return aGameListItem({
    offBook: undefined,
    clockControl: { baseSeconds: 600, incrementSeconds: 0 },
    clocks: [
      { clock: 599, spent: 1 },
      { clock: 590, spent: 10 },
      { clock: 97, spent: 2 },
    ],
  });
}

/** The analysed game with its key moment 2.Bc4 open. */
async function openMoment() {
  const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), scoredAnalysis());
  await current!.user.click(await moment(/2\. Bc4/));
  await waitFor(() => expect(squaresHeld('c4', 'f1')).toEqual(['f1']));
  return api;
}

/** Makes my move on the board, once it takes moves. */
async function playOwn(from: string, to: string) {
  await moveOnBoard(from, to, () => expect(squaresHeld(from, to)).toEqual([to]));
}

async function yourLine(): Promise<HTMLElement> {
  return screen.findByRole('region', { name: 'Your line' });
}

function lineButtons(card: HTMLElement): (string | null)[] {
  return within(within(card).getByRole('list', { name: 'Engine lines' }))
    .getAllByRole('button')
    .map((button) => button.textContent);
}

function answers(api: Awaited<ReturnType<typeof openGame>>) {
  return api.requestsTo('POST', '/api/train/answers').map((request) => request.body);
}

function currentMove(): string | null | undefined {
  const moves = screen.getByRole('list', { name: 'Moves' });
  return moves.querySelector('[aria-current="step"]')?.textContent;
}

/** Opens `aGameListItem()` with its analysis and shows the game position after `san`. */
async function openAt(san: string, analysis = scoredAnalysis()) {
  const api = await openGame(aGameListItem({ offBook: undefined }), movesTab(), analysis);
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
    [epdAfter('1.e4 e5 2.d4')]: [
      [250, 'e5d4'],
      [260, 'b8c6'],
      [270, 'd7d6'],
    ],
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

/** `scoredAnalysis()` where 1.e4 is a key moment too (best d4). */
function twoMoments() {
  const { result } = scoredAnalysis();
  const bc4 = result!.flagged[0]!;
  const e4 = {
    ...bc4,
    ply: 0,
    san: 'e4',
    uci: 'e2e4' as Uci,
    classification: 'mistake' as const,
    winBefore: 60,
    winAfter: 52,
    bestSan: 'd4',
    bestUci: 'd2d4' as Uci,
    facts: { ...bc4.facts, bestLine: ['d4'], refutation: [] },
  };
  return aGameAnalysis({
    result: {
      ...result!,
      positions: result!.positions.map((position, index) =>
        index === 0 ? { ...position, bestUci: 'd2d4' as Uci } : position,
      ),
      moves: result!.moves.map((move, index) => (index === 0 ? { ...move, classification: 'mistake' } : move)),
      flagged: [e4, bc4],
    },
  });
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
