import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RevealDirective } from '../../../shared/directives/reveal.directive';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ConfirmModalComponent } from '../../../shared/confirm-modal/confirm-modal.component';
import { ToggleFavorite } from '../../../store/user-state/user.actions';
import { map, switchMap, tap } from 'rxjs/operators';
import { BehaviorSubject, combineLatest } from 'rxjs';
import { Store } from '@ngxs/store';
import { SalonHeroComponent } from '../components/salon-hero/salon-hero/salon-hero.component';
import { SalonServicesComponent } from '../components/salon-services/salon-services/salon-services.component';
import { SalonResultsComponent } from '../components/salon-results/salon-results/salon-results.component';
import { SalonMastersComponent } from '../components/salon-masters/salon-masters/salon-masters.component';
import { SalonContactComponent } from '../components/salon-contact/salon-contact/salon-contact.component';
import { SalonActionBarComponent } from '../components/salon-action-bar/salon-action-bar/salon-action-bar.component';
import { SalonReviewsComponent } from '../components/salon-reviews/salon-reviews.component';
import { EditSalonModalComponent } from '../../../shared/edit-salon-modal/edit-salon-modal.component';
import { SalonSelectors } from '../../../store/salon-state/salon-selector';
import { UserSelectors } from '../../../store/user-state/user.selector';
import { GetSalonById } from '../../../store/salon-state/salon-actions';
import { SalonDetail } from '../../../store/salon-state/salon-modal';
import { ProcedureType } from '../../../../generated/graphql';
import { ProcedureEditorComponent, EditableProcedure } from '../../../shared/procedure-editor/procedure-editor.component';
import { SalonTeamComponent } from '../components/salon-team/salon-team.component';

type SalonProcedure = NonNullable<SalonDetail['procedures']>[number];

@Component({
  selector: 'app-salon-page',
  standalone: true,
  imports: [
    CommonModule,
    RevealDirective,
    SalonHeroComponent,
    SalonServicesComponent,
    SalonResultsComponent,
    SalonMastersComponent,
    SalonContactComponent,
    SalonActionBarComponent,
    SalonReviewsComponent,
    SalonTeamComponent,
    ProcedureEditorComponent,
    EditSalonModalComponent,
    ConfirmModalComponent,
    TranslatePipe,
  ],
  templateUrl: './salon-page.component.html',
  styleUrl: './salon-page.component.scss'
})
export class SalonPageComponent {
  private route = inject(ActivatedRoute);
  private store = inject(Store);

  private selectedType$ = new BehaviorSubject<string | null>(null);
  private salonId = 0;

  private readonly user = this.store.selectSignal(UserSelectors.getUser);
  private readonly router = inject(Router);

  // ── Favorites ──
  readonly favoriteIds = this.store.selectSignal(UserSelectors.favoriteSalonIds);
  showLoginRequired = false;
  loginReason: 'favorite' | 'review' = 'favorite';

  /** Signed-in user's id (null for visitors) — the reviews section uses it to find "your" review */
  currentUserId(): number | null {
    const u = this.user();
    return u ? Number(u.id) : null;
  }

  askToSignIn(reason: 'favorite' | 'review'): void {
    this.loginReason = reason;
    this.showLoginRequired = true;
  }

  /** Reload the salon after a review is posted / edited / deleted (rating and list update) */
  reload(): void {
    this.store.dispatch(new GetSalonById(this.salonId));
  }

  onToggleFavorite(salon: SalonDetail): void {
    if (!this.user()) {
      this.askToSignIn('favorite');
      return;
    }
    this.store.dispatch(new ToggleFavorite({
      id: Number(salon.id),
      englishName: salon.englishName,
      georgianName: salon.georgianName,
      pictures: salon.pictures ?? [],
      location: salon.location,
    }));
  }

  goToSignIn(): void {
    this.showLoginRequired = false;
    this.router.navigate(['/auth/sign-in']);
  }

  salon$ = this.route.paramMap.pipe(
    map(params => Number(params.get('id'))),
    tap(id => {
      this.salonId = id;
      this.store.dispatch(new GetSalonById(id));
    }),
    switchMap(() => this.store.select(SalonSelectors.selectedSalon))
  );

  loading$ = this.store.select(SalonSelectors.loading);

  categories$ = this.salon$.pipe(
    map(salon => Array.from(new Set((salon?.procedures ?? []).map(p => p.procedureType))))
  );

  private matchingProcedures$ = combineLatest([this.salon$, this.selectedType$]).pipe(
    map(([salon, selected]) => {
      const procedures = salon?.procedures ?? [];
      if (!procedures.length) return [];
      const type = selected ?? procedures[0].procedureType;
      return procedures.filter(p => p.procedureType === type);
    })
  );

  workingResultProcedures$ = this.matchingProcedures$;

  masters$ = this.matchingProcedures$.pipe(
    map(procedures => Array.from(new Set(procedures.flatMap(p => p.masters ?? []))))
  );

  activeCategory$ = this.selectedType$.asObservable();

  onSelectCategory(type: string): void {
    this.selectedType$.next(type);
  }

  // ── Owner mode ──
  /** Only the salon's owner gets the add / edit controls. Visitors never see them. */
  isOwner(salon: SalonDetail | null): boolean {
    const user = this.user();
    return !!user && !!salon && Number(user.id) === Number(salon.userId);
  }

  editorOpen = false;
  editing: EditableProcedure | null = null;
  editInfoOpen = false;

  usedTypes(salon: SalonDetail): string[] {
    return (salon.procedures ?? []).map(p => p.procedureType);
  }

  openAddProcedure(): void {
    this.editing = null;
    this.editorOpen = true;
  }

  /** Opens the procedure shown in the active tab */
  openEditProcedure(procedures: SalonProcedure[]): void {
    const p = procedures[0];
    if (!p) return this.openAddProcedure();
    this.editing = {
      id: Number(p.id),
      procedureType: p.procedureType,
      gender: p.gender ?? 'OTHER',
      masters: [...(p.masters ?? [])],
      finishedWorks: [...(p.finishedWorks ?? [])],
    };
    this.editorOpen = true;
  }

  onProcedureSaved(type: ProcedureType | null): void {
    this.editorOpen = false;
    this.editing = null;
    this.selectedType$.next(type); // null after delete → first tab
    this.store.dispatch(new GetSalonById(this.salonId));
  }

  onInfoClosed(): void {
    this.editInfoOpen = false;
    this.store.dispatch(new GetSalonById(this.salonId));
  }
}
