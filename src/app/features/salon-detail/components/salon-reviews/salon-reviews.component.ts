import { Component, EventEmitter, Input, OnChanges, Output, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Star } from '../../../../../generated/graphql';
import { ConfirmModalComponent } from '../../../../shared/confirm-modal/confirm-modal.component';
import { SoonerService } from '../../../../shared/services/sooner.service';
import { ReviewService } from '../../../salons/services/review.service';

export interface SalonReview {
  id: number;
  star: Star;
  comment: string | null;
  authorName: string;
  userId: number;
  createdAt: string;
}

const STAR_VALUE: Record<Star, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
const MAX_COMMENT = 1000;
const FIRST_PAGE = 6;

@Component({
  selector: 'app-salon-reviews',
  standalone: true,
  imports: [TranslatePipe, ConfirmModalComponent],
  templateUrl: './salon-reviews.component.html',
  styleUrl: './salon-reviews.component.scss',
})
export class SalonReviewsComponent implements OnChanges {
  @Input({ required: true }) salonId!: number;
  @Input() salonName = '';
  @Input() reviews: SalonReview[] = [];
  /** Signed-in user's id, or null for visitors */
  @Input() currentUserId: number | null = null;
  /** The owner can't review their own salon */
  @Input() isOwner = false;

  /** A review was posted / edited / deleted — the page should reload the salon */
  @Output() changed = new EventEmitter<void>();
  /** A signed-out visitor tapped "Write a review" */
  @Output() loginRequired = new EventEmitter<void>();

  private readonly reviewService = inject(ReviewService);
  private readonly sooner = inject(SoonerService);
  private readonly translate = inject(TranslateService);

  readonly maxComment = MAX_COMMENT;
  readonly starButtons = [1, 2, 3, 4, 5];

  // ── summary ──
  sorted: (SalonReview & { stars: number })[] = [];
  average = 0;
  distribution: { n: number; pct: number }[] = [];
  mine: SalonReview | null = null;
  showAll = false;

  // ── write / edit sheet ──
  readonly sheetOpen = signal(false);
  readonly draftStars = signal(0);
  readonly draftText = signal('');
  readonly saving = signal(false);

  // ── delete ──
  confirmDelete = false;
  deleting = false;

  ngOnChanges(): void {
    const list = (this.reviews ?? []).map(r => ({ ...r, stars: STAR_VALUE[r.star] ?? 0 }));
    this.sorted = list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const total = this.sorted.length;
    this.average = total ? Math.round((this.sorted.reduce((s, r) => s + r.stars, 0) / total) * 10) / 10 : 0;
    this.distribution = [5, 4, 3, 2, 1].map(n => ({
      n,
      pct: total ? Math.round((this.sorted.filter(r => r.stars === n).length / total) * 100) : 0,
    }));
    this.mine = this.currentUserId == null
      ? null
      : this.sorted.find(r => Number(r.userId) === Number(this.currentUserId)) ?? null;
  }

  /** 4.6 → 5 filled stars, 4.4 → 4 */
  get roundedAverage(): number {
    return Math.round(this.average);
  }

  get visible() {
    return this.showAll ? this.sorted : this.sorted.slice(0, FIRST_PAGE);
  }

  get canPost(): boolean {
    return this.draftStars() > 0 && !this.saving();
  }

  starsText(n: number): string {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
  }

  initials(name: string): string {
    return (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  }

  /** "Aug 2026" / "აგვ. 2026" in the current site language */
  date(iso: string): string {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    const lang = this.translate.currentLang || this.translate.getDefaultLang() || 'en';
    try {
      return new Intl.DateTimeFormat(lang === 'ka' ? 'ka-GE' : 'en-GB', { month: 'short', year: 'numeric' }).format(d);
    } catch {
      return d.toISOString().slice(0, 7);
    }
  }

  isMine(r: SalonReview): boolean {
    return this.currentUserId != null && Number(r.userId) === Number(this.currentUserId);
  }

  openSheet(): void {
    if (this.currentUserId == null) {
      this.loginRequired.emit();
      return;
    }
    const mine = this.mine;
    this.draftStars.set(mine ? STAR_VALUE[mine.star] : 0);
    this.draftText.set(mine?.comment ?? '');
    this.sheetOpen.set(true);
  }

  closeSheet(): void {
    if (!this.saving()) this.sheetOpen.set(false);
  }

  onText(event: Event): void {
    this.draftText.set((event.target as HTMLTextAreaElement).value.slice(0, MAX_COMMENT));
  }

  post(): void {
    if (!this.canPost) return;
    this.saving.set(true);
    const wasEdit = !!this.mine;
    this.reviewService.save(this.salonId, this.draftStars(), this.draftText()).subscribe({
      next: () => {
        this.saving.set(false);
        this.sheetOpen.set(false);
        this.sooner.success(wasEdit ? 'reviews.updated' : 'reviews.posted');
        this.changed.emit();
      },
      error: () => {
        this.saving.set(false);
        this.sooner.error('reviews.saveFailed');
      },
    });
  }

  deleteMine(): void {
    const mine = this.mine;
    if (!mine) return;
    this.deleting = true;
    this.reviewService.delete(mine.id).subscribe({
      next: () => {
        this.deleting = false;
        this.confirmDelete = false;
        this.sooner.success('reviews.deleted');
        this.changed.emit();
      },
      error: () => {
        this.deleting = false;
        this.sooner.error('reviews.deleteFailed');
      },
    });
  }
}
