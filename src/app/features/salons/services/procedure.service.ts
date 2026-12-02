import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Genders, ProcedureType } from '../../../../generated/graphql';
import { ProcedurePayload } from '../../../store/procedure-state/procedure-model';

export interface UpdateProcedurePayload {
  procedureId: number;
  procedureType: ProcedureType;
  gender: Genders;
  masters: string[];
  /** Existing photo paths to keep (anything not listed is deleted) */
  keepFinishedWorks: string[];
  /** New photos to upload */
  newFinishedWorks: File[];
}

/** The API answers 200 with { isSuccess, error } even when it refuses a change */
interface ApiResult { isSuccess?: boolean; error?: { status: number; message: string } | null; }

/** Turns a refused Result (e.g. "not the owner") into an error, so the editor shows it instead of "Saved" */
const failOnRefused = map((res: unknown) => {
  const r = res as ApiResult | null;
  if (r && r.isSuccess === false) throw r.error ?? { status: 400, message: 'Request failed' };
  return res;
});

@Injectable({ providedIn: 'root' })
export class ProcedureService {
  private readonly base = `/Procedure`;

  constructor(private http: HttpClient) {}

  addProcedure(salonId: number, userId: number, p: ProcedurePayload): Observable<unknown> {
    const fd = new FormData();
    fd.append('userid', String(userId));
    fd.append('SalonId', String(salonId));
    fd.append('ProcedureType', p.procedureType);
    fd.append('Gender', p.gender ?? 'OTHER');
    p.masters.forEach(m => fd.append('Masters', m));
    p.finishedWorks.forEach(file => fd.append('FinishedWorks', file));

    return this.http.post(`${this.base}/add-procedure`, fd).pipe(failOnRefused);
  }

  updateProcedure(p: UpdateProcedurePayload): Observable<unknown> {
    const fd = new FormData();
    fd.append('ProcedureId', String(p.procedureId));
    fd.append('ProcedureType', p.procedureType);
    fd.append('Gender', p.gender);
    p.masters.forEach(m => fd.append('Masters', m));
    p.keepFinishedWorks.forEach(path => fd.append('KeepFinishedWorks', path));
    p.newFinishedWorks.forEach(file => fd.append('NewFinishedWorks', file));

    return this.http.put(`${this.base}/update-procedure`, fd).pipe(failOnRefused);
  }

  deleteProcedure(procedureId: number): Observable<unknown> {
    return this.http.delete(`${this.base}/delete-procedure/${procedureId}`).pipe(failOnRefused);
  }
}
