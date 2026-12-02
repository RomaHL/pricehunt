import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface Port {
  readonly code: string;
  readonly name: string;
  readonly country: string;
}

const LOCATIONS_URL = '/api/locations';

@Injectable({ providedIn: 'root' })
export class LocationsApi {
  private readonly http = inject(HttpClient);

  getAll(): Observable<readonly Port[]> {
    return this.http.get<readonly Port[]>(LOCATIONS_URL);
  }
}
