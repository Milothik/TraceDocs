// Frozen, fictional template grammar. Variants never change the old answer.
const doc=(text,id='policy',fields={})=>({id,name:'QA '+id,text,...fields});
export function expand(groups){
  return groups.flatMap(([group,lang,claim,controls,heading=''])=>{
    const lead=heading?heading+'\n':'';
    const reference=heading?'policy:2':'policy:1';
    return controls.map(([label,action,text,location,appendix=[],earlier=[]])=>{
      const current=text.replaceAll('~',claim);
      return {id:group+'/'+label,lang,action,location,input:{
        before:{documents:[doc(lead+claim),...earlier]},
        after:{documents:[doc(lead+current),...appendix]},
        beforeDate:'2026-03-01',afterDate:'2026-06-01',claims:[{text:claim,citations:[reference]}]
      }};
    });
  });
}
export {doc};
