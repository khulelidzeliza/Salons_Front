import { TranslatePipe } from '@ngx-translate/core';
import { Component, inject } from '@angular/core';
import { Store } from '@ngxs/store';
import { SalonSelectors } from '../../../store/salon-state/salon-selector';
import { map } from 'rxjs';
import { Genders, ProcedureFilterInput, SalonFilterInput } from '../../../../generated/graphql';
import { GetSalons, GetMySalons } from '../../../store/salon-state/salon-actions';
import { CatalogFilters, FilterBarComponent } from '../components/filter-bar/filter-bar/filter-bar.component';
import { SalonCardComponent } from '../components/salon-card/salon-card/salon-card.component';
import { AsyncPipe } from '@angular/common';
import { Router } from '@angular/router';
import { UserSelectors } from '../../../store/user-state/user.selector';
import { ToggleFavorite } from '../../../store/user-state/user.actions';
import { ConfirmModalComponent } from '../../../shared/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-salon-page',
  imports: [SalonCardComponent, FilterBarComponent, AsyncPipe, ConfirmModalComponent, TranslatePipe],
  templateUrl: './hero-page.component.html',
  styleUrls: ['./hero-page.component.scss']
})
export default class SalonPageComponent {

  private readonly store = inject(Store);
  private readonly router = inject(Router);

  readonly favoriteIds = this.store.selectSignal(UserSelectors.favoriteSalonIds);
  private readonly isSignedIn = this.store.selectSignal(UserSelectors.isAuthorized);
  showLoginRequired = false;

  salons$ = this.store.select(SalonSelectors.items);
  loading$ = this.store.select(SalonSelectors.loading);
  totalCount$ = this.salons$.pipe(map(s => s.length));

  ngOnInit() {
    this.store.dispatch([new GetSalons(), new GetMySalons()]);

  }
  onFiltersChange(filters: CatalogFilters): void {
    this.store.dispatch(new GetSalons(this.buildWhere(filters)));
  }


  private buildWhere(filters: CatalogFilters): SalonFilterInput | null {
    const conditions: SalonFilterInput[] = [];

    if (filters.search.trim()) {
      const term = filters.search.trim();
      conditions.push({
        or: [
          { englishName: { contains: term } },
          { georgianName: { contains: term } },
          { location: { contains: term } },
        ]
      });
    }

    if (filters.price) {
      conditions.push({ price: { eq: filters.price } });
    }

    // Category and "For: Women / Men" must match the SAME procedure
    // (e.g. a salon whose Hair procedure is for men — not Hair for women + Barber for men).
    const procedure: ProcedureFilterInput = {};
    if (filters.category) {
      procedure.procedureType = { eq: filters.category };
    }
    if (filters.audience) {
      // procedures marked "everyone" (OTHER) count for both
      const genders: Genders[] = filters.audience === 'WOMEN' ? ['FEMALE', 'OTHER'] : ['MALE', 'OTHER'];
      procedure.gender = { in: genders };
    }
    if (Object.keys(procedure).length) {
      conditions.push({ procedures: { some: procedure } });
    }

    if (conditions.length === 0) return null;
    if (conditions.length === 1) return conditions[0];
    return { and: conditions };
  }

  onToggleFavorite(salon: { id: number; englishName: string; georgianName: string; pictures: string[]; location: string }): void {
    if (!this.isSignedIn()) {
      this.showLoginRequired = true;
      return;
    }
    const { id, englishName, georgianName, pictures, location } = salon;
    this.store.dispatch(new ToggleFavorite({ id, englishName, georgianName, pictures, location }));
  }

  goToSignIn(): void {
    this.showLoginRequired = false;
    this.router.navigate(['/auth/sign-in']);
  }

}
