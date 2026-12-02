import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface SupplierSummary {
  readonly id: string;
  readonly name: string;
}

const SUPPLIERS_URL = '/api/suppliers';

@Injectable({ providedIn: 'root' })
export class SuppliersApi {
  private readonly http = inject(HttpClient);

  getAll(): Observable<readonly SupplierSummary[]> {
    return this.http.get<readonly SupplierSummary[]>(SUPPLIERS_URL);
  }
}
