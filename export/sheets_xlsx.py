# V0.12: writes a tidy Excel workbook from JSON. Used for Schedules and timesheets, Receipts, To-do, the daily report and per-person downloads.
# Usage: python3 sheets_xlsx.py payload.json out.xlsx
# payload = {"title": "...", "subtitle": "...", "logo": {"file","w","h"}?, "sheets": [sheet, ...]}
#   a table sheet:  {"name", "columns": [{"h": "Date", "w": 12, "t": "date|money|hours|text|int"}], "rows": [[...]], "total": [...], "totalRow": [...]}
#   a report sheet: {"name", "layout": "report", "sections": [section, ...]}   (V0.19: the daily report's front page)
#     {"type": "tiles", "title"?, "tiles": [{"label", "value", "note"?}]}                 big numbers in boxes, up to 4 a row
#     {"type": "lines", "title", "lines": [{"label", "value", "t": "money|text|int", "style": "sub|total|key"?}]}   a ruled money list
#     {"type": "boxes", "title", "empty"?, "boxes": [{"head", "tag"?, "good"?, "text", "foot"?}]}             one box per item
#     {"type": "note", "title", "text"}                                                   one big box of writing
#
# V0.19 (Nathan, 26 Nov 2026): the new look. An orange band across the top with the logo and a big title, a yellow line under it with
# who and when, bigger writing (12 point, headings 13), taller rows with room around the words, soft cream on every other row, no grid
# lines, and an orange total line. Printing fits the page width, sideways, with the heading row on every page.
import json
import math
import sys
from datetime import date

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.pagebreak import Break

FONT = 'Calibri'
INK, BROWN, MUTE = '2A140B', '7E392F', '8C6A55'
ORANGE, YELLOW, CREAM, LINE, PAPER = 'FF6B1A', 'FFD652', 'FFF6E3', 'EBDDBE', 'FFFDF7'
GOOD, BAD = '1F7A4D', 'C0392B'
fill = lambda c: PatternFill('solid', fgColor=c)
side = lambda c, s='thin': Side(style=s, color=c)
F = lambda size=12, bold=False, color=INK, italic=False: Font(name=FONT, size=size, bold=bold, color=color, italic=italic)
WIDEN = 1.18   # the writing is bigger, so the columns are too


def add_logo(ws, logo, height_px=56, left_px=10, top_px=8):
    """The company logo in the orange band, at the left. Needs Pillow; without it the file has no logo."""
    try:
        from openpyxl.drawing.image import Image
        from openpyxl.drawing.spreadsheet_drawing import OneCellAnchor, AnchorMarker
        from openpyxl.drawing.xdr import XDRPositiveSize2D
        from openpyxl.utils.units import pixels_to_EMU
        img = Image(logo['file'])
    except Exception:
        return False
    w = int(height_px * logo['w'] / max(1, logo['h']))
    img.anchor = OneCellAnchor(_from=AnchorMarker(col=0, colOff=pixels_to_EMU(left_px), row=0, rowOff=pixels_to_EMU(top_px)), ext=XDRPositiveSize2D(pixels_to_EMU(w), pixels_to_EMU(height_px)))
    ws.add_image(img)
    return True


def band(ws, p, ncols):
    """Rows 1 to 3: the orange band with the logo and title, the yellow line with who and when, then a little space."""
    last = get_column_letter(ncols)
    has_logo = bool(p.get('logo')) and add_logo(ws, p['logo'])
    ws.row_dimensions[1].height = 54
    ws.merge_cells(f'A1:{last}1')
    t = ws.cell(row=1, column=1, value=p.get('title', 'SaDina'))
    t.font = F(20, True, 'FFFFFF')
    t.alignment = Alignment(horizontal='left', vertical='center', indent=7 if has_logo else 1)
    for i in range(1, ncols + 1):
        ws.cell(row=1, column=i).fill = fill(ORANGE)
        ws.cell(row=2, column=i).fill = fill(YELLOW)
    ws.row_dimensions[2].height = 26
    ws.merge_cells(f'A2:{last}2')
    s = ws.cell(row=2, column=1, value=p.get('subtitle', ''))
    s.font = F(12, True, BROWN)
    s.alignment = Alignment(horizontal='left', vertical='center', indent=7 if has_logo else 1)
    ws.row_dimensions[3].height = 12
    return 4


def lines_needed(v, width):
    if v is None:
        return 1
    text = str(v)
    per = max(4, int(width * 1.05))
    return max(1, sum(max(1, math.ceil(len(part) / per)) for part in text.split('\n')))


