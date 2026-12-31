import { check } from './source.js';

// A projection over a single audit. References always point back into the
// audit, avoiding a second mutable store of text and provider output.
export function evidenceGraph(report) {
  const nodes = [], edges = [], keys = new Set();
  function node(id, type, label, ref) {
    check(!keys.has(id), 'Duplicate node');
    keys.add(id);
    nodes.push({ id, type, label, ref });
    return id;
  }
  function link(from, type, to, origin, ref = null) {
    edges.push({ id: type + '/' + from + '/' + to, from, type, to, origin, ref });
  }
  const answer = node('answer', 'Answer', 'Answer', 'answer');
  const versions = new Map();
  for (const d of report.documents) {
    const id = node('document:' + d.id, 'Document', d.name, d.id);
    const version = node('version:' + d.id + ':' + d.version, 'DocumentVersion', d.sha256.slice(0, 12), d.id);
    versions.set(d.id, version);
    link(version, 'VERSION_OF', id, 'extracted');
  }
  for (const d of report.documents) {
    for (const ancestor of d.derivedFrom) {
      const parent = 'document:' + ancestor;
      if (!keys.has(parent)) node(parent, 'ExternalSource', ancestor, null);
      link('document:' + d.id, 'DERIVED_FROM', parent, 'declared', d.id);
    }
  }
  for (const f of report.fragments) {
    const id = node('fragment:' + f.id, 'Fragment', f.id, f.id);
    const version = versions.get(f.documentId);
    if (f.page !== null) {
      const page = 'page:' + f.documentId + ':' + f.page;
      if (!keys.has(page)) {
        node(page, 'Page', String(f.page), f.documentId);
        link(page, 'PART_OF', version, 'extracted');
      }
      link(id, 'PART_OF', page, 'extracted');
    } else link(id, 'PART_OF', version, 'extracted');
  }
  for (const c of report.claims) {
    const claim = node('claim:' + c.id, 'Claim', c.text, c.id);
    const evaluation = node('evaluation:' + c.id, 'Evaluation', c.status, c.id);
    link(answer, 'CONTAINS', claim, 'parsed');
    link(evaluation, 'ASSESSES', claim, 'policy', c.id);
    for (const { reference } of c.citationChecks) {
      if (keys.has('fragment:' + reference)) link(claim, 'CITES', 'fragment:' + reference, 'declared');
    }
    for (const e of c.evidence) {
      const id = node('evidence:' + e.id, 'Evidence', e.fragmentId, e.id);
      link(id, 'DERIVED_FROM', 'fragment:' + e.fragmentId, 'extracted', e.id);
      link(id, e.relation, claim, e.method, e.id);
      link(evaluation, 'DEPENDS_ON', id, 'policy', c.id);
    }
  }
  return { schema: 'tracedocs.graph.v1', nodes, edges };
}
