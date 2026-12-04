import { Component, Input, computed, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { GetSalonByIdQuery } from '../../../../../generated/graphql';
import { env } from '../../../../../environments/environment';

type TeamMember = GetSalonByIdQuery['getSalonById'][number]['team'][number];

@Component({
  selector: 'app-salon-team',
  standalone: true,
  imports: [RouterLink, TranslatePipe],
  templateUrl: './salon-team.component.html',
  styleUrl: './salon-team.component.scss',
})
export class SalonTeamComponent {
  readonly serverUrl = env.SERVER_URL;
  private readonly all = signal<TeamMember[]>([]);

  @Input() set team(value: TeamMember[] | null | undefined) {
    this.all.set(value ?? []);
  }

  /** current members only, one card per master */
  readonly members = computed(() => {
    const seen = new Set<number>();
    return this.all().filter(m => m.isCurrent && !seen.has(m.masterProfile.id) && seen.add(m.masterProfile.id));
  });

  initials(name: string): string {
    return name.split(/[._\s-]/).filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('');
  }
}