def page_setup(ws, head_row=None, landscape=True):
    ws.sheet_view.showGridLines = False
    ws.sheet_view.zoomScale = 115
    ws.page_setup.orientation = 'landscape' if landscape else 'portrait'
    ws.page_setup.paperSize = ws.PAPERSIZE_A4
    ws.page_setup.fitToWidth, ws.page_setup.fitToHeight = 1, 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True
    ws.page_margins.left = ws.page_margins.right = 0.4
    ws.page_margins.top = ws.page_margins.bottom = 0.5
    if head_row:
        ws.print_title_rows = f'{head_row}:{head_row}'
    ws.oddFooter.center.text = '&"Calibri"&10Page &P of &N'


def table_sheet(ws, p, sh):
    cols = sh['columns']
    n = max(1, len(cols))
    head = band(ws, p, n)
    for i, c in enumerate(cols, 1):
        ws.column_dimensions[get_column_letter(i)].width = round(c.get('w', 14) * WIDEN, 1)
        cell = ws.cell(row=head, column=i, value=c['h'])
        cell.font = F(12, True, INK)
        cell.fill = fill(YELLOW)
        cell.border = Border(bottom=side(ORANGE, 'medium'))
        right = c.get('t') in ('money', 'hours', 'int')
        cell.alignment = Alignment(vertical='center', horizontal='right' if right else 'left', wrap_text=True, indent=0 if right else 1)
    ws.row_dimensions[head].height = 34
    r = head
    for k, row in enumerate(sh['rows']):
        r += 1
        tall = 1
        for i, c in enumerate(cols, 1):
            v = row[i - 1] if i - 1 < len(row) else None
            t = c.get('t', 'text')
            if t == 'date' and isinstance(v, str) and len(v) == 10:
                try:
                    v = date.fromisoformat(v)
                except ValueError:
                    pass
            cell = ws.cell(row=r, column=i, value=v)
            cell.font = F(12, False, INK)
            cell.border = Border(bottom=side(LINE))
            if k % 2:
                cell.fill = fill(CREAM)
            if t == 'date':
                cell.number_format = 'ddd d mmm'
                cell.alignment = Alignment(vertical='center', horizontal='left', indent=1)
            elif t == 'money':
                cell.number_format = '#,##0.00;[Red]-#,##0.00'
                cell.alignment = Alignment(vertical='center', horizontal='right', indent=1)
            elif t in ('hours', 'int'):
                cell.number_format = '0.00' if t == 'hours' else '0'
                cell.alignment = Alignment(vertical='center', horizontal='right', indent=1)
            else:
                cell.alignment = Alignment(wrap_text=True, vertical='center', indent=1)
                tall = max(tall, lines_needed(v, c.get('w', 14) * WIDEN - 2))
        ws.row_dimensions[r].height = 26 + 16 * (min(tall, 6) - 1)
    last = r
    tr = sh.get('totalRow')
    totals = [i for i, c in enumerate(cols, 1) if c['h'] in sh.get('total', [])]
    if (tr or totals) and last > head:
        r = last + 1
        ws.row_dimensions[r].height = 32
        for i, c in enumerate(cols, 1):
            cell = ws.cell(row=r, column=i)
            cell.fill = fill(ORANGE)
            cell.font = F(13, True, 'FFFFFF')
            cell.alignment = Alignment(vertical='center', horizontal='right' if c.get('t') in ('money', 'hours', 'int') else 'left', indent=1)
        first = tr[0] if tr and tr[0] else 'Total'
        ws.cell(row=r, column=1, value=first)
        for i, c in enumerate(cols, 1):
            if i == 1:
                continue
            v = tr[i - 1] if tr and i - 1 < len(tr) else None
            if v is None and not (not tr and i in totals):
                continue
            L = get_column_letter(i)
            cell = ws.cell(row=r, column=i, value=v if tr else f'=SUM({L}{head + 1}:{L}{last})')
            if c.get('t') == 'money':
                cell.number_format = '#,##0.00'
            elif c.get('t') == 'hours':
                cell.number_format = '0.00'
    if last == head:
        ws.row_dimensions[head + 1].height = 30
        e = ws.cell(row=head + 1, column=1, value='Nothing yet.')
        e.font = F(12, False, MUTE, True)
        e.alignment = Alignment(vertical='center', indent=1)
    ws.freeze_panes = ws.cell(row=head + 1, column=1)
    if last > head:
        ws.auto_filter.ref = f'A{head}:{get_column_letter(n)}{last}'
    page_setup(ws, head)


# ---------- V0.19: the report page (the daily report's front sheet) ----------
RCOLS = [24, 16, 24, 16]   # four columns: tiles sit one per column; lines and boxes run across all four


