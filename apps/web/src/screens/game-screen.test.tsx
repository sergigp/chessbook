import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Uci } from '@chessbook/domain/chess/uci';
import { routes } from '../routes';
import { fakeGameSource } from '@chessbook/server/testing/fake-game-source';
import { aGameAnalysis, aGameListItem, gameDay, playedGame } from '../test-support/factories';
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

  it('should mark my flagged moves in the move list', async () => {
    await openGame(aGameListItem(), routes.game('lichess:g1'), aGameAnalysis());

    await screen.findByText('71.5%');

    expect(
      within(screen.getByRole('list', { name: 'Moves' }))
        .getByText('??')
        .closest('li')?.textContent,
    ).toBe('2.Bc4??');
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

  it('should play the refutation on the board', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), aGameAnalysis());
    await current!.user.click(await mistake(/2\. Bc4.*blunder/));

    await current!.user.click(screen.getByRole('button', { name: 'Show on board' }));

    await waitFor(() => expect(squaresHeld('d2', 'd3', 'f6', 'g8')).toEqual(['d3', 'f6']));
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

describe('GameScreen coach', () => {
  const coach = (overrides: object = {}) =>
    aGameAnalysis({
      coach: {
        availability: 'available',
        status: 'done',
        summary: 'You missed **Nf3**.\n\n- slow down',
        explanations: [],
        ...overrides,
      },
    });

  it('should show the coach summary with its bold moves and bullets', async () => {
    await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());

    const card = (await screen.findByRole('heading', { name: 'AI coach' })).closest('section')!;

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

  it('should regenerate the summary', async () => {
    const api = await openGame(aGameListItem({ offBook: undefined }), routes.game('lichess:g1'), coach());
    api.overrideRoute('POST', '/api/games/:gameId/coach', () => Response.json({ status: 'pending' }, { status: 202 }));

    await current!.user.click(await screen.findByRole('button', { name: 'Regenerate' }));

    await waitFor(() =>
      expect(api.requestsTo('POST', '/api/games/:gameId/coach').map((request) => request.body)).toEqual([
        { force: true },
      ]),
    );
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

  it('should say when the coach fails to answer', async () => {
    const api = await openAnalysedGame();
    api.failRoute('POST', '/api/games/:gameId/chat', 503, { error: 'The coach took too long to answer' });

    await current!.user.type(await screen.findByRole('textbox', { name: 'Ask your coach' }), 'why?');
    await current!.user.click(screen.getByRole('button', { name: 'Send' }));

    expect((await screen.findByRole('alert')).textContent).toBe('The coach took too long to answer');
  });
});

let current: ReturnType<typeof renderApp> | undefined;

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

/** Of `squares`, those holding a piece, sorted. */
function squaresHeld(...squares: string[]): string[] {
  const held = new Set(
    [...document.querySelectorAll('cg-board piece')].map((piece) => String(Reflect.get(piece, 'cgKey'))),
  );
  return squares.filter((square) => held.has(square)).toSorted();
}
