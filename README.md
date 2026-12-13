# DukaanDesk — MVP starter

An India-first, mobile-first business billing and customer ledger prototype.

## Included in this starter
- Responsive dark/light interface
- Overview dashboard
- Customer records
- Invoice creation with basic GST rate calculation
- CGST + SGST or IGST display on printable invoices
- Payment recording with overpayment guard
- Print / Save as PDF using the browser print dialog
- IndexedDB local persistence
- Basic PWA shell caching

## Important limitations
This is a **local prototype**, not a production accounting product.
- Data remains in the current browser/device.
- Authentication, multi-user accounts, cloud sync, server database, subscription billing and secure backups are not implemented.
- GST calculations are basic arithmetic only; invoice compliance, place-of-supply rules, tax classification and statutory formats require professional review and testing.
- Do not use real sensitive customer or financial data until authentication, access controls, server validation, backup and privacy controls are implemented.

## Run locally
Requires Node.js 20+.

```bash
npm install
npm run dev
```

## Build
```bash
npm run build
npm run preview
```

## Deployment
The Vite build output is `dist/`. Deploy as a static site with:
- Build command: `npm install && npm run build`
- Publish directory: `dist`

## Next engineering milestone
1. Add FastAPI backend and PostgreSQL schema.
2. Add secure authentication and business-level tenant isolation.
3. Implement idempotent sync API and conflict handling.
4. Move local records to a versioned sync model.
5. Add automated tests for invoice totals, tax split, payment balances and offline sync.
6. Add subscription entitlements only after validating willingness to pay.
