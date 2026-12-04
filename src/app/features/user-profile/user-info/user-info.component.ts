import { TranslatePipe } from '@ngx-translate/core';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { env } from '../../../../environments/environment';
import { MasterService } from '../../masters/services/master.service';
import { SoonerService } from '../../../shared/services/sooner.service';
import { RefreshUser } from '../../../store/user-state/user.actions';
import { Observable } from 'rxjs';
import { Store } from '@ngxs/store';
import { IUser } from '../../../store/user-state/user.model';
import { UserSelectors } from '../../../store/user-state/user.selector';

@Component({
  selector: 'app-user-info',
  imports: [TranslatePipe, DatePipe],
  templateUrl: './user-info.component.html',
  styleUrl: './user-info.component.scss'
})
export default class UserInfoComponent {
 private readonly store = inject(Store);

  readonly user$: Observable<IUser | null> = this.store.select(UserSelectors.getUser);
  readonly user = this.store.selectSignal(UserSelectors.getUser);

  readonly initials = computed(() => {
    const name = this.user()?.userName ?? '';
    return name
      .split(/[._\s-]/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('');
  });

  // ── Profile photo ──
  private readonly masters = inject(MasterService);
  private readonly sooner = inject(SoonerService);
  readonly serverUrl = env.SERVER_URL;
  readonly uploading = signal(false);

  onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = ''; // the same file can be picked again
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.sooner.error('profile.photo.wrongType');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.sooner.error('profile.photo.tooBig');
      return;
    }
    this.uploading.set(true);
    this.masters.setProfilePicture(file).subscribe({
      next: () => this.done('profile.photo.updated'),
      error: () => { this.uploading.set(false); this.sooner.error('profile.photo.failed'); },
    });
  }

  removePhoto(): void {
    this.uploading.set(true);
    this.masters.removeProfilePicture().subscribe({
      next: () => this.done('profile.photo.removed'),
      error: () => { this.uploading.set(false); this.sooner.error('profile.photo.failed'); },
    });
  }

  private done(message: string): void {
    this.store.dispatch(new RefreshUser()).subscribe(() => {
      this.uploading.set(false);
      this.sooner.success(message);
    });
  }
}
