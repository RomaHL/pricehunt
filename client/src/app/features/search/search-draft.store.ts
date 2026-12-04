import { Injectable, signal } from '@angular/core';
import { SearchFormValue } from './components/search-form/search-form.model';

@Injectable()
export class SearchDraftStore {
  private readonly draftState = signal<SearchFormValue | null>(null);

  readonly draft = this.draftState.asReadonly();

  save(value: SearchFormValue): void {
    this.draftState.set(value);
  }
}
