import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { coachUnavailableMessage } from '@chessbook/domain/games/coach-unavailable-message';
import type { CoachAvailability } from '@chessbook/domain/games/coach-availability';
import { useAskCoach, useGameChat } from '../../queries/games';
import { askedAtLabel, suggestedQuestions } from '../../lib/coach-questions';
import { Button } from '../ui/button';
import { CoachMarkdown } from './coach-markdown';
import type { CoachMoves } from './coach-move-text';
import styles from './games.module.css';

export interface CoachTabProps {
  readonly gameId: string;
  readonly availability: CoachAvailability;
  /** game plies on the board (the start of a variation): the question is about this position */
  readonly ply: number;
  /** the move shown is one of my flagged ones */
  readonly onMyFlag: boolean;
  /** SAN of the game's moves, to name the position */
  readonly sans: readonly string[];
  readonly moves: CoachMoves;
  /** focus the question field when shown */
  readonly focused: boolean;
}

/** The game's conversation with the coach and a question about the position on the board. */
export function CoachTab({ availability, ...chat }: CoachTabProps) {
  if (availability !== 'available') return <p className={styles.hint}>{coachUnavailableMessage(availability)}</p>;
  return <Chat {...chat} />;
}

function Chat({ gameId, ply, onMyFlag, sans, moves, focused }: Omit<CoachTabProps, 'availability'>) {
  const chat = useGameChat(gameId);
  const ask = useAskCoach(gameId);
  const [question, setQuestion] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const askedAtId = useId();
  useEffect(() => {
    if (focused) field.current?.focus();
  }, [focused]);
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
                  <span className={styles.hint}>{askedAtLabel(message.ply, sans)} · </span>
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
      <div className={styles.suggestions}>
        {suggestedQuestions(onMyFlag).map((suggestion) => (
          <Button
            key={suggestion}
            size="sm"
            disabled={ask.isPending}
            onClick={() => ask.mutate({ question: suggestion, ply })}
          >
            {suggestion}
          </Button>
        ))}
      </div>
      <p className={styles.hint} id={askedAtId}>
        {askedAtLabel(ply, sans)}
      </p>
      <form className={styles.chatForm} onSubmit={send}>
        <textarea
          ref={field}
          className={styles.chatInput}
          aria-label="Ask your coach"
          aria-describedby={askedAtId}
          placeholder="Ask about this position"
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
