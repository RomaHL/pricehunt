import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SUPPLIER_STATE } from '../../lib/search-status';
import { SupplierProgress } from '../../search.store';

@Component({
  selector: 'ph-supplier-status-strip',
  imports: [MatIconModule, MatTooltipModule],
  templateUrl: './supplier-status-strip.html',
  styleUrl: './supplier-status-strip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SupplierStatusStrip {
  readonly suppliers = input.required<readonly SupplierProgress[]>();

  protected readonly states = SUPPLIER_STATE;
}
