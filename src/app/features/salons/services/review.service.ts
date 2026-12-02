import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

type ApiResult = { isSuccess?: boolean; error?: unknown } | null;

/** The API answers 200 with { isSuccess: false } when it refuses, so that is turned into an error */
const failOnRefused = map((res: ApiResult) => {
  if (res && res.isSuccess === false) throw res.error ?? new Error('Request failed');
});

@Injectable({ providedIn: 'root' })
export class ReviewService {
  private readonly http = inject(HttpClient);
  private readonly base = `/Reviews`;

  /** Writes the signed-in user's review (1–5 stars). Writing again updates their review. */
  save(salonId: number, star: number, comment: string): Observable<void> {
    return this.http
      .post<ApiResult>(`${this.base}/create-review`, { salonId, star, comment: comment.trim() || null })
      .pipe(failOnRefused);
  }

  /** Deletes one of the signed-in user's own reviews */
  delete(reviewId: number): Observable<void> {
    return this.http.delete<ApiResult>(`${this.base}/delete-review/${reviewId}`).pipe(failOnRefused);
  }
}
