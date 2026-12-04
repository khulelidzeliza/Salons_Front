import { Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Store } from '@ngxs/store';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { env } from '../../../../environments/environment';
import { GetSalonsGQL, ProcedureType } from '../../../../generated/graphql';
import { UserSelectors } from '../../../store/user-state/user.selector';
import { IUser } from '../../../store/user-state/user.model';
import { RefreshUser } from '../../../store/user-state/user.actions';
import { PROCEDURE_TYPES } from '../../../store/procedure-state/procedure-model';
import { SoonerService } from '../../../shared/services/sooner.service';
import { ConfirmModalComponent } from '../../../shared/confirm-modal/confirm-modal.component';
import { MasterService, WorkPlaceBody } from '../../masters/services/master.service';

type Profile = NonNullable<IUser['masterProfile']>;
type WorkPlace = Profile['workPlaces'][number];

const OTHER = 'other';
const MAX_PHOTOS = 10;

/**
 * Profile section for masters: "Become a master" for everyone else,
 * then about / work history / portfolio editing.
 */
@Component({
  selector: 'app-user-master',
  standalone: true,
  imports: [TranslatePipe, RouterLink, ConfirmModalComponent],
  templateUrl: './user-master.component.html',
  styleUrl: './user-master.component.scss',
})
export default class UserMasterComponent {
  private readonly store = inject(Store);
  private readonly masters = inject(MasterService);
  private readonly sooner = inject(SoonerService);
  private readonly translate = inject(TranslateService);
  private readonly salonsGql = inject(GetSalonsGQL);

  readonly serverUrl = env.SERVER_URL;
  readonly types = PROCEDURE_TYPES;
  readonly OTHER = OTHER;
  readonly maxPhotos = MAX_PHOTOS;

  readonly user = this.store.selectSignal(UserSelectors.getUser);
  readonly profile = computed(() => this.user()?.masterProfile ?? null);

  readonly busy = signal(false);

  // ── Become a master ──
  becomeMaster(): void {
    this.run(this.masters.becomeMaster(), 'master.toast.created');
  }

  // ── About ──
  readonly bio = signal('');
  readonly years = signal(0);
  readonly specialties = signal<ProcedureType[]>([]);
  readonly instagram = signal('');
  readonly openToWork = signal(false);

  constructor() {
    // Fill the form whenever a fresh profile comes from the API
    effect(() => {
      const p = this.profile();
      if (!p) return;
      this.bio.set(p.bio ?? '');
      this.years.set(p.yearsOfExperience ?? 0);
      this.specialties.set([...(p.specialties ?? [])]);
      this.instagram.set(p.instagramLink ?? '');
      this.openToWork.set(!!p.isOpenToWork);
    });
  }

  toggleSpecialty(t: ProcedureType): void {
    const list = this.specialties();
    this.specialties.set(list.includes(t) ? list.filter(x => x !== t) : [...list, t]);
  }

  value(e: Event): string {
    return (e.target as HTMLInputElement).value;
  }

  saveAbout(): void {
    const years = Math.max(0, Math.min(70, Math.round(Number(this.years()) || 0)));
    this.run(this.masters.updateProfile({
      bio: this.bio().trim() || null,
      yearsOfExperience: years,
      specialties: this.specialties(),
      instagramLink: this.instagram().trim() || null,
      isOpenToWork: this.openToWork(),
    }), 'master.toast.saved');
  }

  // ── Salons on the site (for the pickers) ──
  readonly salons = signal<{ id: number; name: string }[]>([]);
  private salonsLoaded = false;

