# V1.0: read the first worksheet (or the one with most rows) of an Excel file and print its rows as JSON.
# Used for the Xero sales tax export. Dates come out as YYYY-MM-DD text.
import sys, json, datetime
from openpyxl import load_workbook
wb = load_workbook(sys.argv[1], data_only=True, read_only=True)
ws = max(wb.worksheets, key=lambda s: s.max_row or 0)
out = []
for row in ws.iter_rows(values_only=True):
    out.append([v.strftime('%Y-%m-%d') if isinstance(v, (datetime.date, datetime.datetime)) else v for v in row])
json.dump(out[:20000], sys.stdout, default=str)
