import { useState, type FormEvent } from 'react';
import { moveNumberLabel } from '@chessbook/domain/chess/move-number';
import { useAskCoach, useGameChat } from '../../queries/games';
import { Button } from '../ui/button';
import { CoachMarkdown } from './coach-markdown';
import type { CoachMoves } from './coach-move-text';
import styles from './games.module.css';

export interface CoachChatProps {
  readonly gameId: string;
  /** plies on the board: the question is about this position */
  readonly ply: number;
  /** a variation is on the board: the question is about the game position it starts from */
  readonly inVariation?: boolean;
  /** SAN of the game's moves, to name the position */
  readonly sans: readonly string[];
  readonly moves: CoachMoves;
}

/** "Ask your coach": the game's conversation and a question about the position on the board. */
export function CoachChat({ gameId, ply, inVariation, sans, moves }: CoachChatProps) {
  const chat = useGameChat(gameId);
  const ask = useAskCoach(gameId);
  const [question, setQuestion] = useState('');
  const where = (at: number) => (at === 0 ? 'start' : `after ${moveNumberLabel(at - 1)} ${sans[at - 1] ?? ''}`.trim());
  const lastMove = ply === 0 ? 'the start' : `${moveNumberLabel(ply - 1)}${sans[ply - 1] ?? ''}`;
  const placeholder = inVariation
    ? `Ask about the game after ${lastMove} (not the variation)`
    : `Ask about the position ${where(ply)}`;
  const send = (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text || ask.isPending) return;
    ask.mutate({ question: text, ply }, { onSuccess: () => setQuestion('') });
  };
  return (
    <div className={styles.chat}>
      {(chat.data ?? []).length > 0 && (
        <ol className={styles.messages} aria-label="Conversation">
          {(chat.data ?? []).map((message, index) => (
            <li key={index} className={styles.message} data-role={message.role}>
              {message.role === 'user' ? (
                <p>
                  <span className={styles.hint}>{where(message.ply)} · </span>
                  {message.text}
                </p>
              ) : (
                <CoachMarkdown className={styles.markdown} text={message.text} moves={moves} />
              )}
            </li>
          ))}
        </ol>
      )}
      {ask.isPending && (
        <p className={styles.hint} role="status">
          Thinking…
        </p>
      )}
      {ask.isError && (
        <p className={styles.chatError} role="alert">
          {ask.error.message}
        </p>
      )}
      <form className={styles.chatForm} onSubmit={send}>
        <textarea
          className={styles.chatInput}
          aria-label="Ask your coach"
          placeholder={placeholder}
          rows={2}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) send(event);
          }}
        />
        <Button type="submit" size="sm" variant="primary" loading={ask.isPending} disabled={!question.trim()}>
          Send
        </Button>
      </form>
    </div>
  );
}