  private loadSalons(): void {
    if (this.salonsLoaded) return;
    this.salonsLoaded = true;
    this.salonsGql.fetch({}).subscribe({
      next: res => this.salons.set(
        (res.data?.getSalons ?? [])
          .map(s => ({ id: s.id, name: s.englishName }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
      error: () => (this.salonsLoaded = false),
    });
  }

  salonName(id: number | null): string {
    return this.salons().find(s => s.id === id)?.name ?? '';
  }

  // ── Work history ──
  readonly placeFormOpen = signal(false);
  editingPlaceId: number | null = null;
  readonly placeSalon = signal<string>(OTHER);   // salon id as text, or "other"
  readonly placeName = signal('');
  readonly placePosition = signal('');
  readonly placeStart = signal('');
  readonly placeEnd = signal('');
  readonly placeCurrent = signal(true);
  readonly today = new Date().toISOString().slice(0, 10);

  readonly sortedPlaces = computed(() =>
    [...(this.profile()?.workPlaces ?? [])].sort((a, b) =>
      Number(b.isCurrent) - Number(a.isCurrent) || String(b.startDate).localeCompare(String(a.startDate))),
  );

  readonly placeError = computed(() => {
    if (this.placeSalon() === OTHER && !this.placeName().trim()) return 'master.places.nameRequired';
    if (!this.placeStart()) return 'master.places.startRequired';
    if (this.placeStart() > this.today) return 'master.places.startFuture';
    if (!this.placeCurrent() && this.placeEnd() && this.placeEnd() < this.placeStart()) return 'master.places.endBeforeStart';
    return null;
  });

  openPlaceForm(place?: WorkPlace): void {
    this.loadSalons();
    this.editingPlaceId = place?.id ?? null;
    this.placeSalon.set(place?.salonId != null ? String(place.salonId) : OTHER);
    this.placeName.set(place?.salonId != null ? '' : place?.salonName ?? '');
    this.placePosition.set(place?.position ?? '');
    this.placeStart.set(place ? String(place.startDate).slice(0, 10) : '');
    this.placeEnd.set(place?.endDate ? String(place.endDate).slice(0, 10) : '');
    this.placeCurrent.set(place ? place.isCurrent : true);
    this.placeFormOpen.set(true);
  }

  savePlace(): void {
    if (this.placeError()) return;
    const salonId = this.placeSalon() === OTHER ? null : Number(this.placeSalon());
    const body: WorkPlaceBody = {
      salonId,
      salonName: salonId == null ? this.placeName().trim() : null,
      position: this.placePosition().trim() || null,
      startDate: this.placeStart(),
      endDate: this.placeCurrent() ? null : (this.placeEnd() || null),
    };
    const call = this.editingPlaceId == null
      ? this.masters.addWorkPlace(body)
      : this.masters.updateWorkPlace(this.editingPlaceId, body);
    this.run(call, 'master.toast.saved', () => this.placeFormOpen.set(false));
  }

  /** "May 2023 – now" in the current language */
  period(p: WorkPlace): string {
    const start = this.monthYear(p.startDate);
    const end = p.endDate ? this.monthYear(p.endDate) : this.translate.instant('master.places.now');
    return `${start} – ${end}`;
  }

  private monthYear(iso: string): string {
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
    if (isNaN(d.getTime())) return String(iso);
    const lang = this.translate.currentLang || 'en';
    return new Intl.DateTimeFormat(lang === 'ka' ? 'ka-GE' : 'en-GB', { month: 'short', year: 'numeric' }).format(d);
  }

  // ── Portfolio ──
  readonly workFormOpen = signal(false);
  readonly workType = signal<ProcedureType>('HAIR');
  readonly workSalon = signal<string>('');      // salon id as text, '' = none
  readonly workFiles = signal<{ file: File; url: string }[]>([]);

  readonly works = computed(() =>
    [...(this.profile()?.works ?? [])].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
  );

  openWorkForm(): void {
    this.loadSalons();
    this.clearFiles();
    const first = this.specialties()[0] ?? 'HAIR';
    this.workType.set(first);
    this.workSalon.set('');
    this.workFormOpen.set(true);
  }

  closeWorkForm(): void {
    this.clearFiles();
    this.workFormOpen.set(false);
  }

  onWorkFiles(event: Event): void {
    const input = event.target as HTMLInputElement;
    const picked = Array.from(input.files ?? []);
    input.value = '';
    const ok = picked.filter(f => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) && f.size <= 10 * 1024 * 1024);
    if (ok.length < picked.length) this.sooner.error('master.works.badFiles');
    const room = MAX_PHOTOS - this.workFiles().length;
    this.workFiles.set([...this.workFiles(), ...ok.slice(0, room).map(file => ({ file, url: URL.createObjectURL(file) }))]);
  }

  removeFile(i: number): void {
    const list = [...this.workFiles()];
    const [gone] = list.splice(i, 1);
    if (gone) URL.revokeObjectURL(gone.url);
    this.workFiles.set(list);
  }

  saveWork(): void {
    if (!this.workFiles().length) return;
    const salonId = this.workSalon() ? Number(this.workSalon()) : null;
    this.run(
      this.masters.addWork(this.workType(), salonId, this.workFiles().map(f => f.file)),
      'master.toast.workAdded',
      () => this.closeWorkForm(),
    );
  }

  private clearFiles(): void {
    this.workFiles().forEach(f => URL.revokeObjectURL(f.url));
    this.workFiles.set([]);
  }

  // ── Deleting ──
  readonly pendingDelete = signal<{ kind: 'place' | 'work'; id: number } | null>(null);

  confirmDelete(): void {
    const d = this.pendingDelete();
    if (!d) return;
    const call = d.kind === 'place' ? this.masters.deleteWorkPlace(d.id) : this.masters.deleteWork(d.id);
    this.run(call, 'master.toast.deleted', () => this.pendingDelete.set(null));
  }

  // ── shared ──
  /** Call the API, then re-read the user so the page shows the change */
  private run(call: Observable<unknown>, success: string, after?: () => void): void {
    this.busy.set(true);
    call.subscribe({
      next: () => {
        this.store.dispatch(new RefreshUser()).subscribe(() => {
          this.busy.set(false);
          after?.();
          this.sooner.success(success);
        });
      },
      error: err => {
        this.busy.set(false);
        const detail = err?.error?.detail || err?.error?.title;
        this.sooner.error(typeof detail === 'string' ? detail : 'master.toast.failed');
      },
    });
  }
}
