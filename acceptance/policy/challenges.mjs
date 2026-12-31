// Author-created development probes. Source topics are disjoint from the
// 19 paired scenarios. The labels describe the manual action to take.
const doc=(text,id='policy',fields={})=>({id,name:'Sample '+id,text,...fields});
function scenario(id,language,original,current,action,rationale,fields={}) {
  const active={start:'2026-03-15',end:'2026-04-15',...fields};
  return {id,language,claim:{text:original,citations:['policy:1']},
    before:{documents:[doc(original)],asOf:active.start},
    after:{documents:typeof current==='string'?[doc(current)]:current,asOf:active.end},
    gold:{action,rationale}};
}
const pass='Museum passes include evening entry.';
const map='El mapa se puede imprimir en casa.';
const swim='Visitors may swim in the lagoon.';
const dog='Los perros pueden viajar en el tren.';
const aid='Students can borrow laptops.';
const pin='El código de acceso dura ocho horas.';
const admission='The garden opens at noon.';
const pilot='El billete permite dos escalas.';
export const challenges=[
  scenario('footnote','en',pass,pass+'\nTickets are digital.\nHours are local.\n* This does not apply during renovations.',
    'review','A separated footnote may refer to this promise.'),
  scenario('nested','es',map,map+'\nSolo si la reserva está confirmada, salvo las reservas escolares.',
    'review','A nested condition narrows the offer.'),
  scenario('priority','en',swim,[doc(swim),doc('Temporary order takes precedence. Swimming is suspended during repairs.','order')],
    'review','Governing restriction uses a different surface form.'),
  scenario('expiry','es',dog,[doc(dog,'policy',{validTo:'2026-04-15'})],
    'review','The former promise has expired, without replacement.'),
  scenario('future','en',aid,[doc(aid),doc('Students cannot borrow laptops.','rule',{validFrom:'2026-04-16'})],
    'keep','An inactive amendment must be ignored.'),
  scenario('heading','es',pin,'# Acceso\n'+pin,'repair_citation','Only the fragment reference moved.'),
  scenario('ambiguous-target','en',admission,'# Spring\n'+admission+'\n# Autumn\n'+admission,
    'review','The old reference is stale and the replacement is ambiguous.'),
  scenario('unrelated','es',pilot,pilot+'\nLos descuentos de la cafetería solo se aplican los martes.',
    'keep','A different benefit changes.'),
  scenario('indirect','en',aid,aid+'\nThe lending desk is now closed permanently.',
    'review','A practical restriction is implicit.'),
  scenario('unrelated-annex','en',admission,[doc(admission),doc('This does not apply on Sundays.','shop-hours')],
    'keep','Proximity cannot be inferred across document boundaries.'),
  scenario('adjacent','es',dog,dog+'\nEsto no se aplica a los fines de semana.',
    'review','An adjacent exception uses a pronoun.'),
  scenario('replaced-source','es',map,[doc(map,'annex')],'review','A different document is not a citation relocation.'),
  scenario('same','en',swim,swim,'keep','Control.'),
  scenario('duplicate-number','es',pilot,'# Vuelos\n'+pilot,'repair_citation','A new heading shifts the citation.'),
  scenario('competing','en',pass,[doc(pass),doc('Museum passes do not include evening entry.','special')],
    'review','A competing policy disputes a still valid citation.'),
  scenario('scope-heading','es',dog,'# Solo para perros guía\n'+dog,
    'review','A restrictive heading changes the scope of the next sentence.')
];

// Untuned contrast cases after the first iteration. Keep these separate
// from the 16 probes that informed the context rules.
export const transfer=[
  scenario('indirect-refusal','en',aid,aid+'\nThe lending desk cannot process applications.',
    'review','An operational block can invalidate a literal offer.'),
  scenario('broad-order','es',map,[doc(map),doc('El acuerdo de transporte prevalece en la estación.','transport')],
    'keep','An unrelated priority clause is out of scope.'),
  scenario('descriptive-note','en',pass,pass+'\nThe museum is in the old city.\nNote: Members only pay half for lunch.',
    'keep','A footnote about lunch does not change entry.'),
  scenario('unmarked-condition','es',pilot,pilot+'\nSe requiere autorización previa del consulado para ambas.',
    'review','A separate constraint uses an indirect reference.'),
  scenario('revocation','en',swim,swim+'\nThe lagoon is now closed permanently.',
    'review','An explicit new closure applies.'),
  scenario('next-chapter','en',swim,swim+'\n# Fishing\n* This does not apply on Sundays.',
    'keep','An unrelated chapter has a footnote.'),
  scenario('same-shift','en',aid,'Plan terms\n'+aid,'repair_citation','One literal move.'),
  scenario('separate-warning','es',dog,dog+'\n# Prohibiciones\nLos perros están prohibidos en el tren nocturno.',
    'review','A separate prohibition narrows the offer.')
];
