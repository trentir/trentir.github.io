// Render the raw content side by side with the corresponding outcome, without editing it.
const core = require('../../../src/event-preview/core.js');
const fs = require('node:fs');
const read = f => JSON.parse(fs.readFileSync(f,'utf8'));
const lines = ['# Десять пар сцен', '',
  'A — исходная инструкция, B — новая. Обе версии используют банк 0.3. Тексты из первых ответов без редакторской правки. Здесь показаны готовые фразы после сборки и все предусмотренные для них исходы. Разметка, ошибки и эффекты доступны по ссылкам на JSON.', ''];
for (const level of ['a1_a2','b1_b2']) {
  const plan=read('A/'+level+'/plan.json');
  for(const [key, task] of Object.entries(plan.events)){
    lines.push('## '+task.purpose,'',level.toUpperCase().replace('_','–')+' · '+(Object.values(task.fits)[0] || 'игровой выбор'),'');
    for (const variant of ['A','B']){
      const file=variant+'/'+level+'/results/'+key+'.json';
      const e=read(file), lang=e.learning;
      lines.push('### ['+variant+']('+file+')','',e.presentation.context_ru,'');
      if(e.presentation.prompt_en) lines.push('> '+e.presentation.prompt_en,'');
      for(const choice of e.choices){
        const answers=lang ? lang.answers.filter(a=>a.choice_id===choice.choice_id && a.resolution==='correct').map(a=>core.phrase(lang,a.selection)) : [choice.intent_ru];
        lines.push('- **'+answers.join(' / ')+'**');
        for(const out of e.outcomes.filter(o=>choice.outcome_ids.includes(o.id))){
          lines.push('  - '+[out.listener_en,out.result_ru].filter(Boolean).join(' '));
        }
      }
      lines.push('');
      for(const hint of lang?.hints||[]) lines.push('*Подсказка* — '+(hint.text_ru || hint.text_en),'');
    }
  }
}
fs.writeFileSync('scenes.md',lines.join('\n'));
