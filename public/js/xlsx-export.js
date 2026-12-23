(function (global) {
  'use strict';

  function xmlEscape(value) {
    return String(value == null ? '' : value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function columnName(number) {
    var name = '';
    while (number > 0) {
      var remainder = (number - 1) % 26;
      name = String.fromCharCode(65 + remainder) + name;
      number = Math.floor((number - 1) / 26);
    }
    return name;
  }

  function buildWorksheet(indicator, dimension, group, scoreLabel) {
    var rows = {};
    var merges = [];
    var heights = {};
    function setCell(row, col, value, style) {
      if (!rows[row]) rows[row] = {};
      rows[row][col] = { value: value == null ? '' : String(value), style: style || 0 };
    }
    function merge(range) { merges.push(range); }
    function section(row, title) {
      setCell(row, 1, title, row === 1 ? 1 : 3);
      merge('A' + row + ':E' + row);
      heights[row] = 25;
    }
    function longField(row, label, value, span) {
      span = span || 2;
      setCell(row, 1, label, 4);
      for (var r = row; r < row + span; r++) {
        heights[r] = 34;
        for (var c = 2; c <= 5; c++) setCell(r, c, '', 6);
      }
      setCell(row, 2, value || '', 6);
      merge('B' + row + ':E' + (row + span - 1));
    }

    section(1, 'แบบฟอร์มสรุปผลลัพธ์การดำเนินการ ปีที่ผ่านมา');
    setCell(2, 1, 'ระบบฐานข้อมูลตัวชี้วัด PMQA หมวด 7 | สำนักงานปลัดกระทรวงการคลัง | ปีงบประมาณ 2569', 2);
    merge('A2:E2');
    heights[1] = 34;
    heights[2] = 23;

    section(4, 'ส่วนที่ 1 ข้อมูลทั่วไปของตัวชี้วัด');
    setCell(5, 1, 'ลำดับตัวชี้วัด', 4);
    setCell(5, 2, indicator.number, 6);
    setCell(5, 3, 'มิติ', 4);
    setCell(5, 4, dimension ? dimension.code : '-', 6);
    setCell(5, 5, '', 6);
    setCell(6, 1, 'กลุ่มตัวชี้วัด', 4);
    setCell(6, 2, group ? (group.code + ' ' + group.name) : '-', 6);
    setCell(6, 3, '', 6);
    merge('B6:C6');
    setCell(6, 4, 'หน่วยงานรับผิดชอบ', 4);
    setCell(6, 5, indicator.agencyCode || '-', 6);
    setCell(7, 1, 'ชื่อตัวชี้วัด', 4);
    setCell(7, 2, indicator.name || '', 6);
    merge('B7:E7');
    heights[7] = 38;
    setCell(8, 1, 'คะแนน PMQA ปี 2569', 4);
    setCell(8, 2, indicator.score69 == null || indicator.score69 === '' ? 'ยังไม่ได้ประเมิน' : indicator.score69 + ' คะแนน', 6);
    setCell(8, 3, 'ระดับคะแนน', 4);
    setCell(8, 4, scoreLabel || 'ยังไม่ได้ประเมิน', 6);
    setCell(8, 5, '', 6);
    merge('D8:E8');
    setCell(9, 1, 'ความเห็นจากผู้ตรวจ', 4);
    setCell(9, 2, indicator.inspectorComment || '', 6);
    for (var c9 = 3; c9 <= 5; c9++) setCell(9, c9, '', 6);
    merge('B9:E9');
    heights[9] = 44;
    setCell(10, 1, 'ข้อเสนอแนะจากฝ่ายเลขานุการ', 4);
    setCell(10, 2, indicator.secretaryNote || '', 6);
    for (var c10 = 3; c10 <= 5; c10++) setCell(10, c10, '', 6);
    merge('B10:E10');
    heights[10] = 44;

    section(12, 'ส่วนที่ 2 ผลการดำเนินงานย้อนหลัง');
    var headers = ['ปีงบประมาณ', 'ค่าเป้าหมาย', 'ผลการดำเนินงาน', 'หน่วยวัด', 'หลักฐาน/แหล่งข้อมูลรายปี'];
    for (var h = 0; h < headers.length; h++) setCell(13, h + 1, headers[h], 5);
    heights[13] = 32;
    ['2566', '2567', '2568', '2569'].forEach(function (year, index) {
      var row = 14 + index;
      setCell(row, 1, year, 7);
      setCell(row, 2, indicator.targets && indicator.targets[year] || '', 6);
      setCell(row, 3, indicator.performance && indicator.performance[year] || '', 6);
      setCell(row, 4, indicator.unit || '', 6);
      setCell(row, 5, '', 6);
      heights[row] = 30;
    });

    section(19, 'ส่วนที่ 3 องค์ประกอบและข้อมูลประกอบตัวชี้วัด');
    longField(20, 'คำนิยาม', indicator.definition || '', 2);
    longField(22, 'วัตถุประสงค์', indicator.objective || '', 2);
    longField(24, 'วิธีการเก็บข้อมูล', indicator.collectionMethod || '', 2);
    longField(26, 'แหล่งข้อมูล', indicator.dataSource || '', 2);
    longField(28, 'สูตรการคำนวณ', indicator.formula || '', 2);
    section(31, 'ส่วนที่ 4 สรุปผลและวิเคราะห์ผลการดำเนินงาน');
    longField(32, 'สรุปผลการดำเนินงาน', '', 3);
    longField(35, 'วิเคราะห์แนวโน้มเมื่อเทียบกับปีก่อน', '', 3);
    longField(38, 'ปัจจัยความสำเร็จ / ปัญหาและอุปสรรค', '', 3);
    longField(41, 'แนวทางปรับปรุงและพัฒนาผลลัพธ์', '', 3);
    longField(44, 'เอกสารหรือหลักฐานอ้างอิงเพิ่มเติม', '', 3);

    var rowNumbers = Object.keys(rows).map(Number).sort(function (a, b) { return a - b; });
    var sheetRows = rowNumbers.map(function (rowNumber) {
      var cells = rows[rowNumber];
      var cellXml = Object.keys(cells).map(Number).sort(function (a, b) { return a - b; }).map(function (col) {
        var item = cells[col];
        var ref = columnName(col) + rowNumber;
        if (!item.value) return '<c r="' + ref + '" s="' + item.style + '"/>';
        return '<c r="' + ref + '" s="' + item.style + '" t="inlineStr"><is><t xml:space="preserve">' +
          xmlEscape(item.value) + '</t></is></c>';
      }).join('');
      var height = heights[rowNumber];
      return '<row r="' + rowNumber + '"' + (height ? ' ht="' + height + '" customHeight="1"' : '') + '>' + cellXml + '</row>';
    }).join('');

    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheetViews><sheetView workbookViewId="0"><selection activeCell="A1" sqref="A1"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="20"/>' +
      '<cols><col min="1" max="1" width="27" customWidth="1"/><col min="2" max="2" width="24" customWidth="1"/><col min="3" max="3" width="25" customWidth="1"/><col min="4" max="4" width="23" customWidth="1"/><col min="5" max="5" width="38" customWidth="1"/></cols>' +
      '<sheetData>' + sheetRows + '</sheetData>' +
      '<mergeCells count="' + merges.length + '">' + merges.map(function (range) { return '<mergeCell ref="' + range + '"/>'; }).join('') + '</mergeCells>' +
      '<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>' +
      '<pageSetup orientation="portrait" fitToWidth="1" fitToHeight="0" paperSize="9"/>' +
      '</worksheet>';
  }

  function buildStyles() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="5">' +
      '<font><sz val="10"/><color rgb="FF1F2937"/><name val="Arial"/><family val="2"/></font>' +
      '<font><b/><sz val="15"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>' +
      '<font><i/><sz val="9"/><color rgb="FF334155"/><name val="Arial"/><family val="2"/></font>' +
      '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/><family val="2"/></font>' +
      '<font><b/><sz val="10"/><color rgb="FF17365D"/><name val="Arial"/><family val="2"/></font>' +
      '</fonts>' +
      '<fills count="6">' +
      '<fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FF17365D"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFB88722"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFEAF1F8"/><bgColor indexed="64"/></patternFill></fill>' +
      '<fill><patternFill patternType="solid"><fgColor rgb="FFFFFDF5"/><bgColor indexed="64"/></patternFill></fill>' +
      '</fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' +
      '<border><left style="thin"><color rgb="FFCBD5E1"/></left><right style="thin"><color rgb="FFCBD5E1"/></right><top style="thin"><color rgb="FFCBD5E1"/></top><bottom style="thin"><color rgb="FFCBD5E1"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="8">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"><alignment vertical="top" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>' +
      '<xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';
  }

  function crc32(bytes) {
    var table = crc32.table;
    if (!table) {
      table = [];
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        table[n] = c >>> 0;
      }
      crc32.table = table;
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function put16(view, offset, value) { view.setUint16(offset, value, true); }
  function put32(view, offset, value) { view.setUint32(offset, value >>> 0, true); }

  function buildZip(files) {
    var encoder = new TextEncoder();
    var localParts = [];
    var centralParts = [];
    var localOffset = 0;
    var centralSize = 0;
    files.forEach(function (file) {
      var name = encoder.encode(file.name);
      var data = encoder.encode(file.content);
      var crc = crc32(data);
      var local = new Uint8Array(30 + name.length);
      var lv = new DataView(local.buffer);
      put32(lv, 0, 0x04034B50);
      put16(lv, 4, 20); put16(lv, 6, 0); put16(lv, 8, 0);
      put16(lv, 10, 0); put16(lv, 12, 0x0021);
      put32(lv, 14, crc); put32(lv, 18, data.length); put32(lv, 22, data.length);
      put16(lv, 26, name.length); put16(lv, 28, 0);
      local.set(name, 30);
      localParts.push(local, data);

      var central = new Uint8Array(46 + name.length);
      var cv = new DataView(central.buffer);
      put32(cv, 0, 0x02014B50);
      put16(cv, 4, 20); put16(cv, 6, 20); put16(cv, 8, 0); put16(cv, 10, 0);
      put16(cv, 12, 0); put16(cv, 14, 0x0021);
      put32(cv, 16, crc); put32(cv, 20, data.length); put32(cv, 24, data.length);
      put16(cv, 28, name.length); put16(cv, 30, 0); put16(cv, 32, 0);
      put16(cv, 34, 0); put16(cv, 36, 0); put32(cv, 38, 0);
      put32(cv, 42, localOffset);
      central.set(name, 46);
      centralParts.push(central);
      centralSize += central.length;
      localOffset += local.length + data.length;
    });

    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    put32(ev, 0, 0x06054B50);
    put16(ev, 4, 0); put16(ev, 6, 0);
    put16(ev, 8, files.length); put16(ev, 10, files.length);
    put32(ev, 12, centralSize); put32(ev, 16, localOffset); put16(ev, 20, 0);
    return new Blob(localParts.concat(centralParts, [end]), {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function buildWorkbookBlob(indicator, dimension, group, scoreLabel) {
    var worksheet = buildWorksheet(indicator, dimension, group, scoreLabel);
    var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="แบบฟอร์มผลลัพธ์" sheetId="1" r:id="rId1"/></sheets></workbook>';
    var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      '</Types>';
    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      '</Relationships>';
    var workbookRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
      '</Relationships>';
    return buildZip([
      { name: '[Content_Types].xml', content: contentTypes },
      { name: '_rels/.rels', content: rootRels },
      { name: 'xl/workbook.xml', content: workbook },
      { name: 'xl/_rels/workbook.xml.rels', content: workbookRels },
      { name: 'xl/worksheets/sheet1.xml', content: worksheet },
      { name: 'xl/styles.xml', content: buildStyles() }
    ]);
  }

  function downloadIndicatorFormXlsx(indicatorId) {
    var data = global.PMQA && global.PMQA.data;
    var indicators = data && data.user ? data.indicators : (data && data.publicIndicators);
    if (!data || !Array.isArray(indicators)) {
      if (typeof global.showToast === 'function') global.showToast('ยังโหลดข้อมูลตัวชี้วัดไม่เสร็จ กรุณาลองใหม่อีกครั้ง', 'warning');
      return;
    }
    var indicator = indicators.find(function (item) { return item.id === indicatorId; });
    if (!indicator) {
      if (typeof global.showToast === 'function') global.showToast('ไม่พบข้อมูลตัวชี้วัดที่เลือก', 'warning');
      return;
    }
    var dimension = (data.dimensions || []).find(function (item) { return item.id === indicator.dimensionId; });
    var group = (data.groups || []).find(function (item) { return item.id === indicator.groupId; });
    var score = typeof global.PMQA.getScoreTier === 'function'
      ? global.PMQA.getScoreTier(indicator.score69).label
      : 'ยังไม่ได้ประเมิน';
    var blob = buildWorkbookBlob(indicator, dimension, group, score);
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = 'PMQA7_แบบฟอร์มสรุปผลลัพธ์_ตัวชี้วัด_' +
      String(indicator.number || '').padStart(2, '0') + '.xlsx';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    if (typeof global.showToast === 'function') global.showToast('ดาวน์โหลดแบบฟอร์ม Excel เรียบร้อยแล้ว', 'success');
  }

  global.downloadIndicatorFormXlsx = downloadIndicatorFormXlsx;
  global.PMQAExcelExport = { buildWorkbookBlob: buildWorkbookBlob };
})(typeof window !== 'undefined' ? window : globalThis);
