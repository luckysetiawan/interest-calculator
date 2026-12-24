const form = document.querySelector('#interest-form');
const fields = form.elements;
const months = fields.namedItem('length');
const timing = fields.contributionTiming;
const timingHint = document.querySelector('#timing-hint');
const schedule = document.querySelector('#schedule');
const startMonth = fields.startMonth;
const exceptions = document.querySelector('#exceptions');
const dates = document.querySelector('#dates');
const dateInputs = dates.getElementsByTagName('input');
const dateRow = document.querySelector('#date-row').content.firstElementChild;
const dateTemplate = dateRow.querySelector('input');
const addDate = document.querySelector('#add-date');
const error = document.querySelector('#error');
const dateError = document.querySelector('#date-error');
const result = document.querySelector('#result');
const balance = document.querySelector('#future-value');
const deposits = document.querySelector('#deposits');
const interest = document.querySelector('#interest');
const share = document.querySelector('#share');
const rows = document.querySelectorAll('.comparison tbody tr');
const money = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 });
const hints = {
  beginning: 'Each deposit earns interest for the full month.',
  end: 'Each deposit starts earning interest the following month.',
  specific: 'Interest accrues from the day of each deposit through month-end.'
};

const today = new Date();
startMonth.defaultValue = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0');
if (startMonth.type === 'text') document.querySelector('#month-format').hidden = false;

const helpButton = document.querySelector('#help');
const helpDialog = document.querySelector('#help-dialog');
helpButton.addEventListener('click', () => {
  helpDialog.showModal();
  helpDialog.scrollTop = 0;
});
helpDialog.addEventListener('close', () => helpButton.focus({ preventScroll: true }));

// The form fills the dialog, so only the backdrop targets the dialog itself.
if (!('closedBy' in helpDialog)) {
  helpDialog.addEventListener('click', event => {
    if (event.target === helpDialog) helpDialog.close();
  });
}

// One source of truth for each number. The display adds grouping only while at rest.
const syncParameters = Array.from(form.querySelectorAll('.parameter'), parameter => {
  const input = parameter.querySelector('input[type=number]');
  const display = input.nextElementSibling;
  const slider = parameter.querySelector('input[type=range]');
  const syncSlider = slider && setupSlider(input, slider);
  const unit = parameter.querySelector('.unit').textContent;

  function sync() {
    const raw = input.value;
    const grouped = unit === 'Rp' && !/e/i.test(raw)
      ? raw.replace(/^\d+/, digits => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','))
      : raw;
    const text = grouped || '—';
    setText(display, text);
    const digits = unit === 'Rp' ? Math.max(10, text.length) : text.length;
    parameter.style.setProperty('--digits', digits);
    if (syncSlider) {
      const spokenUnit = unit === '%' ? 'percent' : input.valueAsNumber === 1 ? 'month' : 'months';
      syncSlider(raw ? text + ' ' + spokenUnit : 'Not set');
    }
  }

  input.addEventListener('input', sync);
  input.addEventListener('focus', () => {
    const value = input.value;
    input.select();
    // WebKit can place the caret after focus. Leave subsequent taps and edits alone.
    requestAnimationFrame(() => {
      if (document.activeElement === input && input.value === value) input.select();
    });
  });
  return sync;
});
setupTimingSlider(form.querySelector('.choices'));

function updateAddButton() {
  const full = dates.childElementCount >= months.valueAsNumber;
  if (addDate.hidden !== full) addDate.hidden = full;
}

// New rows inherit current bounds without touching the other date controls.
function setDateLimit(limit, value) {
  if (dateTemplate[limit] === value) return;
  dateTemplate[limit] = value;
  for (const input of dateInputs) input[limit] = value;
}

function updateDateRange() {
  const lastDate = lastDayOfTerm(startMonth.value, months.valueAsNumber);
  const invalidRange = lastDate === null;
  if (exceptions.hidden !== invalidRange) exceptions.hidden = invalidRange;
  if (!lastDate) return;
  setDateLimit('min', startMonth.value + '-01');
  setDateLimit('max', lastDate);
  updateAddButton();
}

