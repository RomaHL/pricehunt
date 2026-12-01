import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'ph-history-page',
  template: '<h1 class="title">History</h1>',
  styleUrl: './history.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryPage {}
