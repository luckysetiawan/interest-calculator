import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CompoundInterestCalculatorComponent } from './compound-interest-calculator.component';

describe('CompoundInterestCalculatorComponent', () => {
  it('displays the calculated value and interest after submitting the form', async () => {
    const fixture = TestBed.createComponent(CompoundInterestCalculatorComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const form = fixture.nativeElement as HTMLElement;
    expect(form.textContent).not.toContain('Future Value:');

    const values = ['1000', '100', '2', '12'];
    form.querySelectorAll('input').forEach((input, index) => {
      input.value = values[index];
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    form.querySelector('button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.futureValue).toBeCloseTo(1223.11);
    expect(form.textContent).toMatch(/Future Value:\s*Rp\s*1,223\.11/);
    expect(form.textContent).toMatch(/Compound Interest:\s*Rp\s*23\.11/);
  });
});