function updateTiming() {
  timingHint.textContent = hints[timing.value];
  schedule.hidden = schedule.disabled = timing.value !== 'specific';
  if (!schedule.hidden) updateDateRange();
  for (const row of rows) {
    row.hidden = row.id === 'specific' && schedule.hidden;
    row.setAttribute('aria-current', String(row.id === timing.value));
  }
}

addDate.addEventListener('click', () => {
  const row = dateRow.cloneNode(true);
  row.querySelector('button').addEventListener('click', () => {
    row.remove();
    updateAddButton();
    addDate.focus();
    render();
  });
  dates.append(row);
  updateAddButton();
  row.querySelector('input').focus();
  render();
});

function setText(element, text) {
  if (element.textContent === text) return;
  // Let large amounts wrap between thousands groups without changing the copied value.
  if (text.length > 12 && text.includes(',')) {
    const [first, ...groups] = text.split(',');
    element.replaceChildren(first, ...groups.flatMap(group => [',', document.createElement('wbr'), group]));
  } else {
    element.textContent = text;
  }
}

function showError(element, message) {
  setText(element, message || '');
  const hidden = !message;
  if (element.hidden !== hidden) element.hidden = hidden;
}

function render(submitted = false) {
  const values = {
    initialInvestment: fields.initialInvestment.valueAsNumber,
    monthlyContribution: fields.monthlyContribution.valueAsNumber,
    length: months.valueAsNumber,
    interestRate: fields.interestRate.valueAsNumber,
    startMonth: startMonth.value,
    contributionDay: fields.contributionDay.valueAsNumber
  };
  const estimates = {};
  for (const row of rows) {
    if (row.hidden) continue;
    if (row.id === 'specific' && values.length > 0) {
      values.customDates = Array.from(dateInputs, input => input.value);
    }
    const estimate = calculateInterest({ ...values, contributionTiming: row.id });
    estimates[row.id] = estimate;
    setText(row.cells[1], estimate.error ? '—' : money.format(estimate.compoundInterest));
    setText(row.cells[2], estimate.error ? '—' : money.format(estimate.futureValue));
  }

  const selected = estimates[timing.value];
  // Leave the result blank while the user is replacing a value or picking a date.
  const editing = document.activeElement;
  const incomplete = !submitted && editing instanceof HTMLInputElement && editing.validity.valueMissing;
  const message = incomplete ? '' : selected.error;
  const showBySchedule = !estimates.beginning.error && !schedule.hidden;
  showError(dateError, showBySchedule && message);
  showError(error, !showBySchedule && message);
  const principal = values.initialInvestment + values.monthlyContribution * values.length;
  const fraction = selected.futureValue ? selected.compoundInterest / selected.futureValue : 0;
  const total = selected.error ? '—' : 'Rp ' + money.format(selected.futureValue);
  setText(balance, total);
  balance.style.setProperty('--digits', total.length);
  setText(deposits, selected.error ? '—' : 'Rp ' + money.format(principal));
  setText(interest, selected.error ? '—' : 'Rp ' + money.format(selected.compoundInterest));
  setText(share, selected.error ? '—' : percent.format(fraction) + ' from interest');
  result.classList.toggle('empty', !selected.futureValue);
  result.style.setProperty('--share', (fraction * 100) + '%');
}

// Combine rapid slider input into one update per frame without moving the page.
let frame;
function queueRender() {
  if (!frame) frame = requestAnimationFrame(() => {
    frame = null;
    render();
  });
}

form.addEventListener('input', ({ target }) => {
  if (target.name === 'contributionTiming') updateTiming();
  else if (!schedule.hidden && (target === months || target === startMonth)) updateDateRange();
  queueRender();
});

form.addEventListener('focusout', ({ target }) => {
  if (target.validity?.valueMissing) queueRender();
});

form.addEventListener('submit', event => {
  event.preventDefault();
  render(true);
  const target = !error.hidden ? error : !dateError.hidden ? dateError : result;
  target.scrollIntoView({ block: 'nearest' });
});

function refresh() {
  for (const sync of syncParameters) sync();
  updateTiming();
  render();
}

form.addEventListener('reset', () => {
  dates.replaceChildren();
  // The browser restores the default form values after the reset event.
  requestAnimationFrame(refresh);
});
refresh();
