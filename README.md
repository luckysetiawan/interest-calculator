# Interest Calculator

Open [index.html](index.html) in a browser to calculate compound interest in Indonesian rupiah. Keep the `css/` and `js/` folders next to it. The calculator works offline without installation or a build step.

Enter the initial investment and monthly contribution directly in rupiah. The amounts show thousands separators when you finish editing. You can type the investment length and annual interest rate or adjust them with their sliders. The balance and comparison table update as you edit.

Reset restores the example of Rp 10,000,000 to start, Rp 1,000,000 per month, 12 months and a 6% annual rate. It also clears any custom dates.

Press anywhere on a ruler and drag left to decrease or right to increase. The first 24 pixels are neutral. Hold beyond that distance to keep adjusting, and pull farther to go faster. Return to the neutral area or release to stop. An empty field starts from its example value.

Arrow keys adjust a focused ruler by one month or 0.1 percentage points.

Help opens a dialog with instructions, calculation details and a deposit timing example. Close it with the × button, Got it, Escape or a click outside the dialog. The byline links to [Lucky Setiawan’s portfolio](https://luckysetiawan.github.io/).

## Project structure

- [index.html](index.html) contains the calculator form, results, Help dialog and icons.
- [css/styles.css](css/styles.css) defines the responsive layout, Deep Pine palette and motion.
- [js/calculator.js](js/calculator.js) handles the interest calculations and date validation.
- [js/sliders.js](js/sliders.js) handles the adjustment rulers and draggable timing selector.
- [js/app.js](js/app.js) manages form controls, contribution dates and result display.

## Contribution timing

Tap or drag the timing selector, or use the arrow keys. The annual rate is divided by 12 and interest compounds monthly. Each month has one contribution.

- **Beginning of month** deposits earn a full month of interest. This is the default.
- **End of month** deposits start earning interest the following month.
- **Specific dates** default to the 25th of each month. You can change the recurring day or override individual dates. Interest accrues from the deposit day through month-end, inclusive. If the day doesn't exist, the last day of that month is used.

## Hosting

Upload `index.html` and the `css/` and `js/` folders to the same directory on a static web server, or publish the repository root on GitHub Pages.