def frame(ws, r1, r2, c1, c2, color, style='thin'):
    """A box around cells r1..r2 x c1..c2 (each edge cell gets its side, so merged boxes show their whole outline)."""
    for r in range(r1, r2 + 1):
        for c in range(c1, c2 + 1):
            cell = ws.cell(row=r, column=c)
            b = cell.border
            cell.border = Border(left=side(color, style) if c == c1 else b.left, right=side(color, style) if c == c2 else b.right,
                                 top=side(color, style) if r == r1 else b.top, bottom=side(color, style) if r == r2 else b.bottom)


def section_title(ws, r, text, n):
    ws.row_dimensions[r].height = 30
    ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=n)
    c = ws.cell(row=r, column=1, value=text)
    c.font = F(15, True, ORANGE)
    c.alignment = Alignment(vertical='bottom', indent=0)
    for i in range(1, n + 1):
        ws.cell(row=r, column=i).border = Border(bottom=side(ORANGE, 'medium'))
    return r + 1


def fmt_value(cell, v, t):
    if t == 'money' and isinstance(v, (int, float)):
        cell.number_format = '#,##0.00;[Red](#,##0.00)'
    elif t == 'int':
        cell.number_format = '0'


PAGE_PT = 735   # how much of an A4 page (portrait, these margins) the rows can fill, in points


