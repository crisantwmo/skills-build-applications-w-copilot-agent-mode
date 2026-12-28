import { useEffect, useState } from 'react';
import { getJson } from '../api/client.js';

type WorkoutSuggestion = {
  title: string;
  focus?: string;
  minutes?: number;
  difficulty?: string;
  reason: string;
};

type WorkoutsState =
  | { status: 'loading' }
  | { status: 'success'; suggestions: WorkoutSuggestion[] }
  | { status: 'error'; message: string };

export default function Workouts() {
  const [state, setState] = useState<WorkoutsState>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    getJson<{ suggestions: WorkoutSuggestion[] }>('/api/workouts/suggestions/mona%40example.com')
      .then(({ suggestions }) => {
        if (active) setState({ status: 'success', suggestions });
      })
      .catch((error: unknown) => {
        if (active) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : 'Unable to load workout suggestions.',
          });
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">Workout suggestions</h2>
        <p>Recommend workouts from activity patterns.</p>
        {state.status === 'loading' && <p role="status">Loading workout suggestions...</p>}
        {state.status === 'error' && (
          <p role="alert">Unable to load workout suggestions: {state.message}</p>
        )}
        {state.status === 'success' && state.suggestions.length === 0 && (
          <p>No workout suggestions available.</p>
        )}
        {state.status === 'success' && state.suggestions.length > 0 && (
          <ul className="list-group">
            {state.suggestions.map((suggestion, index) => (
              <li className="list-group-item" key={`${suggestion.title}-${index}`}>
                <h3 className="h5">{suggestion.title}</h3>
                <p>
                  {[
                    suggestion.focus,
                    suggestion.minutes !== undefined ? `${suggestion.minutes} minutes` : undefined,
                    suggestion.difficulty,
                  ].filter(Boolean).join(' · ')}
                </p>
                <p>{suggestion.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
