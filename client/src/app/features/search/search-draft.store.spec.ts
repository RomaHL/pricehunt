import { TestBed } from '@angular/core/testing';
import { SearchFormValue } from './components/search-form/search-form.model';
import { SearchDraftStore } from './search-draft.store';

describe('SearchDraftStore', () => {
  it('starts empty and keeps the last saved form value', () => {
    TestBed.configureTestingModule({ providers: [SearchDraftStore] });
    const store = TestBed.inject(SearchDraftStore);
    const value: SearchFormValue = {
      from: 'Rotter',
      to: '',
      dates: { start: new Date(2026, 11, 10), end: null },
      supplierIds: ['bluewake'],
    };

    expect(store.draft()).toBeNull();
    store.save(value);
    expect(store.draft()).toBe(value);
  });
});
