import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ProcedureType } from '../../../../generated/graphql';

export interface MasterProfileBody {
  bio: string | null;
  yearsOfExperience: number;
  specialties: ProcedureType[];
  instagramLink: string | null;
  isOpenToWork: boolean;
}

export interface WorkPlaceBody {
  /** set when the salon is on the site */
  salonId: number | null;
  /** needed when salonId is empty */
  salonName: string | null;
  position: string | null;
  /** "2024-05-01" */
  startDate: string;
  /** null = still works there */
  endDate: string | null;
}

/** REST calls a master makes on their own profile (reading is GraphQL) */
@Injectable({ providedIn: 'root' })
export class MasterService {
  private readonly http = inject(HttpClient);
  private readonly base = `/Masters`;

  becomeMaster(): Observable<void> {
    return this.http.post<void>(`${this.base}/become-master`, {});
  }

  updateProfile(body: MasterProfileBody): Observable<void> {
    return this.http.put<void>(`${this.base}/update-profile`, body);
  }

  addWorkPlace(body: WorkPlaceBody): Observable<void> {
    return this.http.post<void>(`${this.base}/add-workplace`, body);
  }

  updateWorkPlace(id: number, body: WorkPlaceBody): Observable<void> {
    return this.http.put<void>(`${this.base}/update-workplace/${id}`, body);
  }

  deleteWorkPlace(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/delete-workplace/${id}`);
  }

  addWork(procedureType: ProcedureType, salonId: number | null, pictures: File[]): Observable<void> {
    const fd = new FormData();
    fd.append('ProcedureType', procedureType);
    if (salonId != null) fd.append('SalonId', String(salonId));
    pictures.forEach(f => fd.append('Pictures', f, f.name));
    return this.http.post<void>(`${this.base}/add-work`, fd);
  }

  deleteWork(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/delete-work/${id}`);
  }

  // ── Profile photo (any user) ──

  /** Answers with the new photo's path, e.g. "/uploads/users/….jpg" */
  setProfilePicture(file: File): Observable<string> {
    const fd = new FormData();
    fd.append('file', file, file.name);
    return this.http.post<string>(`/Users/profile-picture`, fd);
  }

  removeProfilePicture(): Observable<void> {
    return this.http.delete<void>(`/Users/profile-picture`);
  }
}
