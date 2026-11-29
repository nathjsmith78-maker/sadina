"""Fill the MPL workbook template from the app's data.
usage: export_xlsx.py template.xlsx payload.json out.xlsx
Only the pale-yellow input cells are written; every calculated column, the weekly
tabs' grids and the scorecards stay as live formulas from the template."""
import sys, json, datetime as dt
import openpyxl

tpl, payload, out = sys.argv[1:4]
P = json.load(open(payload))
S, E, R = P['settings'], P['entries'], P.get('receipts', {})
wb = openpyxl.load_workbook(tpl)

def d(s): return dt.datetime.strptime(s, '%Y-%m-%d') if s else None
def t(s):
    if not s: return None
    h, m = s.split(':'); return dt.time(int(h), int(m))

# ---- Setup
su = wb['Setup']
su['C5'] = S.get('employee') or None
su['C6'] = S.get('organisation') or su['C6'].value
su['C7'] = S.get('planYear'); su['C8'] = S.get('planStartMonth'); su['C9'] = S.get('quarter')
su['C15'] = S.get('title') or None
su['C48'] = S.get('vatRate', 0.125)
for i, r in enumerate(range(38, 48)):
    cats = S.get('expenseCategories', [])
    su.cell(r, 2).value = cats[i] if i < len(cats) else None
cal = S.get('calendarCategories', [])
for i, r in enumerate(range(53, 63)):
    if i < len(cal): su.cell(r, 2).value = cal[i]

def rc(e): return R.get(e.get('receiptId') or '', {}).get('extracted') or {}
def vat(e):
    return e.get('vat_charged') or rc(e).get('vat_charged') or ''
def rno(e): return e.get('receipt_no') or rc(e).get('receipt_no') or ''
def note(e):
    bits = [e.get('notes') or '']
    v = (e.get('verification') or {}).get('status')
    if e.get('receiptId'): bits.append(f"App check: {v}")
    if (e.get('approval') or {}).get('override'): bits.append(f"Override: {e['approval']['override']}")
    return '; '.join(b for b in bits if b)

# ---- Weekly Log
wl = wb['Weekly Log']
events = sorted([e for e in E if e['kind'] == 'event'], key=lambda e: (e['date'], e.get('start') or ''))
for i, e in enumerate(events):
    r = 6 + i
    for c, v in zip('ABCDEFGHI', [d(e['date']), t(e.get('start')), t(e.get('end')), e.get('title'), e.get('category'), e.get('done'), t(e.get('actual_start')), t(e.get('actual_end')), e.get('notes') or None]):
        wl[f'{c}{r}'] = v

# ---- Petty Cash
pc = wb['Petty Cash']
rows = sorted([e for e in E if e['kind'] in ('petty_cash_in', 'petty_cash_out')], key=lambda e: (e['date'], e['createdAt']))
for i, e in enumerate(rows):
    r = 6 + i
    cash_in = e['kind'] == 'petty_cash_in'
    vals = [d(e['date']), e.get('party'), e.get('description'), None if cash_in else e.get('category'), None if cash_in else rno(e) or None,
            None if cash_in else ('Y' if e.get('receiptId') else 'N'), None if cash_in else vat(e) or None,
            e.get('amount') if cash_in else None, None if cash_in else e.get('amount'), e.get('claim_ref') or None, note(e) or None]
    for c, v in zip('ABCDEFGHIJK', vals): pc[f'{c}{r}'] = v

# ---- Reimbursement
rb = wb['Reimbursement']
rows = sorted([e for e in E if e['kind'] == 'reimbursement'], key=lambda e: (e['date'], e['createdAt']))
for i, e in enumerate(rows):
    r = 6 + i
    ap = e.get('approval') or {}
    vals = [d(e['date']), e.get('party'), e.get('description'), e.get('category'), e.get('paid_with'), rno(e) or None,
            'Y' if e.get('receiptId') else 'N', vat(e) or None, e.get('amount'), e.get('claim_ref') or None, ap.get('by'), None, note(e) or None]
    for c, v in zip('ABCDEFGHIJKLM', vals): rb[f'{c}{r}'] = v

# ---- Quarterly Rocks
qr = wb['Quarterly Rocks']
for i, k in enumerate(P.get('rocks', [])[:7]):
    r = 6 + i
    qr[f'B{r}'] = k.get('title'); qr[f'G{r}'] = k.get('owner'); qr[f'I{r}'] = d(k.get('due')) if k.get('due') else None
    qr[f'J{r}'] = k.get('status'); qr[f'K{r}'] = k.get('notes') or None

# ---- Weekly tabs: one per week that has events, copied from Template
tmpl = wb['Template']
weeks = sorted({(d(e['date']) - dt.timedelta(days=d(e['date']).weekday())) for e in events})
for mon in weeks:
    name = mon.strftime('%Y-%m-%d')
    if name in wb.sheetnames: ws = wb[name]
    else:
        ws = wb.copy_worksheet(tmpl); ws.title = name
        ws.sheet_view.showGridLines = tmpl.sheet_view.showGridLines
        ws.conditional_formatting = tmpl.conditional_formatting  # keep category colours on the grid
        for dv in tmpl.data_validations.dataValidation: ws.add_data_validation(dv)
        order = wb.sheetnames; order.remove(name); order.insert(order.index('Template'), name)
        wb._sheets = [wb[n] for n in order]
    ws['C5'] = mon
if S.get('employee'): pass
wb.save(out)
print('ok', len(events), 'events', len(weeks), 'weeks')
