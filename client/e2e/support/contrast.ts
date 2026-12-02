import AxeBuilder from '@axe-core/playwright';
import { Page, expect } from '@playwright/test';

export async function expectReadableContrast(page: Page, view: string): Promise<void> {
  const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
  const failures = violations.flatMap((violation) =>
    violation.nodes.map((node) => `${node.target.join(' ')}: ${node.failureSummary ?? ''}`),
  );

  expect(failures, `contrast on ${view}`).toEqual([]);
}
