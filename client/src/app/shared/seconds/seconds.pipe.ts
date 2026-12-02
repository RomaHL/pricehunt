import { Pipe, PipeTransform } from '@angular/core';

const MS_PER_SECOND = 1000;

@Pipe({ name: 'seconds' })
export class SecondsPipe implements PipeTransform {
  transform(milliseconds: number | null): number | null {
    return milliseconds === null ? null : milliseconds / MS_PER_SECOND;
  }
}
