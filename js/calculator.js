function lastDayOfTerm(startMonth, months) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(startMonth) || startMonth.startsWith('0000') ||
      !Number.isSafeInteger(months) || months < 1) {
    return null;
  }

  // Use UTC for calendar arithmetic so local time zones cannot shift a deposit date.
  const end = new Date(`${startMonth}-01T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth() + months, 0);
  return end.getUTCFullYear() <= 9999 ? end.toISOString().slice(0, 10) : null;
}

function interestOnScheduledDeposits(input, rate) {
  const { startMonth, length, contributionDay, customDates = [], monthlyContribution } = input;
  const endDate = lastDayOfTerm(startMonth, length);
  if (!endDate) {
    return 'Choose a valid first month and a term ending by December 9999.';
  }
  if (!Number.isInteger(contributionDay) || contributionDay < 1 || contributionDay > 31) {
    return 'Enter a whole day from 1 to 31.';
  }

  const overrides = new Map();
  for (const date of customDates) {
    const day = new Date(`${date}T00:00:00Z`);
    if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date ||
        date < `${startMonth}-01` || date > endDate) {
      return `Choose a date between ${startMonth}-01 and ${endDate}.`;
    }
    const month = day.getUTCFullYear() * 12 + day.getUTCMonth();
    if (overrides.has(month)) {
      return 'Choose only one contribution date per month.';
    }
    overrides.set(month, day.getUTCDate());
  }

  // Validate all overrides even when the deposits cannot earn interest.
  if (rate === 0 || monthlyContribution === 0) return 0;

  let interest = 0;
  const monthEnd = new Date(`${startMonth}-01T00:00:00Z`);
  const year = monthEnd.getUTCFullYear();
  const firstMonth = monthEnd.getUTCMonth();
  const firstKey = year * 12 + firstMonth;
  for (let i = 0; i < length; i++) {
    monthEnd.setUTCFullYear(year, firstMonth + i + 1, 0);
    const days = monthEnd.getUTCDate();
    const day = overrides.get(firstKey + i) ?? Math.min(contributionDay, days);
    // A dated deposit earns simple prorated interest including its deposit day.
    // All earlier deposits and their interest compound for the full month.
    const fraction = (days - day + 1) / days;
    interest += (i * monthlyContribution + interest + monthlyContribution * fraction) * rate;
  }
  return interest;
}

function calculateInterest(input) {
  const { initialInvestment, monthlyContribution, length, interestRate, contributionTiming = 'beginning' } = input;
  if (!Number.isSafeInteger(length) || length < 0) {
    return { error: 'Enter a whole number of months, zero or greater.' };
  }
  if (![initialInvestment, monthlyContribution, interestRate].every(n => Number.isFinite(n) && n >= 0)) {
    return { error: 'Enter a non-negative investment, contribution and annual rate.' };
  }

  const rate = interestRate / 1200;
  const principal = initialInvestment + monthlyContribution * length;
  // Compute (1 + rate)^length - 1 without losing precision for small rates.
  const growth = Math.expm1(length * Math.log1p(rate));
  let interest = initialInvestment * growth;
  if (length > 0 && contributionTiming === 'specific') {
    const scheduled = interestOnScheduledDeposits(input, rate);
    if (typeof scheduled === 'string') {
      return { error: scheduled };
    }
    interest += scheduled;
  } else if (rate > 0 && length > 0) {
    // End-of-month deposits form an ordinary annuity. Paying at the beginning
    // gives each deposit one more month of growth.
    const annuity = growth / rate;
    interest += monthlyContribution * (annuity - length + (contributionTiming === 'beginning' ? growth : 0));
  }

  const futureValue = principal + interest;
  if (!Number.isFinite(futureValue)) {
    return { error: 'The result is too large. Reduce the amount, rate or duration.' };
  }
  return { futureValue, compoundInterest: interest };
}