def report_sheet(ws, p, sh):
    n = len(RCOLS)
    page = {'start': 1}

    def keep(r, h):
        # V0.19 (review 18): start a new printed page before something that would not fit, so a box is never split
        used = sum((ws.row_dimensions[i].height or 15) for i in range(page['start'], r))
        if used + h > PAGE_PT and r > page['start']:
            ws.row_breaks.append(Break(id=r - 1))
            page['start'] = r
    for i, w in enumerate(RCOLS, 1):
        ws.column_dimensions[get_column_letter(i)].width = w * WIDEN
    r = band(ws, p, n)
    for sec in sh['sections']:
        kind = sec['type']
        if sec.get('title'):
            first = {'tiles': 80, 'lines': 26, 'note': 70}.get(kind, 90)
            if kind == 'boxes' and sec.get('boxes'):
                b0 = sec['boxes'][0]
                first = 28 + max(30, 18 * lines_needed(b0.get('text', ''), sum(RCOLS) * WIDEN - 4) + 12) + (26 if b0.get('foot') else 0)
            keep(r, 38 + first)
            r = section_title(ws, r, sec['title'], n)
            ws.row_dimensions[r].height = 8
            r += 1
        if kind == 'tiles':
            tiles = sec['tiles']
            for start in range(0, len(tiles), n):
                row = tiles[start:start + n]
                keep(r, 80)
                ws.row_dimensions[r].height = 22
                ws.row_dimensions[r + 1].height = 38
                ws.row_dimensions[r + 2].height = 20
                for i, tile in enumerate(row, 1):
                    a, b, c = ws.cell(row=r, column=i, value=tile['label']), ws.cell(row=r + 1, column=i, value=tile['value']), ws.cell(row=r + 2, column=i, value=tile.get('note', ''))
                    a.font, b.font, c.font = F(11, True, MUTE), F(24, True, INK), F(10, False, MUTE, True)
                    for x in (a, b, c):
                        x.fill = fill(CREAM)
                        x.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
                    frame(ws, r, r + 2, i, i, LINE)
                r += 4
        elif kind == 'lines':
            for ln in sec['lines']:
                st = ln.get('style')
                keep(r, 32)
                ws.row_dimensions[r].height = 32 if st in ('total', 'key') else 26
                ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=n - 1)
                a = ws.cell(row=r, column=1, value=ln['label'])
                v = ws.cell(row=r, column=n, value=ln.get('value'))
                fmt_value(v, ln.get('value'), ln.get('t', 'text'))
                big = st in ('total', 'key')
                a.font = F(13 if big else 12, st in ('sub', 'total', 'key'), INK)
                neg = isinstance(ln.get('value'), (int, float)) and ln['value'] < 0
                v.font = F(14 if big else 12, st in ('sub', 'total', 'key'), BAD if neg else INK)
                a.alignment = Alignment(vertical='center', indent=1 if st else 2)
                v.alignment = Alignment(vertical='center', horizontal='right', indent=1)
                for i in range(1, n + 1):
                    cell = ws.cell(row=r, column=i)
                    cell.border = Border(bottom=side(LINE), top=side(INK) if st == 'total' else None)
                    if st == 'key':
                        cell.fill = fill(YELLOW)
                    elif st == 'total':
                        cell.fill = fill(CREAM)
                r += 1
            r += 1
        elif kind == 'boxes':
            boxes = sec.get('boxes') or []
            if not boxes:
                ws.row_dimensions[r].height = 30
                ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=n)
                c = ws.cell(row=r, column=1, value=sec.get('empty', 'None today.'))
                c.font = F(12, False, GOOD)
                c.alignment = Alignment(vertical='center', indent=1)
                r += 2
            for bx in boxes:
                body0 = bx.get('text', '')
                keep(r, 28 + max(30, 18 * lines_needed(body0, sum(RCOLS) * WIDEN - 4) + 12) + (max(26, 17 * lines_needed(bx['foot'], sum(RCOLS) * WIDEN - 4) + 8) if bx.get('foot') else 0))
                # head strip: what and when on the left, a tag (Resolved / Not resolved) on the right
                ws.row_dimensions[r].height = 28
                ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=n - 1)
                h = ws.cell(row=r, column=1, value=bx.get('head', ''))
                h.font = F(12, True, INK)
                h.alignment = Alignment(vertical='center', indent=1)
                tg = ws.cell(row=r, column=n, value=bx.get('tag', ''))
                good = bx.get('good')
                tg.font = F(11, True, 'FFFFFF' if good is not None else INK)
                tg.alignment = Alignment(horizontal='center', vertical='center')
                for i in range(1, n + 1):
                    ws.cell(row=r, column=i).fill = fill(CREAM)
                if good is not None:
                    tg.fill = fill(GOOD if good else BAD)
                # the words, as many lines as they need
                body = bx.get('text', '')
                nl = lines_needed(body, sum(RCOLS) * WIDEN - 4)
                ws.row_dimensions[r + 1].height = max(30, 18 * nl + 12)
                ws.merge_cells(start_row=r + 1, start_column=1, end_row=r + 1, end_column=n)
                b = ws.cell(row=r + 1, column=1, value=body)
                b.font = F(12, False, INK)
                b.alignment = Alignment(wrap_text=True, vertical='top', indent=1)
                end = r + 1
                if bx.get('foot'):
                    ws.row_dimensions[r + 2].height = max(26, 17 * lines_needed(bx['foot'], sum(RCOLS) * WIDEN - 4) + 8)
                    ws.merge_cells(start_row=r + 2, start_column=1, end_row=r + 2, end_column=n)
                    f = ws.cell(row=r + 2, column=1, value=bx['foot'])
                    f.font = F(11, False, BROWN, True)
                    f.alignment = Alignment(wrap_text=True, vertical='top', indent=1)
                    end = r + 2
                frame(ws, r, end, 1, n, ORANGE, 'medium')
                r = end + 1
                ws.row_dimensions[r].height = 10
                r += 1
        elif kind == 'note':
            body = sec.get('text') or ''
            keep(r, max(60, 18 * lines_needed(body, sum(RCOLS) * WIDEN - 4) + 20))
            ws.row_dimensions[r].height = max(60, 18 * lines_needed(body, sum(RCOLS) * WIDEN - 4) + 20)
            ws.merge_cells(start_row=r, start_column=1, end_row=r, end_column=n)
            c = ws.cell(row=r, column=1, value=body or 'Nothing written.')
            c.font = F(12, False, INK if body else MUTE, not body)
            c.alignment = Alignment(wrap_text=True, vertical='top', indent=1)
            c.fill = fill(PAPER)
            frame(ws, r, r, 1, n, ORANGE, 'medium')
            r += 2
    page_setup(ws, None, landscape=False)


def main(src, out):
    global ORANGE, YELLOW, CREAM, LINE
    with open(src, encoding='utf-8') as f:
        p = json.load(f)
    # V0.20 (review 23): the organisation's own colours (band and totals, heading row, every other row, lines)
    st = p.get('style') or {}
    hexok = lambda v, d: v.upper() if isinstance(v, str) and len(v) == 6 and all(c in '0123456789abcdefABCDEF' for c in v) else d
    ORANGE, YELLOW, CREAM, LINE = hexok(st.get('band'), ORANGE), hexok(st.get('head'), YELLOW), hexok(st.get('alt'), CREAM), hexok(st.get('line'), LINE)
    wb = Workbook()
    wb.remove(wb.active)
    for sh in p['sheets']:
        ws = wb.create_sheet(sh['name'][:31])
        ws.sheet_properties.tabColor = ORANGE
        if sh.get('layout') == 'report':
            report_sheet(ws, p, sh)
        else:
            table_sheet(ws, p, sh)
    wb.save(out)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
