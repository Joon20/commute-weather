// The preview changes the displayed mood without saving the example score.
export function mountMoodPreview(onSelect){
 const panel=document.createElement('aside');panel.className='dev-mood-preview';panel.setAttribute('aria-label','점수별 배경 미리보기');
 panel.innerHTML=`<div class="dev-mood-panel" id="dev-mood-panel" hidden><div class="dev-mood-head"><strong>배경 미리보기</strong><span>점수별 분위기</span></div><p>종합점수와 배경만 미리 살펴봐요.</p><div class="dev-mood-options" role="group" aria-label="미리 볼 종합점수"><button type="button" data-score="20" aria-pressed="false">20점</button><button type="button" data-score="50" aria-pressed="false">50점</button><button type="button" data-score="68" aria-pressed="false">68점</button><button type="button" data-score="80" aria-pressed="false">80점</button><button type="button" data-score="95" aria-pressed="false">95점</button><button type="button" data-score="actual" aria-pressed="true">실제 점수</button></div><small>미리보기는 점수 기록에 반영되지 않아요.</small></div><button class="dev-mood-toggle" type="button" aria-controls="dev-mood-panel" aria-expanded="false">✦ 점수별 배경</button>`;
 const toggle=panel.querySelector('.dev-mood-toggle'),content=panel.querySelector('.dev-mood-panel'),buttons=[...panel.querySelectorAll('[data-score]')];
 toggle.addEventListener('click',()=>{content.hidden=!content.hidden;toggle.setAttribute('aria-expanded',String(!content.hidden))});
 for(const button of buttons)button.addEventListener('click',()=>{const value=button.dataset.score==='actual'?null:Number(button.dataset.score);buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));onSelect(value)});
 panel.addEventListener('keydown',event=>{if(event.key==='Escape'&&!content.hidden){content.hidden=true;toggle.setAttribute('aria-expanded','false');toggle.focus();event.stopPropagation()}});
 document.body.append(panel);
}
