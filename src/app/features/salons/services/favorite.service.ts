import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class FavoriteService {
  private readonly http = inject(HttpClient);
  private readonly base = `/Favorites`;

  /**
   * Adds the salon to the signed-in user's favorites, or removes it if it's already there.
   * The API answers 200 with { isSuccess: false } when it refuses, so that is turned into an error.
   */
  toggle(salonId: number): Observable<void> {
    return this.http.post<{ isSuccess?: boolean; error?: unknown }>(`${this.base}/favorite-item`, { salonid: salonId }).pipe(
      map(res => {
        if (res && res.isSuccess === false) throw res.error ?? new Error('Favorite failed');
      }),
    );
  }
}
