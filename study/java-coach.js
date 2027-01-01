(() => {
  'use strict';
  const cm=window.JavaCM;
  const toggle=cm.StateEffect.define();
  const key=text=>text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\s+/g,part=>part.trim()?part:'');
  const code=text=>text.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\/.*/g,s=>s.startsWith('//')?'':s).trimEnd();

  class Ghost extends cm.WidgetType {
    constructor(text, next, error) {
      super();
      this.text=text;
      this.next=next;
      this.error=error;
    }
    eq(other){return this.text===other.text&&this.next===other.next&&this.error===other.error}
    toDOM(){
      const element=document.createElement(this.next?'div':'span');
      element.className=this.error?'coachCorrection':this.next?'coachNextLine':'coachGhost';
      element.setAttribute('aria-hidden','true');
      element.dataset.preview=this.text;
      return element;
    }
  }

  function build(steps,initial){
    // Comments describe the solution. Only executable lines are typing targets.
    const model=steps.flatMap((step,index)=>step.snippet.split('\n').map(code)
      .filter(line=>line.trim()).map(text=>({text,index,match:key(text)})));
    function matchDocument(doc){
      let index=0;
      let diverged=false;
      for(let number=1;number<=doc.lines;number++){
        const line=doc.line(number);
        const typed=key(code(line.text));
        if(!typed)continue;
        if(typed!==model[index]?.match){
          diverged=typed!=='}'&&!model[index]?.match.startsWith(typed);
          break;
        }
        // An outer closing brace supplied by the editor can be several
        // levels below a still-empty inner block.
        if(typed==='}'&&number>1&&!doc.line(number-1).text.trim()&&
           line.text.search(/\S/)<model[index].text.search(/\S/))break;
        index++;
      }
      const expected=model[index];
      // A different approach can pass a concept check without matching the sample.
      if(!expected||diverged){
        const source=doc.toString();
        const missing=steps.findIndex(step=>!step.check(source));
        if(missing<0&&source.trimEnd().endsWith('}'))return {done:true,index:steps.length-1};
        if(!expected||missing!==expected.index){
          return {index:missing<0?steps.length-1:missing,done:false};
        }
      }
      return {index:expected.index,expected,done:false};
    }
    function suggestion(state,progress){
      if(!progress.expected||progress.done)return;
      const cursor=state.selection.main;
      if(!cursor.empty)return;
      const doc=state.doc, line=doc.lineAt(cursor.head);
      const prefix=doc.sliceString(line.from,cursor.head);
      const suffix=doc.sliceString(cursor.head,line.to);
      const target=progress.expected.text, body=target.trimStart();
      const typed=prefix.trimStart();
      const lineKey=key(code(line.text));
      const completed=typed&&model.some(row=>row.match===lineKey);
      const before=doc.sliceString(0,line.from);
      const count=before.split('\n').filter(s=>code(s).trim()).length;
      const expectedAt=model.indexOf(progress.expected);
      // Only propose an edit where the caret is. Never replace handwritten logic.
      if(count!==expectedAt&&!(completed&&count+1===expectedAt&&cursor.head===line.to))return;
      let insert,preview,from=cursor.head,to=line.to,below=false;
      if(completed&&count+1===expectedAt&&!suffix){
        if(line.number<doc.lines&&doc.line(line.number+1).text.trim())return;
        below=true;
        insert='\n'+target;
        preview=target;
      }else if(body.startsWith(typed)&&/^[\s'"\])}]*$/.test(suffix)){
        const rest=body.slice(typed.length);
        if(suffix.trim()&&!rest.endsWith(suffix.trim())&&suffix.trim()!=='}')return;
        if(!typed){
          from=line.from;
          insert=target;
          preview=target.slice(Math.min(prefix.length,target.length-body.length));
        }else{
          insert=rest;
          preview=suffix.trim()&&rest.endsWith(suffix.trim())?rest.slice(0,-suffix.trim().length):rest;
        }
        if(suffix.trim()==='}'&&!rest.endsWith('}')){
          insert+='\n'+prefix.match(/^\s*/)[0]+'}';
        }
      }else{
        const word=body.match(/^[a-z]+\b/)?.[0];
        const attempt=typed.match(/^[A-Za-z]+$/)?.[0];
        if(word&&attempt&&word.length>=3&&attempt.length>=3&&
           (word.toLowerCase()===attempt.toLowerCase()||
            word.length===attempt.length&&[...word].filter((c,i)=>attempt[i]!==c).length===1)){
          return {error:true,preview:'检查拼写：'+word,at:cursor.head};
        }
        return;
      }
      if(!preview)return;
      let nextIndex=expectedAt+1, after=line.number;
      // Step over matching auto-paired braces. A brace at a shallower
      // indentation belongs to the enclosing block and stays in place.
      while(after<doc.lines&&model[nextIndex]?.match==='}'&&
            doc.line(after+1).text===model[nextIndex].text){
        const end=doc.line(++after).to;
        insert+=doc.sliceString(to,end);
        to=end;
        nextIndex++;
      }
      const next=model[nextIndex]?.text;
      const following=after<doc.lines?doc.line(after+1).text:null;
      if(next&&(!suffix.trim()||after>line.number)&&(following===null||following.trim()==='}')){
        insert+='\n'+next.match(/^\s*/)[0];
      }
      const anchor=from+insert.length;
      return {at:cursor.head,from,to,insert,anchor,preview,below};
    }
    function layer(state,enabled,progress){
      if(!enabled)return {enabled:false,decorations:cm.Decoration.none};
      const prompt=suggestion(state,progress);
      const ranges=[];
      if(prompt){
        ranges.push(cm.Decoration.widget({
          widget:new Ghost(prompt.preview,prompt.below,prompt.error),
          side:1,block:!!prompt.below
        }).range(prompt.at));
      }
      return {enabled,progress,prompt,decorations:cm.Decoration.set(ranges)};
    }
    const field=cm.StateField.define({
      create(state){return layer(state,initial,initial&&matchDocument(state.doc))},
      update(value,tr){
        const config=tr.effects.find(e=>e.is(toggle));
        if(!config&&!tr.docChanged&&!tr.selection)return value;
        const enabled=config?config.value:value.enabled;
        const progress=enabled&&(tr.docChanged||config?matchDocument(tr.newDoc):value.progress);
        return layer(tr.state,enabled,progress);
      },
      provide:f=>cm.EditorView.decorations.from(f,v=>v.decorations)
    });
    const get=view=>view.state.field(field);
    function accept(view){
      const prompt=get(view).prompt;
      if(!prompt||prompt.error||view.composing)return false;
      const {from,to,insert,anchor}=prompt;
      cm.closeCompletion(view);
      view.dispatch({changes:{from,to,insert},selection:{anchor},scrollIntoView:true,userEvent:'input.complete'});
      view.focus();
      return true;
    }
    return {field,accept,get,enable:(view,value)=>view.dispatch({effects:toggle.of(value)})};
  }
  window.javaCoach={build};
})();
