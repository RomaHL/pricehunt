import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Shell } from './core/layout/shell/shell';

@Component({
  selector: 'ph-root',
  imports: [Shell],
  template: '<ph-shell />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {}
