import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { env } from '../../../../environments/environment';
import { GetMasterByIdGQL, GetMasterByIdQuery, ProcedureType } from '../../../../generated/graphql';
import { RevealDirective } from '../../../shared/directives/reveal.directive';

type Master = GetMasterByIdQuery['getMasterById'][number];
type WorkPlace = Master['workPlaces'][number];
type State = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; master: Master };

interface Photo { src: string; type: ProcedureType; workId: number }

/** Public profile of one master: /masters/:id */
@Component({
  selector: 'app-master-page',
  standalone: true,
  imports: [TranslatePipe, RouterLink, RevealDirective],
  templateUrl: './master-page.component.html',
  styleUrl: './master-page.component.scss',
})
export default class MasterPageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly gql = inject(GetMasterByIdGQL);
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);

  readonly serverUrl = env.SERVER_URL;

  readonly state = toSignal(
    this.route.paramMap.pipe(
      map(p => Number(p.get('id'))),
      switchMap(id => this.gql.fetch({ id }, { fetchPolicy: 'network-only' }).pipe(
        map((res): State => {
          const master = res.data?.getMasterById?.[0];
          if (!master) return { status: 'missing' };
          this.title.setTitle(`${master.user.userName} · Rames Davarkmevt`);
          return { status: 'ready', master };
        }),
        catchError(() => of<State>({ status: 'missing' })),
        startWith<State>({ status: 'loading' }),
      )),
    ),
    { initialValue: { status: 'loading' } as State },
  );

  readonly master = computed(() => {
    const s = this.state();
    return s.status === 'ready' ? s.master : null;
  });

  readonly initials = computed(() =>
    (this.master()?.user.userName ?? '')
      .split(/[._\s-]/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join(''),
  );

  readonly places = computed(() =>
    [...(this.master()?.workPlaces ?? [])].sort((a, b) =>
      Number(b.isCurrent) - Number(a.isCurrent) || String(b.startDate).localeCompare(String(a.startDate))),
  );

  readonly current = computed(() => this.places().filter(p => p.isCurrent));

  // ── Portfolio ──
  readonly filter = signal<ProcedureType | null>(null);

  /** every photo of every work, newest work first */
  readonly photos = computed<Photo[]>(() =>
    [...(this.master()?.works ?? [])]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)))
      .flatMap(w => w.pictures.map(src => ({ src, type: w.procedureType, workId: w.id }))),
  );

  readonly photoTypes = computed(() => Array.from(new Set(this.photos().map(p => p.type))));

  readonly shown = computed(() => {
    const f = this.filter();
    return f ? this.photos().filter(p => p.type === f) : this.photos();
  });

  // ── Lightbox ──
  readonly open = signal<number | null>(null);
  readonly openPhoto = computed(() => {
    const i = this.open();
    return i == null ? null : this.shown()[i] ?? null;
  });

  step(delta: number): void {
    const i = this.open();
    const n = this.shown().length;
    if (i == null || !n) return;
    this.open.set((i + delta + n) % n);
  }

  @HostListener('document:keydown', ['$event'])
  onKey(e: KeyboardEvent): void {
    if (this.open() == null) return;
    if (e.key === 'Escape') this.open.set(null);
    if (e.key === 'ArrowRight') this.step(1);
    if (e.key === 'ArrowLeft') this.step(-1);
  }

  /** "May 2023 – now" */
  period(p: WorkPlace): string {
    const end = p.endDate ? this.monthYear(p.endDate) : this.translate.instant('master.places.now');
    return `${this.monthYear(p.startDate)} – ${end}`;
  }

  private monthYear(iso: string): string {
    const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
    if (isNaN(d.getTime())) return String(iso);
    const lang = this.translate.currentLang || 'en';
    return new Intl.DateTimeFormat(lang === 'ka' ? 'ka-GE' : 'en-GB', { month: 'short', year: 'numeric' }).format(d);
  }
}
