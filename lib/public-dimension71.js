'use strict';

const SOURCE_KEY = 'pmqa7-cat7-indicators-pdf-20261222-v3';
const DIMENSION_ID = 'dim-7.1';
const YEARS = ['2566', '2567', '2568', '2569'];
const CHUNK_KEY_PATTERN = /^cat7-v3-p\d+$/;

function normalizedValue(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function publicField(value, options = {}) {
  const normalized = normalizedValue(value);
  return {
    value: normalized || null,
    status: normalized ? 'available' : (options.formFieldExists === false ? 'not_specified' : 'blank_in_form'),
    source: options.source || 'Indicator Master',
    note: options.note || null
  };
}

function uniqueChunkKeys(values) {
  return [...new Set((values || []).filter((key) =>
    typeof key === 'string' && CHUNK_KEY_PATTERN.test(key)
  ))];
}

function getLinkedEvidence(group, indicatorId) {
  const evidence = group?.vectorDbSupplement?.linkedIndicatorEvidence;
  if (!Array.isArray(evidence)) return null;
  return evidence.find((item) => item?.indicatorId === indicatorId) || null;
}

function getPublicDimension71ChunkKeys(db) {
  const dimensions = Array.isArray(db?.dimensions) ? db.dimensions : [];
  const groups = Array.isArray(db?.groups) ? db.groups : [];
  const dimension = dimensions.find((item) => item.id === DIMENSION_ID);
  if (!dimension) return [];

  const keys = [];
  const dimensionSupplement = dimension.vectorDbSupplement;
  if (dimensionSupplement?.sourceKey === SOURCE_KEY) {
    keys.push(...(dimensionSupplement.chunkKeys || []));
    for (const page of dimensionSupplement.evidencePages || []) {
      keys.push('cat7-v3-p' + page);
    }
  }

  for (const group of groups.filter((item) => item.dimensionId === DIMENSION_ID)) {
    const supplement = group.vectorDbSupplement;
    if (supplement?.sourceKey !== SOURCE_KEY) continue;
    keys.push(...(supplement.chunkKeys || []));
    for (const evidence of supplement.linkedIndicatorEvidence || []) {
      keys.push(evidence.summaryEvidence?.chunkKey);
      keys.push(evidence.summaryTableEvidence?.chunkKey);
      keys.push(...(evidence.detailEvidence?.chunkKeys || []));
    }
    for (const form of supplement.proposalForms || []) {
      keys.push(...(form.chunkKeys || []));
    }
  }
  return uniqueChunkKeys(keys);
}

function buildPublicIndicator(indicator, group, sourceFile) {
  const evidence = getLinkedEvidence(group, indicator.id);
  const detailPages = evidence?.detailEvidence?.pages || [];
  const summaryPage = evidence?.summaryEvidence?.page || null;
  const summaryChunkKey = evidence?.summaryEvidence?.chunkKey || null;
  const detailChunkKeys = evidence?.detailEvidence?.chunkKeys || [];
  const pages = [...new Set([summaryPage, ...detailPages].filter(Number.isInteger))].sort((a, b) => a - b);

  const reviewNotes = [];
  if (evidence?.reviewComment) {
    reviewNotes.push({
      source: 'PDF',
      page: summaryPage,
      text: evidence.reviewComment
    });
  }
  const masterReview = normalizedValue(indicator.inspectorComment);
  if (masterReview && masterReview !== evidence?.reviewComment) {
    reviewNotes.push({
      source: 'Indicator Master',
      page: null,
      text: masterReview
    });
  }

  const performance = {};
  const targets = {};
  for (const year of YEARS) {
    const rawPerformance = indicator.performance?.[year];
    const rawTarget = indicator.targets?.[year];
    const isIndicatorFive = indicator.id === 'ind-5';
    const performanceNote = isIndicatorFive && normalizedValue(rawPerformance)
      ? 'เป็นค่าที่คงอยู่ใน Indicator Master; เอกสาร PDF V3 หน้า 20 เว้นช่องผลการดำเนินงานไว้ จึงยังยืนยันกับเอกสารฉบับนี้ไม่ได้'
      : (normalizedValue(rawPerformance) ? 'ค่าที่บันทึกอยู่ใน Indicator Master' : null);
    performance[year] = publicField(rawPerformance, {
      source: 'Indicator Master',
      note: performanceNote
    });
    targets[year] = publicField(rawTarget, {
      source: 'Indicator Master / แบบฟอร์ม PDF',
      note: null
    });
  }

  const unitOnlyInMaster = indicator.id === 'ind-5';
  const agency = normalizedValue(indicator.agencyCode);
  const coordinatorAgency = normalizedValue(indicator.coordinators?.[0]?.agency) || agency;
  const title = normalizedValue(indicator.name);
  const titleFromDetailForm = indicator.id === 'ind-5'
    ? publicField('', { source: 'แบบฟอร์ม PDF หน้า 20' })
    : publicField(title, { source: 'แบบฟอร์มรายละเอียด PDF' });
  const privateContactField = (value, source) => normalizedValue(value)
    ? { value: null, status: 'withheld_for_privacy', source: 'Public Data Policy', note: 'ไม่เปิดเผยข้อมูลส่วนบุคคลในหน้าสาธารณะ' }
    : publicField(value, { source });
  const rawScore = indicator.score69;
  const hasScore = rawScore !== null && rawScore !== undefined && String(rawScore).trim() !== '' && Number.isFinite(Number(rawScore));

  return {
    id: indicator.id,
    number: indicator.number,
    recordType: 'current',
    name: publicField(title, {
      source: summaryPage ? 'ตารางสรุป PDF หน้า ' + summaryPage + ' และ Indicator Master' : 'Indicator Master'
    }),
    detailFormName: titleFromDetailForm,
    score2569: {
      value: hasScore ? Number(rawScore) : null,
      source: summaryPage ? 'ตารางสรุป PDF หน้า ' + summaryPage + ' และ Indicator Master' : 'Indicator Master',
      scoreMax: 500,
      status: hasScore ? 'available' : 'not_specified'
    },
    responsibleAgency: publicField(agency, { source: 'Indicator Master / แบบฟอร์ม PDF' }),
    coordinator: {
      agency: publicField(coordinatorAgency, { source: 'แบบฟอร์มรายละเอียด PDF / Indicator Master' }),
      name: privateContactField(indicator.coordinators?.[0]?.name, 'แบบฟอร์ม PDF'),
      position: privateContactField(indicator.coordinators?.[0]?.position, 'แบบฟอร์ม PDF'),
      phone: privateContactField(indicator.coordinators?.[0]?.phone, 'แบบฟอร์ม PDF')
    },
    unit: publicField(indicator.unit, {
      source: unitOnlyInMaster ? 'Indicator Master' : 'แบบฟอร์มรายละเอียด PDF / Indicator Master',
      note: unitOnlyInMaster ? 'แบบฟอร์ม PDF หน้า 20 เว้นช่องหน่วยวัดไว้' : null
    }),
    definition: publicField(indicator.definition, { source: 'Indicator Master / แบบฟอร์มรายละเอียด PDF' }),
    objective: publicField(indicator.objective, { source: 'Indicator Master / แบบฟอร์มรายละเอียด PDF' }),
    collectionMethod: publicField(indicator.collectionMethod, { source: 'Indicator Master / แบบฟอร์มรายละเอียด PDF' }),
    dataSource: publicField(indicator.dataSource, { source: 'Indicator Master / แบบฟอร์มรายละเอียด PDF' }),
    formula: publicField(indicator.formula, { source: 'Indicator Master / แบบฟอร์มรายละเอียด PDF' }),
    targets,
    performance,
    mandatoryNote: publicField(indicator.mandatoryNote, { source: 'Indicator Master', formFieldExists: false }),
    reviewNotes,
    evidence: {
      sourceKey: SOURCE_KEY,
      sourceFile,
      summaryPage,
      summaryChunkKey,
      detailPages,
      detailChunkKeys: uniqueChunkKeys(detailChunkKeys),
      pages,
      chunkKeys: uniqueChunkKeys([summaryChunkKey, ...detailChunkKeys])
    }
  };
}

function filterPublicDimension71Chunk(chunk) {
  if (!chunk || typeof chunk.content !== 'string') return null;
  if (chunk.chunk_key === 'cat7-v3-p2' || chunk.chunk_key === 'cat7-v3-p22') {
    // These PDF pages continue into another dimension. Fail closed unless the
    // exact start of Dimension 7.2 is found, then return only the preceding 7.1 text.
    const boundary = /มิต\s*ิ\s*7\.2|มิติ\s*7\.2/iu.exec(chunk.content);
    if (!boundary) return null;
    return {
      ...chunk,
      content: chunk.content.slice(0, boundary.index).trim() +
        '\n\n[ตัดเนื้อหามิติอื่นที่อยู่ในหน้าเดียวกันออกจากมุมมองสาธารณะ]'
    };
  }
  return chunk;
}

function buildPublicDimension71(db) {
  const dimensions = Array.isArray(db?.dimensions) ? db.dimensions : [];
  const groups = Array.isArray(db?.groups) ? db.groups : [];
  const indicators = Array.isArray(db?.indicators) ? db.indicators : [];
  const dimension = dimensions.find((item) => item.id === DIMENSION_ID);
  if (!dimension) return null;

  const dimensionGroups = groups
    .filter((group) => group.dimensionId === DIMENSION_ID)
    .sort((a, b) => String(a.id).localeCompare(String(b.id), 'en'));

  const sourceFile = dimension.vectorDbSupplement?.sourceFile
    || dimensionGroups.find((group) => group.vectorDbSupplement?.sourceFile)?.vectorDbSupplement?.sourceFile
    || 'แบบฟอร์มฐานข้อมูลตัวชี้วัด หมวด 7';

  const publicGroups = dimensionGroups.map((group) => {
    const supplement = group.vectorDbSupplement || {};
    const groupIndicators = indicators
      .filter((indicator) => indicator.dimensionId === DIMENSION_ID && indicator.groupId === group.id)
      .sort((a, b) => Number(a.number) - Number(b.number))
      .map((indicator) => buildPublicIndicator(indicator, group, sourceFile));

    const proposalForms = (Array.isArray(supplement.proposalForms) ? supplement.proposalForms : []).map((form) => ({
      status: form.status || 'blank_template_no_indicator_details',
      note: normalizedValue(form.note) || 'มีแบบฟอร์มในเอกสาร แต่ยังไม่มีรายละเอียดตัวชี้วัด',
      pages: Array.isArray(form.pages) ? form.pages.filter(Number.isInteger) : [],
      chunkKeys: uniqueChunkKeys(form.chunkKeys || [])
    }));

    return {
      id: group.id,
      code: group.code,
      name: group.name,
      description: group.description || '',
      objective: group.objective || '',
      rule: group.rule || '',
      isMandatory: Boolean(group.isMandatory),
      indicators: groupIndicators,
      proposalForms
    };
  });

  const publicIndicators = publicGroups.flatMap((group) => group.indicators);
  const allowedChunkKeys = getPublicDimension71ChunkKeys(db);
  const sourceHash = dimension.vectorDbSupplement?.sourceHash || null;

  return {
    accessMode: 'public',
    fiscalYear: '2569',
    dimension: {
      id: dimension.id,
      code: dimension.code,
      title: dimension.title || dimension.name || '',
      description: dimension.description || '',
      criteria: dimension.criteria || '',
      summary: dimension.vectorDbSupplement?.summary || '',
      evidence: {
        pages: Array.isArray(dimension.vectorDbSupplement?.evidencePages) ? dimension.vectorDbSupplement.evidencePages : [],
        chunkKeys: uniqueChunkKeys([
          ...(dimension.vectorDbSupplement?.chunkKeys || []),
          ...(dimension.vectorDbSupplement?.evidencePages || []).map((page) => 'cat7-v3-p' + page)
        ])
      }
    },
    counts: {
      groups: publicGroups.length,
      currentIndicators: publicIndicators.length,
      groupsWithCurrentIndicators: publicGroups.filter((group) => group.indicators.length > 0).length,
      groupsWithoutCurrentIndicators: publicGroups.filter((group) => group.indicators.length === 0).length
    },
    groups: publicGroups,
    source: {
      sourceKey: SOURCE_KEY,
      sourceFile,
      sourceHash,
      allowedChunkCount: allowedChunkKeys.length
    }
  };
}

module.exports = {
  SOURCE_KEY,
  DIMENSION_ID,
  buildPublicDimension71,
  getPublicDimension71ChunkKeys,
  filterPublicDimension71Chunk
};
