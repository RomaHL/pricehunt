import { Observable, catchError, of } from 'rxjs';

export function orEmptyList<T>(
  source: Observable<readonly T[]>,
  name: string,
): Observable<readonly T[]> {
  return source.pipe(
    catchError((error: unknown) => {
      console.error(`Could not load ${name}`, error);
      return of([]);
    }),
  );
}
