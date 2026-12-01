import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ph-search-page',
  template: '<h1 class="title">Search</h1>',
  styleUrl: './search.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPage {}
